// [GGD-TQ] Bảng từng món quà: đơn vị, đăng nhập chỉ tính cho quà đã dẫn tới, «Không đo được» khác 0, một lead một cột.
import { describe, expect, it } from "vitest";
import { tinhTheoQua, type DauVaoTheoQua } from "./theo-qua-tinh";

const RONG: DauVaoTheoQua = { dem: new Map(), ngayDau: new Map(), vao: [], lead: [], tu: null, den: null };
const XEM = "family_feature_view";
const n = (deviceKey: string, ngay: string, feature: string, event = "auth_success") => ({ deviceKey, ngay, feature, event });

describe("[GGD-TQ]", () => {
  it("chưa từng ghi ⇒ null; quà không có lượt máy nào trong khoảng ⇒ null chứ không 0; có lượt mà không ai làm bước đó ⇒ 0; khoảng nằm trước ngày đầu ⇒ null", () => {
    const ngayDau = new Map([[`tu-sach|${XEM}`, "2026-12-28"], ["tu-sach|experience_start", "2026-12-31"]]);
    const q = (p: Partial<DauVaoTheoQua>) => tinhTheoQua({ ...RONG, ngayDau, ...p })["tu-sach"];
    expect(q({}).truyCap).toEqual({ so: null, tuNgay: null });
    const dem = new Map([[`tu-sach|${XEM}`, 5]]);
    expect(q({ dem }).batDau).toEqual({ so: 0, tuNgay: "2026-12-31" });
    expect(q({ dem }).hoanThanh).toEqual({ so: null, tuNgay: null });
    expect(q({ dem, den: "2026-12-30" }).batDau).toEqual({ so: null, tuNgay: null });
    expect(tinhTheoQua(RONG).disc.truyCap.so).toBeNull();
    expect(tinhTheoQua(RONG).tong).toEqual({ dangNhap: { tong: { so: null, tuNgay: null }, khongRo: 0 }, taiKhoanMoi: { tong: { so: null, tuNgay: null }, khongRo: 0 }, quayLai: { so: null, tuNgay: null }, lead: 0 });
  });
  it("chỉ số có số muộn hơn đầu khoảng lọc thì nói rõ từ ngày nào", () => {
    const p = { ...RONG, ngayDau: new Map([[`tu-sach|${XEM}`, "2026-12-28"], ["tu-sach|experience_start", "2026-12-31"]]), dem: new Map([[`tu-sach|${XEM}`, 500], ["tu-sach|experience_start", 3]]) };
    expect(tinhTheoQua(p)["tu-sach"].batDau).toEqual({ so: 3, tuNgay: "2026-12-31" });
    expect(tinhTheoQua({ ...p, tu: "2027-01-01" })["tu-sach"].batDau.tuNgay).toBeNull();
    expect(tinhTheoQua({ ...p, tu: "2026-12-01" })["tu-sach"].truyCap).toEqual({ so: 500, tuNgay: "2026-12-28" });
  });
  it("xem CẢ HAI quà rồi đăng nhập MỘT lần ⇒ chỉ quà đã dẫn tới được tính; đăng nhập không từ quà nào ⇒ chỉ nằm ở tổng", () => {
    const r = tinhTheoQua({
      ...RONG,
      dem: new Map([[`disc|${XEM}`, 3], [`tu-sach|${XEM}`, 2], ["disc|auth_success", 1], ["chung|auth_success", 2], ["disc|account_created", 1], ["chung|account_created", 1], ["chung|return_visit", 1]]),
      ngayDau: new Map([[`disc|${XEM}`, "2026-12-28"], [`tu-sach|${XEM}`, "2026-12-28"], ["disc|auth_success", "2026-12-31"], ["disc|account_created", "2026-12-31"], ["chung|auth_success", "2026-12-28"], ["chung|account_created", "2026-12-28"], ["chung|return_visit", "2026-12-29"]]),
      vao: [n("a", "2026-12-31", "disc"), n("a", "2026-12-31", "chung"), n("b", "2026-12-31", "chung"), n("a", "2026-12-31", "disc", "account_created"), n("a", "2026-12-31", "chung", "account_created")],
    });
    // Tủ sách cũng được xem trong ngày đó nhưng không dẫn tới lượt đăng nhập nào: 0, và có số từ ngày hệ thống ghi được món quà.
    expect([r.disc.dangNhap, r["tu-sach"].dangNhap]).toEqual([{ so: 1, tuNgay: "2026-12-31" }, { so: 0, tuNgay: "2026-12-31" }]);
    expect([r.disc.taiKhoanMoi.so, r["tu-sach"].taiKhoanMoi.so]).toEqual([1, 0]);
    // Không máy nào vào trang Sức khỏe ⇒ không đo được, không phải 0.
    expect(r["suc-khoe"].dangNhap.so).toBeNull();
    expect(r.tong).toEqual({ dangNhap: { tong: { so: 2, tuNgay: null }, khongRo: 1 }, taiKhoanMoi: { tong: { so: 1, tuNgay: null }, khongRo: 0 }, quayLai: { so: 1, tuNgay: null }, lead: 0 });
  });
  it("khoảng lọc trước ngày hệ thống ghi được món quà ⇒ «không đo được» cho mọi quà, tổng vẫn có", () => {
    const r = tinhTheoQua({ ...RONG, den: "2026-12-30", dem: new Map([[`disc|${XEM}`, 3], ["chung|auth_success", 2]]), ngayDau: new Map([[`disc|${XEM}`, "2026-12-28"], ["disc|auth_success", "2026-12-31"], ["chung|auth_success", "2026-12-28"]]), vao: [n("a", "2026-12-30", "chung"), n("b", "2026-12-30", "chung")] });
    expect([r.disc.dangNhap.so, r.tong.dangNhap]).toEqual([null, { tong: { so: 2, tuNgay: null }, khongRo: 2 }]);
  });
  it("mỗi lead đúng một cột theo quà ĐẦU; nhận trùng một quà không thành hai; tổng đếm cả lead không rõ quà", () => {
    const r = tinhTheoQua({ ...RONG, lead: [{ qua: ["suc-khoe", "disc"], coSo: true }, { qua: ["suc-khoe", "suc-khoe"], coSo: false }, { qua: ["la", "disc"], coSo: false }, { qua: [], coSo: true }] });
    expect([r["suc-khoe"], r.disc, r["tu-sach"]].map((q) => [q.leadMoi, q.leadCoSo, q.leadNhieuQua])).toEqual([[2, 1, 1], [1, 0, 0], [0, 0, 0]]);
    expect(r.tong.lead).toBe(4);
  });
});
