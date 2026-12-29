// Mỗi con một khối «học viên trên hoá đơn», khoá theo CHÍNH đứa trẻ (20/12/2026).
import { describe, expect, it } from "vitest";
import { conTrenDon, khoaCon, khoiHopLe, tachHocVien } from "./hoc-vien-hoa-don";

const k = (studentId: string | null, leadChildId: string | null) => ({ studentId, leadChildId });

describe("[HVD-01] conTrenDon — danh sách con KHÁC NHAU trên các dòng, đúng thứ tự xuất hiện", () => {
  it("hai con hai khoá ⇒ hai khối; một con học hai khoá ⇒ một khối", () => {
    expect(conTrenDon([k("A", null), k(null, "B"), k("A", null)]).map((c) => c.khoa)).toEqual(["hv:A", "lc:B"]);
  });
  it("không dòng nào chỉ ra con ⇒ đúng MỘT khối chưa rõ; dòng chưa rõ cạnh dòng đã rõ thì không đẻ thêm khối", () => {
    expect(conTrenDon([k(null, null)])).toEqual([{ khoa: "chua-ro", studentId: null, leadChildId: null }]);
    expect(conTrenDon([k("A", null), k(null, null)]).map((c) => c.khoa)).toEqual(["hv:A"]);
  });
  it("studentId thắng leadChildId; chuỗi rỗng coi như không có", () => {
    expect(khoaCon({ studentId: "A", leadChildId: "B" })).toBe("hv:A");
    expect(khoaCon({ studentId: "  ", leadChildId: "" })).toBeNull();
  });
});

const khoi = (studentId: string | null, leadChildId: string | null, ten: string, ngaySinh = "", cccd = "") => ({ studentId, leadChildId, ten, ngaySinh, cccd });

describe("[HVD-02] khoiHopLe — khối nào cũng phải ứng với một con CÓ TRÊN ĐƠN, mỗi con một khối", () => {
  const dong = [k("A", null), k(null, "B")];
  it("khớp ⇒ qua", () => {
    expect(khoiHopLe([khoi("A", null, "An"), khoi(null, "B", "Bình")], dong)).toBeNull();
  });
  it("con lạ ⇒ từ chối (client không được ghi vào hồ sơ đứa trẻ ngoài đơn)", () => {
    expect(khoiHopLe([khoi("LA", null, "Lạ")], dong)).toMatch(/không có trên đơn/);
  });
  it("hai khối cho cùng một con ⇒ từ chối", () => {
    expect(khoiHopLe([khoi("A", null, "An"), khoi("A", null, "An 2")], dong)).toMatch(/trùng/);
  });
  it("HAI con mà một khối có ngày sinh / CCCD thiếu tên ⇒ từ chối; MỘT con thì vẫn lưu được", () => {
    expect(khoiHopLe([khoi("A", null, "An"), khoi(null, "B", " ", "2015-01-02")], dong)).toMatch(/họ và tên/i);
    expect(khoiHopLe([khoi("A", null, " ", "2015-01-02")], [k("A", null)])).toBeNull();
  });
});

describe("[HVD-03] tachHocVien — em đầu vào ba cột invoiceStudent*, các em còn lại vào invoiceHocVienThem", () => {
  it("bỏ khối trống, giữ đúng dữ liệu của từng em (không trộn)", () => {
    const r = tachHocVien([khoi("A", null, "", "", ""), khoi(null, "B", "Bình", "2016-03-04", "049216000001"), khoi("C", null, "Chi", "", "049216000002")]);
    expect(r.dau).toEqual({ ten: "Bình", ngaySinh: "2016-03-04", cccd: "049216000001" });
    expect(r.them).toEqual([{ ten: "Chi", ngaySinh: null, cccd: "049216000002" }]);
  });
  it("không khối nào có chữ ⇒ dau = null", () => {
    expect(tachHocVien([khoi(null, null, "")])).toEqual({ dau: null, them: [] });
  });
});
