// @vitest-environment node
//
// [KT-Q*] Worker hàng đợi với dòng BẢN SAO HOÁ ĐƠN CHO KẾ TOÁN. Cùng ba chốt chặn như thư khách: cờ hoá đơn, môi trường
// test, hoá đơn còn hiệu lực — và KHÔNG được đụng vào trạng thái gửi khách (`HoaDonGuiEmail`).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  emailSend: vi.fn(async (_m: unknown, _o?: unknown) => ({ data: { id: "re_1" }, error: null })),
  findMany: vi.fn(),
  qUpdate: vi.fn(async () => ({})),
  logCreate: vi.fn(async () => ({ id: "log1" })),
  logUpdate: vi.fn(async () => ({})),
  chuanBiKhach: vi.fn(),
  chuanBiKeToan: vi.fn(),
  ghiKq: vi.fn(async () => undefined),
}));
vi.mock("@/lib/db", () => ({
  db: {
    emailQueue: { findMany: h.findMany, update: h.qUpdate },
    emailTemplate: { findUnique: vi.fn(async () => null), update: vi.fn(async () => ({})) },
    emailLog: { create: h.logCreate, update: h.logUpdate },
  },
}));
vi.mock("./resend", () => ({
  getResendClient: () => ({ emails: { send: h.emailSend } }),
  getFromEmail: () => "Sata Robo <x@example.invalid>",
  getReplyTo: () => undefined,
}));
vi.mock("@/lib/finance/hoa-don/dinh-kem-email", () => ({
  NGU_CANH_EMAIL_HOA_DON: "HoaDonGuiEmail",
  chuanBiGuiHoaDon: h.chuanBiKhach,
  chuanBiGuiThuKeToan: h.chuanBiKeToan,
  ghiKetQuaGuiHoaDon: h.ghiKq,
}));

import { processEmailQueue } from "./queue";
import { DAU_CHAN_EMAIL_TEST } from "./chan-gui-hoa-don";

const DINH_KEM = [{ filename: "hd.pdf", path: "https://r2.example.invalid/hoa-don/x.pdf" }];
const dong = (o: Record<string, unknown> = {}) => ({
  id: "q1",
  toEmail: "ketoan.cs2@satarobo.vn",
  toName: null,
  templateKey: null,
  subject: "[HDBH][CS2] 1C26UAT-1 · ORD-1",
  bodyText: "Nội dung",
  bodyHtml: "<p>Nội dung</p>",
  payload: {},
  contextType: "HoaDonKeToan",
  contextId: "hd1",
  attempts: 0,
  maxAttempts: 3,
  scheduledAt: new Date("2026-12-17T00:00:00Z"),
  ...o,
});

const moiTruong = (kieu: "test" | "prod") => {
  vi.stubEnv("VERCEL_ENV", kieu === "prod" ? "production" : "preview");
  for (const k of ["NEXTAUTH_URL", "AUTH_URL", "NEXT_PUBLIC_APP_URL"]) vi.stubEnv(k, kieu === "prod" ? "https://satarobo.vn" : "https://test.satarobo.vn");
};
const capNhat = () => h.qUpdate.mock.calls.map((c) => (c as unknown as [{ data: Record<string, unknown> }])[0].data);

beforeEach(() => {
  vi.clearAllMocks();
  h.chuanBiKeToan.mockResolvedValue({ ok: true, attachments: DINH_KEM, idempotencyKey: "hoa-don-ke-toan:hd1" });
});
afterEach(() => vi.unstubAllEnvs());

