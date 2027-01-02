// [GGD-TKQ] Số tài khoản theo quà khởi đầu.
import { describe, expect, it } from "vitest";
import { tinhKhachTheoNguon, tinhNhanNhieuBo, tinhTaiKhoanQua, type DongQuyen } from "./qua-tai-khoan-tinh";

const ngay = (n: number) => new Date(Date.UTC(2026, 11, 1) + n * 86_400_000);
const d = (userId: string, qua: string, luc: number, them: Partial<DongQuyen> = {}): DongQuyen => ({ userId, qua, luc: ngay(luc), taoLuc: ngay(luc - 0.1), coLead: false, coLeadTruoc: false, emailXacMinh: true, coSdt: false, coHocVien: false, moSachLuc: null, ...them });
const tinh = (ds: DongQuyen[], bayGio = 40) => Object.fromEntries(tinhTaiKhoanQua(ds, () => true, ngay(bayGio)).map((x) => [x.qua, x]));

describe("[GGD-TKQ]", () => {
  it("một tài khoản dùng hai quà chỉ là MỘT tài khoản mới, tính cho quà đến trước", () => {
    const r = tinh([d("a", "suc-khoe", 2, { taoLuc: ngay(1.9) }), d("a", "tu-sach", 1.95, { taoLuc: ngay(1.9) })]);
    expect([r["tu-sach"]!.moi, r["suc-khoe"]!.moi]).toEqual([1, 0]);
    expect([r["tu-sach"]!.nhan, r["suc-khoe"]!.nhan]).toEqual([1, 1]);
  });
  it("tài khoản có từ trước không phải tài khoản mới; bộ DISC nhận trước cũng tính là bộ đầu", () => {
    expect(tinh([d("a", "tu-sach", 5, { taoLuc: ngay(0) })])["tu-sach"]!.moi).toBe(0);
    expect(tinh([d("a", "disc", 1), d("a", "tu-sach", 1.1, { taoLuc: ngay(0.9) })])["tu-sach"]!.moi).toBe(0);
  });
  it("còn dùng sau 7 / 30 ngày: chỉ chia cho tài khoản đã đủ ngày", () => {
    const r = tinh([d("a", "tu-sach", 1, { moSachLuc: ngay(9) }), d("b", "tu-sach", 1, { moSachLuc: ngay(2) }), d("c", "tu-sach", 36, { moSachLuc: ngay(36) })])["tu-sach"]!;
    expect([r.coDung, r.conDung7, r.conDung30]).toEqual([3, { tu: 1, mau: 2 }, { tu: 0, mau: 2 }]);
  });
  it("[FIX-06] khách theo nguồn: hai quà = một người; tách người mới, khách cũ, có SĐT, email chưa xác minh", () => {
    const r = Object.fromEntries(
      tinhKhachTheoNguon(
        [
          d("moi", "tu-sach", 2), d("moi", "suc-khoe", 2.1, { taoLuc: ngay(1.9) }),
          d("moi-sdt", "tu-sach", 3, { coSdt: true }),
          d("lead-cu", "tu-sach", 3, { coLeadTruoc: true }),
          d("tk-cu", "suc-khoe", 9, { taoLuc: ngay(0), coHocVien: true }),
          d("chua-xm", "suc-khoe", 9, { emailXacMinh: false }),
          d("tu-disc", "disc", 1), d("tu-disc", "tu-sach", 5, { taoLuc: ngay(0.9) }),
        ],
        () => true,
      ).map(({ qua, ...x }) => [qua, x]),
    );
    expect(r.disc).toEqual({ nguoi: 1, taiKhoanMoi: 1, lienHeMoi: 1, lienHeMoiCoSdt: 0, daCo: 0, daCoHocVien: 0, thamBoKhac: 1 });
    expect(r["tu-sach"]).toEqual({ nguoi: 3, taiKhoanMoi: 3, lienHeMoi: 2, lienHeMoiCoSdt: 1, daCo: 1, daCoHocVien: 0, thamBoKhac: 1 });
    expect(r["suc-khoe"]).toEqual({ nguoi: 2, taiKhoanMoi: 0, lienHeMoi: 0, lienHeMoiCoSdt: 0, daCo: 1, daCoHocVien: 1, thamBoKhac: 0 });
  });
  it("đã liên kết học viên ⇒ luôn là khách cũ, kể cả tài khoản lập trong ngày; ba nhóm khách cộng lại đúng số người", () => {
    const k = tinhKhachTheoNguon([d("a", "disc", 1, { coHocVien: true }), d("b", "disc", 1), d("c", "disc", 1, { coLeadTruoc: true })], () => true).find((x) => x.qua === "disc")!;
    expect([k.nguoi - k.daCo, k.daCo - k.daCoHocVien, k.daCoHocVien, k.nguoi, k.lienHeMoi]).toEqual([1, 1, 1, 3, 1]);
  });
  it("từ hai bộ / đủ ba bộ: đếm tài khoản, chỉ các bộ nhận trong khoảng ngày; thẻ cũ không tính", () => {
    const ds = [d("a", "disc", 1), d("a", "tu-sach", 2), d("a", "suc-khoe", 3), d("b", "disc", 2), d("b", "tu-sach", 9), d("c", "the-cu", 2)];
    expect(tinhNhanNhieuBo(ds, () => true)).toEqual({ nhanHaiBo: { tu: 2, mau: 2 }, nhanDuBaBo: { tu: 1, mau: 2 } });
    expect(tinhNhanNhieuBo(ds, (l) => l <= ngay(3))).toEqual({ nhanHaiBo: { tu: 1, mau: 2 }, nhanDuBaBo: { tu: 1, mau: 2 } });
  });
  it.each(["suc-khoe", "disc"])("%s không đo mức dùng", (qua) => {
    const r = tinh([d("a", qua, 1, { moSachLuc: ngay(20), coLead: true })])[qua]!;
    expect([r.lead, r.coDung, r.conDung7, r.conDung30]).toEqual([1, null, null, null]);
  });
});
