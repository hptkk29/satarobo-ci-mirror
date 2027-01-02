// @vitest-environment node
/**
 * [DISC-HSP-*] Tầng Prisma + cổng gửi thật của luồng hồ sơ. Điều kiện CAS nằm TRONG `where` ⇒ ghim bằng cách chụp đối số gửi cho Prisma.
 * Không chạm DB, không chạm Resend. Dữ liệu GIẢ.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  updateMany: vi.fn(async (_a: { where: Record<string, unknown>; data: Record<string, unknown> }) => ({ count: 1 })),
  findUnique: vi.fn(async (_a: unknown) => null as unknown),
  rateLimit: vi.fn(async (_a: { key: string; max: number; windowMs: number }) => ({ success: true })),
  sendEmail: vi.fn(async (_a: Record<string, unknown>) => ({ ok: true, logId: "l1", resendId: "r1" }) as { ok: true; logId: string; resendId: string } | { ok: false; logId: string; error: string }),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: { discSubmission: { updateMany: M.updateMany, findUnique: M.findUnique } } }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: M.rateLimit }));
vi.mock("@/lib/email/send", () => ({ sendEmail: M.sendEmail }));

import { gioiHanHoSoThat, guiThuThat, hoSoStore, moHoSoStore, timBaiTheoKhoaLuot } from "./email-ho-so-prisma";
import { TRAN_HO_SO_MOI_BAI_MOI_NGAY, TRAN_HO_SO_MOI_DIA_CHI_MOI_NGAY } from "./email-ho-so";

const NOW = new Date("2026-12-02T03:00:00Z");
const MAU = { tieuDe: "T", preheader: "P", html: "<a href='https://x/disc/xem#v2.a.b'>x</a>", text: "https://x/disc/xem#v2.a.b" };
const MAU_LOG = { tieuDe: "T", preheader: "P", html: "<a>[đã che]</a>", text: "[đã che]" };

describe("[DISC-HSP-01] gianhLuot: CAS nằm trong where, khoá SNAPSHOT", () => {
  const TRUOC = new Date(NOW.getTime() - 120_000);
  const DOC = new Date(NOW.getTime() - 3_600_000);
  it("chỉ thắng khi bài sống ∧ trạng thái + updatedAt CÒN NGUYÊN như đã đọc; ghi QUEUED + hash + hạn", async () => {
    M.updateMany.mockClear();
    const het = new Date(NOW.getTime() + 86_400_000);
    expect(await hoSoStore.gianhLuot({ id: "s1", email: "a@b.vn", tokenHash: "h", hetHan: het, now: NOW, capNhatTruoc: TRUOC, xoaXacMinh: false, truoc: { emailStatus: "NONE", capNhatLuc: DOC } })).toBe(true);
    const a = M.updateMany.mock.calls[0]![0];
    expect(a.where).toMatchObject({ id: "s1", deletedAt: null, claimStatus: "PENDING_CLAIM", retainUntil: { gt: NOW }, emailStatus: "NONE" });
    expect(a.where.AND).toEqual([{ updatedAt: DOC }]);
    expect(a.data).toEqual({ emailTo: "a@b.vn", emailStatus: "QUEUED", emailVerifyTokenHash: "h", emailVerifyExpiresAt: het });
  });
  it("snapshot là QUEUED (lượt giữ cũ) ⇒ thêm điều kiện quá hạn (updatedAt < capNhatTruoc), VẪN khoá đúng snapshot", async () => {
    M.updateMany.mockClear();
    const cu = new Date(NOW.getTime() - 600_000);
    await hoSoStore.gianhLuot({ id: "s1", email: "a@b.vn", tokenHash: "h", hetHan: NOW, now: NOW, capNhatTruoc: TRUOC, xoaXacMinh: false, truoc: { emailStatus: "QUEUED", capNhatLuc: cu } });
    const a = M.updateMany.mock.calls[0]![0];
    expect(a.where).toMatchObject({ emailStatus: "QUEUED" });
    expect(a.where.AND).toEqual([{ updatedAt: cu }, { updatedAt: { lt: TRUOC } }]);
  });
  it("KHÔNG còn nhánh «trạng thái ≠ QUEUED» chung chung (đó là lỗ W7 #2: đọc cũ vẫn thắng sau khi lượt khác SENT)", async () => {
    M.updateMany.mockClear();
    await hoSoStore.gianhLuot({ id: "s1", email: "a@b.vn", tokenHash: "h", hetHan: NOW, now: NOW, capNhatTruoc: TRUOC, xoaXacMinh: false, truoc: { emailStatus: "SENT", capNhatLuc: DOC } });
    expect(JSON.stringify(M.updateMany.mock.calls[0]![0].where)).not.toContain('"not":"QUEUED"');
    expect(M.updateMany.mock.calls[0]![0].where.OR).toBeUndefined();
  });
  it("đổi địa chỉ ⇒ xoá emailVerifiedAt; count 0 (đua thua) ⇒ false", async () => {
    M.updateMany.mockClear();
    M.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await hoSoStore.gianhLuot({ id: "s1", email: "a@b.vn", tokenHash: "h", hetHan: NOW, now: NOW, capNhatTruoc: NOW, xoaXacMinh: true, truoc: { emailStatus: "NONE", capNhatLuc: DOC } })).toBe(false);
    expect(M.updateMany.mock.calls[0]![0].data).toMatchObject({ emailVerifiedAt: null });
  });
});

describe("[DISC-HSP-07] timBaiTheoKhoaLuot: chỉ id + leadId, bài xoá ⇒ null", () => {
  it("tra theo idempotencyKey (UNIQUE) và chỉ chọn cột cần", async () => {
    M.findUnique.mockClear();
    M.findUnique.mockResolvedValueOnce({ id: "b1", leadId: "l1", deletedAt: null });
    expect(await timBaiTheoKhoaLuot("k".repeat(22))).toEqual({ id: "b1", leadId: "l1" });
    expect(M.findUnique.mock.calls[0]![0]).toEqual({ where: { idempotencyKey: "k".repeat(22) }, select: { id: true, leadId: true, deletedAt: true } });
  });
  it("không có / đã xoá ⇒ null", async () => {
    M.findUnique.mockResolvedValueOnce(null);
    expect(await timBaiTheoKhoaLuot("k".repeat(22))).toBeNull();
    M.findUnique.mockResolvedValueOnce({ id: "b1", leadId: null, deletedAt: NOW });
    expect(await timBaiTheoKhoaLuot("k".repeat(22))).toBeNull();
  });
});

describe("[DISC-HSP-02] các CAS còn lại đều theo token đang giữ lượt", () => {
  it.each([
    ["danhDauDaGui", () => hoSoStore.danhDauDaGui("s1", "h"), { emailStatus: "SENT" }],
    ["danhDauLoi", () => hoSoStore.danhDauLoi("s1", "h"), { emailStatus: "FAILED", emailVerifyTokenHash: null, emailVerifyExpiresAt: null }],
  ])("%s: where đòi QUEUED ∧ hash khớp", async (_n, goi, data) => {
    M.updateMany.mockClear();
    expect(await goi()).toBe(true);
    const a = M.updateMany.mock.calls[0]![0];
    expect(a.where).toEqual({ id: "s1", emailStatus: "QUEUED", emailVerifyTokenHash: "h" });
    expect(a.data).toEqual(data);
  });
  it("hoanTac: where đòi QUEUED ∧ hash khớp; data = trạng thái trước", async () => {
    M.updateMany.mockClear();
    const t = { emailTo: "cu@b.vn", emailStatus: "SENT" as const, emailVerifiedAt: NOW, emailVerifyTokenHash: "hc", emailVerifyExpiresAt: NOW };
    await hoSoStore.hoanTac("s1", "h", t);
    const a = M.updateMany.mock.calls[0]![0];
    expect(a.where).toEqual({ id: "s1", emailStatus: "QUEUED", emailVerifyTokenHash: "h" });
    expect(a.data).toEqual(t);
  });
  it("ghiDaXacMinh: chỉ khi emailVerifiedAt còn null; KHÔNG đụng token/trạng thái", async () => {
    M.updateMany.mockClear();
    await moHoSoStore.ghiDaXacMinh("s1", NOW);
    expect(M.updateMany.mock.calls[0]![0]).toEqual({ where: { id: "s1", emailVerifiedAt: null }, data: { emailVerifiedAt: NOW } });
  });
});

beforeEach(() => {
  // Cổng «được phép gửi» (email-cho-phep-gui.ts): có khoá + (TEST) allowlist chứa địa chỉ thử.
  process.env.RESEND_API_KEY = "re_khoa_gia";
  process.env.GGD_EMAIL_ALLOWLIST = "@b.vn";
});
afterEach(() => {
  delete process.env.RESEND_API_KEY;
  delete process.env.GGD_EMAIL_ALLOWLIST;
});

describe("[DISC-HSP-03] cổng gửi THẬT: ok chỉ khi nhà cung cấp OK; log đã che", () => {
  const e = { to: "a@b.vn", mau: MAU, mauLog: MAU_LOG, context: { type: "DISC_PROFILE_LINK", id: "s1" }, idempotencyKey: "k" };
  it("thành công ⇒ ok; `sendEmail` nhận bản thật để gửi và bản ĐÃ CHE để lưu log (không token trong EmailLog)", async () => {
    M.sendEmail.mockClear();
    expect(await guiThuThat(e)).toEqual({ ok: true });
    const a = M.sendEmail.mock.calls[0]![0] as Record<string, string>;
    expect(a.bodyHtml).toContain("v2.a.b");
    expect(a.logBodyHtml).not.toContain("v2.a.b");
    expect(a.logBodyText).not.toContain("v2.a.b");
    expect(a).toMatchObject({ to: "a@b.vn", subject: "T", contextType: "DISC_PROFILE_LINK", contextId: "s1", idempotencyKey: "k" });
  });
  it("thiếu RESEND_API_KEY (TEST) ⇒ ok:false CHUA_CAU_HINH — không bao giờ ok", async () => {
    M.sendEmail.mockResolvedValueOnce({ ok: false, logId: "l", error: "Email service không khả dụng (thiếu API key)" });
    expect(await guiThuThat(e)).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH" });
  });
  it("Resend trả lỗi ⇒ ok:false NHA_CUNG_CAP", async () => {
    M.sendEmail.mockResolvedValueOnce({ ok: false, logId: "l", error: "validation_error: The to field is invalid" });
    expect(await guiThuThat(e)).toEqual({ ok: false, lyDo: "NHA_CUNG_CAP" });
  });
});

describe("[DISC-HSP-04] bộ đếm: khoá riêng, theo ngày, địa chỉ đã băm", () => {
  it("khoá `disc-ho-so:*` (không tiêu hạn mức luồng xác minh cũ) với trần đã khai", async () => {
    M.rateLimit.mockClear();
    await gioiHanHoSoThat.theoDiaChi("abc");
    await gioiHanHoSoThat.theoBai("s1");
    expect(M.rateLimit.mock.calls[0]![0]).toEqual({ key: "disc-ho-so:dia-chi:abc", max: TRAN_HO_SO_MOI_DIA_CHI_MOI_NGAY, windowMs: 86_400_000 });
    expect(M.rateLimit.mock.calls[1]![0]).toEqual({ key: "disc-ho-so:bai:s1", max: TRAN_HO_SO_MOI_BAI_MOI_NGAY, windowMs: 86_400_000 });
  });
  it("trần chạm ⇒ false", async () => {
    M.rateLimit.mockResolvedValueOnce({ success: false });
    expect(await gioiHanHoSoThat.theoBai("s1")).toBe(false);
  });
});
