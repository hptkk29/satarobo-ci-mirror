// Tiếp nhận đăng ký /dau-tu: cờ tắt · bẫy ẩn · gửi quá nhanh · gộp trong 24 giờ · trùng eventId · trần IP.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  bat: true,
  choPhep: true,
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  log: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/flags", () => ({ isDauTuEnabled: () => m.bat }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: m.choPhep }) }));
vi.mock("@/lib/db", () => {
  const tx = { $executeRaw: vi.fn(), investorLead: { findUnique: m.findUnique, findFirst: m.findFirst, create: m.create, update: m.update }, investorLeadLog: { create: m.log } };
  return { db: { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) } };
});

import { tiepNhanDangKyDauTu } from "./tiep-nhan";
import { congNgay, homNayVN } from "./thuan";

const dung = (doi: Record<string, unknown> = {}) => ({
  hoTen: "Nguyễn Văn Thử", sdt: "0905123456", email: "thu@example.com", tinh: "01", donVi: "", ngayGap: congNgay(homNayVN(), 3),
  khungGio: "sang", hinhThuc: "truc-tiep", huongDongHanh: "", noiDung: "", ngonNgu: "vi", dongY: true, website: "", eventId: "dt-12345678", timeOnPage: 30, ...doi,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.bat = true;
  m.choPhep = true;
  m.findUnique.mockResolvedValue(null);
  m.findFirst.mockResolvedValue(null);
  m.create.mockResolvedValue({ id: "moi-1" });
});

describe("tiếp nhận đăng ký đầu tư", () => {
  it("cờ tắt ⇒ từ chối, không ghi", async () => {
    m.bat = false;
    expect((await tiepNhanDangKyDauTu(dung(), "1.1.1.1")).ketQua.ok).toBe(false);
    expect(m.create).not.toHaveBeenCalled();
  });
  it.each([["bẫy ẩn", { website: "http://spam" }], ["gửi dưới 3 giây", { timeOnPage: 2 }]])("%s ⇒ trả ok lặng lẽ, không ghi, không gửi thư", async (_t, doi) => {
    const r = await tiepNhanDangKyDauTu(dung(doi), "1.1.1.1");
    expect(r).toEqual({ ketQua: { ok: true } });
    expect(m.create).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });
  it("dữ liệu sai ⇒ lỗi theo từng ô", async () => {
    const r = await tiepNhanDangKyDauTu(dung({ email: "sai" }), null);
    expect(r.ketQua).toMatchObject({ ok: false, loi: { email: expect.any(String) } });
  });
  it("vượt trần theo địa chỉ mạng ⇒ báo thử lại", async () => {
    m.choPhep = false;
    expect((await tiepNhanDangKyDauTu(dung(), "1.1.1.1")).ketQua.ok).toBe(false);
    expect(m.create).not.toHaveBeenCalled();
  });
  it("hồ sơ mới ⇒ tạo + chuẩn hoá SĐT", async () => {
    const r = await tiepNhanDangKyDauTu(dung({ sdt: "+84 905.123.456" }), null);
    expect(r.sau).toMatchObject({ moi: true, hoSo: { id: "moi-1", phone: "84905123456" } });
    expect(m.create.mock.calls[0]![0].data).toMatchObject({ hoTenKhongDau: "nguyen van thu", tinhTen: "Hà Nội" });
  });
  it("trùng email/SĐT trong 24 giờ ⇒ cập nhật, giữ giá trị cũ trong nhật ký, không tạo mới", async () => {
    m.findFirst.mockResolvedValue({ id: "cu-1", hoTen: "Tên Cũ", phone: "84905123456", email: "thu@example.com", ngayGap: new Date("2027-01-05T00:00:00Z") });
    const r = await tiepNhanDangKyDauTu(dung(), null);
    expect(r.sau).toMatchObject({ moi: false, hoSo: { id: "cu-1" } });
    expect(m.create).not.toHaveBeenCalled();
    expect(m.log.mock.calls[0]![0].data).toMatchObject({ loai: "GUI_LAI", duLieu: { hoTen: "Tên Cũ" } });
    const where = m.findFirst.mock.calls[0]![0].where;
    expect(where.OR).toEqual([{ phone: "84905123456" }, { email: "thu@example.com" }]);
    expect(Date.now() - where.createdAt.gte.getTime()).toBeLessThan(24 * 3_600_000 + 5000);
  });
  it("cùng eventId (bấm hai lần) ⇒ không ghi thêm", async () => {
    m.findUnique.mockResolvedValue({ id: "x" });
    expect(await tiepNhanDangKyDauTu(dung(), null)).toEqual({ ketQua: { ok: true } });
    expect(m.create).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });
});
