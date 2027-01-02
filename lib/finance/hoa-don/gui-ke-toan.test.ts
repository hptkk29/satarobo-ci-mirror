// @vitest-environment node
//
// [KT-HD*] Bản sao hoá đơn gửi KẾ TOÁN CƠ SỞ (kế toán yêu cầu 17/12/2026): mỗi hoá đơn được xác nhận ⇒ một thư
// về hộp kế toán của cơ sở, tiêu đề mở đầu `[HDBH]` để bộ lọc OneMail chuyển vào thư mục HDBH. Mock ở hai đầu: DB + hàng đợi.
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  findHoaDon: vi.fn(),
  findQueue: vi.fn(),
  findCenter: vi.fn(),
  enqueue: vi.fn(async (_i: unknown) => ({ ok: true, id: "q1" })),
  email: vi.fn(async (_c: string) => "ketoan.cs2@satarobo.vn"),
}));

vi.mock("@/lib/db", () => {
  const db = {
    hoaDonDienTu: { findUnique: h.findHoaDon },
    center: { findUnique: h.findCenter },
    emailQueue: { findFirst: h.findQueue },
    $transaction: async (fn: (tx: unknown) => unknown) => fn({ emailQueue: { findFirst: h.findQueue } }),
  };
  return { db };
});
vi.mock("@/lib/email/queue", () => ({ enqueueEmail: h.enqueue }));
vi.mock("./feature", () => ({ docEmailKeToanCoSo: h.email }));

import { xepThuKeToan } from "./gui-ke-toan";

const hoaDon = (o: Record<string, unknown> = {}) => ({
  trangThai: "DA_XAC_NHAN",
  nguonPhatHanh: "TAI_LEN",
  centerId: "c2",
  kyHieu: "1C26MNV",
  soHoaDon: "123",
  ngayPhatHanh: new Date("2026-12-17T00:00:00Z"),
  tongTien: 5_200_000,
  nguoiMuaTen: "Nguyễn Văn A",
  nguoiMuaDonVi: null,
  tepXmlKey: "hoa-don/x.xml",
  order: { code: "ORD-1" },
  ...o,
});

type Goi = { to: string; subject: string; bodyText: string; context: { type: string; id: string } };
const thu = () => h.enqueue.mock.calls[0]![0] as unknown as Goi;

beforeEach(() => {
  vi.clearAllMocks();
  h.findHoaDon.mockResolvedValue(hoaDon());
  h.findQueue.mockResolvedValue(null);
  h.findCenter.mockResolvedValue({ code: "CS2" });
  h.email.mockResolvedValue("ketoan.cs2@satarobo.vn");
});

describe("[KT-HD1] hoá đơn đã xác nhận ⇒ xếp một thư về kế toán cơ sở", () => {
  it("đúng hộp của cơ sở, tiêu đề mở đầu [HDBH][CS2] kèm số hoá đơn + mã đơn, ngữ cảnh RIÊNG", async () => {
    expect(await xepThuKeToan("hd1")).toBe("da-xep");
    expect(h.email).toHaveBeenCalledWith("c2");
    expect(h.enqueue).toHaveBeenCalledTimes(1);
    expect(thu().to).toBe("ketoan.cs2@satarobo.vn");
    expect(thu().subject).toBe("[HDBH][CS2] 1C26MNV-123 · ORD-1");
    expect(thu().context).toEqual({ type: "HoaDonKeToan", id: "hd1" });
    expect(thu().bodyText).toContain("Nguyễn Văn A");
    expect(thu().bodyText).toContain("5.200.000");
  });

  it("chữ người mua gõ `{{…}}` không bị hàng đợi hiểu là biến", async () => {
    h.findHoaDon.mockResolvedValue(hoaDon({ nguoiMuaTen: "A {{ten}}" }));
    await xepThuKeToan("hd1");
    expect(thu().bodyText).not.toContain("{{");
  });
});

describe("[KT-HD2] các ca KHÔNG gửi", () => {
  it.each([
    ["đã bị thay / gỡ", { trangThai: "THAY_THE" }],
    ["bản mô phỏng MISA", { nguonPhatHanh: "MISA_GIA_LAP" }],
  ])("%s ⇒ bỏ qua", async (_t, o) => {
    h.findHoaDon.mockResolvedValue(hoaDon(o));
    expect(await xepThuKeToan("hd1")).toBe("bo-qua");
    expect(h.enqueue).not.toHaveBeenCalled();
  });

  it("cơ sở chưa khai địa chỉ ⇒ không gửi (không rơi về địa chỉ của cơ sở khác)", async () => {
    h.email.mockResolvedValue("");
    expect(await xepThuKeToan("hd1")).toBe("khong-dia-chi");
    expect(h.enqueue).not.toHaveBeenCalled();
  });

  it("đã có dòng hàng đợi cho hoá đơn này (dispatcher chạy lại) ⇒ không xếp thêm", async () => {
    h.findQueue.mockResolvedValue({ id: "cu" });
    expect(await xepThuKeToan("hd1")).toBe("da-co");
    expect(h.enqueue).not.toHaveBeenCalled();
    expect(h.findQueue).toHaveBeenCalledWith(
      expect.objectContaining({ where: { contextType: "HoaDonKeToan", contextId: "hd1" } }),
    );
  });

  it("xếp hàng không được ⇒ NÉM để dispatcher thử lại", async () => {
    h.enqueue.mockResolvedValueOnce({ ok: false, id: "" });
    await expect(xepThuKeToan("hd1")).rejects.toThrow();
  });
});