describe("[KT-Q1] PROD: thư kế toán đi kèm tệp hoá đơn", () => {
  it("đính kèm + khoá chống gửi đôi RIÊNG, SENT, không đụng lượt gửi khách", async () => {
    moiTruong("prod");
    h.findMany.mockResolvedValue([dong()]);
    expect(await processEmailQueue(25, { guiHoaDon: true })).toEqual({ processed: 1, sent: 1, failed: 0 });
    expect(h.chuanBiKeToan).toHaveBeenCalledWith("hd1");
    expect(h.chuanBiKhach).not.toHaveBeenCalled();
    expect(h.ghiKq).not.toHaveBeenCalled();
    const [thu, tuyChon] = h.emailSend.mock.calls[0] as unknown as [{ attachments: unknown; subject: string }, { idempotencyKey: string }];
    expect(thu.attachments).toEqual(DINH_KEM);
    expect(thu.subject.startsWith("[HDBH][CS2]")).toBe(true);
    expect(tuyChon).toEqual({ idempotencyKey: "hoa-don-ke-toan:hd1" });
  });

  it("hoá đơn hết hiệu lực ⇒ FAILED dứt điểm, không gửi bản cũ, không đụng lượt gửi khách", async () => {
    moiTruong("prod");
    h.chuanBiKeToan.mockResolvedValue({ ok: false, chan: true, loi: "Hoá đơn không còn hiệu lực" });
    h.findMany.mockResolvedValue([dong()]);
    expect(await processEmailQueue(25, { guiHoaDon: true })).toEqual({ processed: 1, sent: 0, failed: 1 });
    expect(h.emailSend).not.toHaveBeenCalled();
    expect(capNhat()[0]).toMatchObject({ status: "FAILED" });
    expect(h.ghiKq).not.toHaveBeenCalled();
  });

  it("nhà cung cấp trả lỗi ⇒ giữ PENDING để thử lại, không đụng lượt gửi khách", async () => {
    moiTruong("prod");
    h.emailSend.mockResolvedValueOnce({ data: null, error: { name: "x", message: "y" } } as never);
    h.findMany.mockResolvedValue([dong()]);
    await processEmailQueue(25, { guiHoaDon: true });
    expect(capNhat()[0]).toMatchObject({ status: "PENDING", attempts: 1 });
    expect(h.ghiKq).not.toHaveBeenCalled();
  });
});

describe("[KT-Q2] hai cổng chặn cũng áp cho thư kế toán", () => {
  it("môi trường TEST ⇒ nhà cung cấp 0 lần, FAILED kèm dấu chặn — hộp kế toán thật không nhận hoá đơn thử", async () => {
    moiTruong("test");
    h.findMany.mockResolvedValue([dong()]);
    await processEmailQueue(25, { guiHoaDon: true });
    expect(h.emailSend).not.toHaveBeenCalled();
    expect(h.chuanBiKeToan).not.toHaveBeenCalled();
    expect(capNhat()[0]).toMatchObject({ status: "FAILED" });
    expect(String(capNhat()[0]!.error).startsWith(DAU_CHAN_EMAIL_TEST)).toBe(true);
    expect(h.ghiKq).not.toHaveBeenCalled();
  });

  it("cờ hoá đơn TẮT ⇒ câu lấy lô loại cả hai ngữ cảnh; dòng lọt vào vẫn nằm nguyên", async () => {
    moiTruong("prod");
    h.findMany.mockResolvedValue([dong()]);
    await processEmailQueue(25, { guiHoaDon: false });
    expect((h.findMany.mock.calls[0] as unknown as [{ where: unknown }])[0].where).toMatchObject({
      OR: [{ contextType: null }, { contextType: { notIn: ["HoaDonGuiEmail", "HoaDonKeToan"] } }],
    });
    expect(h.emailSend).not.toHaveBeenCalled();
    expect(h.qUpdate).not.toHaveBeenCalled();
  });
});

describe("[KT-Q3] đường gọi thẳng sendEmail cũng bị chặn trên TEST", () => {
  it("sendEmail với ngữ cảnh kế toán ⇒ ok:false, nhà cung cấp 0 lần", async () => {
    moiTruong("test");
    const { sendEmail } = await import("./send");
    const r = await sendEmail({ to: "ketoan.cs2@satarobo.vn", subject: "s", bodyText: "t", bodyHtml: "h", contextType: "HoaDonKeToan", contextId: "hd1" });
    expect(r.ok).toBe(false);
    expect(h.emailSend).not.toHaveBeenCalled();
  });
});
