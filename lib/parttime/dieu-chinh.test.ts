// [P5-C*] hạn nhận xét · [P5-A*] đề xuất điều chỉnh (thuần, đồng hồ đóng băng). DB: tests/cham-cong/parttime-dieu-chinh.spec.ts.
import { describe, expect, it } from "vitest";
import { chanChotKy, deXuatDieuChinh, kiemQuyetDieuChinh, type DauVaoDieuChinh } from "./dieu-chinh";
import { danhGiaNhanXet, hanNhanXet } from "./nhan-xet-han";

const vn = (ymd: string, h: string) => new Date(`${ymd}T${h}:00+07:00`);
const BUOI = "2026-10-20";
const nx = (now: Date, nhanXet: { studentId: string; createdAt: Date }[], coMat: string[] | null = ["a", "b"]) => danhGiaNhanXet({ ngayBuoi: BUOI, hocVienCoMat: coMat, nhanXet, now });

describe("[P5-C] hạn nhận xét 10:00 hôm sau (giờ VN)", () => {
  it("[P5-C00] hạn = 10:00 ngày THEO LỊCH kế tiếp, cả qua tháng / năm", () => {
    expect(hanNhanXet("2026-10-20").toISOString()).toBe(vn("2026-10-21", "10:00").toISOString());
    expect(hanNhanXet("2026-10-31").toISOString()).toBe(vn("2026-11-01", "10:00").toISOString());
    expect(hanNhanXet("2026-12-31").toISOString()).toBe(vn("2027-01-01", "10:00").toISOString());
  });

  it("[P5-C01] hoàn thành cùng ngày ⇒ ON_TIME", () => {
    expect(nx(vn("2026-10-22", "08:00"), [{ studentId: "a", createdAt: vn(BUOI, "19:40") }, { studentId: "b", createdAt: vn(BUOI, "20:10") }])).toMatchObject({ trangThai: "ON_TIME", canCo: 2, daCo: 2 });
  });

  it("[P5-C02][P5-C03][P5-C04] 09:59 ⇒ ON_TIME · đúng 10:00:00 ⇒ ON_TIME (bao gồm) · 10:01 ⇒ LATE", () => {
    const lan = (h: string) => nx(vn("2026-10-23", "08:00"), [{ studentId: "a", createdAt: vn(BUOI, "19:40") }, { studentId: "b", createdAt: vn("2026-10-21", h) }]);
    expect(lan("09:59").trangThai).toBe("ON_TIME");
    expect(lan("10:00").trangThai).toBe("ON_TIME");
    expect(lan("10:01")).toMatchObject({ trangThai: "LATE", hoanTatLuc: vn("2026-10-21", "10:01") });
  });

  it("[P5-C05] quá hạn mà còn thiếu ⇒ MISSING; trước hạn ⇒ PENDING", () => {
    const mot = [{ studentId: "a", createdAt: vn(BUOI, "19:40") }];
    expect(nx(vn("2026-10-21", "10:01"), mot)).toMatchObject({ trangThai: "MISSING", canCo: 2, daCo: 1 });
    expect(nx(vn("2026-10-21", "10:00"), mot).trangThai).toBe("PENDING");
    expect(nx(vn("2026-10-21", "10:01"), []).trangThai).toBe("MISSING");
  });

  it("[P5-C08] không ai có mặt ⇒ KHONG_YEU_CAU; chưa điểm danh ⇒ PENDING rồi CHUA_DIEM_DANH (không tự phạt); nhận xét cho HV vắng không tính", () => {
    expect(nx(vn("2026-10-22", "08:00"), [], []).trangThai).toBe("KHONG_YEU_CAU");
    expect(nx(vn("2026-10-21", "09:00"), [], null).trangThai).toBe("PENDING");
    expect(nx(vn("2026-10-22", "08:00"), [], null).trangThai).toBe("CHUA_DIEM_DANH");
    expect(nx(vn("2026-10-22", "08:00"), [{ studentId: "a", createdAt: vn(BUOI, "19:40") }, { studentId: "vang", createdAt: vn(BUOI, "19:41") }])).toMatchObject({ trangThai: "MISSING", daCo: 1 });
  });
});

const dv = (p: Partial<DauVaoDieuChinh> = {}): DauVaoDieuChinh => ({ role: "MAIN_TEACHER", treVaoPhut: 0, diMuon: false, raSomPhut: 0, raSom: false, nhanXet: "ON_TIME", ...p });

describe("[P5-A] đề xuất điều chỉnh — bản nháp BLĐ, không đoán khung mơ hồ", () => {
  it("[P5-A00] sạch ⇒ không có mục nào", () => {
    expect(deXuatDieuChinh(dv())).toEqual([]);
  });

  it("[P5-A01] đi muộn / về sớm KHÔNG sinh mục điều chỉnh nào, dù muộn 1', 20', 31' hay về sớm (quản lý trừ trên đơn)", () => {
    for (const m of [1, 8, 15, 16, 30, 31, 90]) expect(deXuatDieuChinh(dv({ diMuon: true, treVaoPhut: m }))).toEqual([]);
    expect(deXuatDieuChinh(dv({ raSom: true, raSomPhut: 30 }))).toEqual([]);
    expect(deXuatDieuChinh(dv({ role: "TEACHING_ASSISTANT", diMuon: true, treVaoPhut: 8, raSom: true, raSomPhut: 5 }))).toEqual([]);
  });

  it("[P5-A04] đứng chính thiếu nhận xét (quá hạn) ⇒ ĐỀ XUẤT -30.000đ; nộp trễ ⇒ CHO_CHINH_SACH Q15; chưa điểm danh ⇒ xem tay", () => {
    expect(deXuatDieuChinh(dv({ nhanXet: "MISSING" }))).toMatchObject([{ loai: "MISSING_SESSION_COMMENT", soTien: -30_000, trangThai: "DE_XUAT" }]);
    expect(deXuatDieuChinh(dv({ nhanXet: "LATE" }))).toMatchObject([{ soTien: null, trangThai: "CHO_CHINH_SACH", cauHoi: "Q15" }]);
    expect(deXuatDieuChinh(dv({ nhanXet: "CHUA_DIEM_DANH" }))).toMatchObject([{ soTien: null, trangThai: "CHO_CHINH_SACH" }]);
    expect(deXuatDieuChinh(dv({ nhanXet: "PENDING" }))).toEqual([]);
  });

  it("[P5-C06] trợ giảng: thiếu nhận xét KHÔNG sinh khoản (Q14)", () => {
    expect(deXuatDieuChinh(dv({ role: "TEACHING_ASSISTANT", nhanXet: "MISSING" }))).toEqual([]);
  });

  it("[P5-A09] dung sai chưa vượt (diMuon=false) ⇒ không đề xuất dù có phút thô", () => {
    expect(deXuatDieuChinh(dv({ diMuon: false, treVaoPhut: 3 }))).toEqual([]);
  });

  it("[P5-A10] mục chưa giải quyết chặn chốt kỳ; mục ĐỀ XUẤT thì không; đi muộn không còn chặn", () => {
    expect(chanChotKy(deXuatDieuChinh(dv({ diMuon: true, treVaoPhut: 20, nhanXet: "MISSING" })))).toEqual([]);
    expect(chanChotKy(deXuatDieuChinh(dv({ diMuon: true, treVaoPhut: 20, nhanXet: "LATE" }))).map((m) => m.maLuat)).toEqual(["COMMENT_LATE_UNRESOLVED"]);
  });

  it("[P5-A11] cổng quyết: tự quyết khoản của mình · kỳ khoá · không áp thiếu lý do · quyết lại khoản đã quyết ⇒ từ chối", () => {
    const k = (p: Partial<Parameters<typeof kiemQuyetDieuChinh>[0]> = {}) => kiemQuyetDieuChinh({ trangThai: "PROPOSED", quyet: "CONFIRMED", lyDo: null, nguoiQuyetId: "ql", nguoiBiTruId: "gv", kyKhoa: false, ...p });
    expect(k()).toBeNull();
    expect(k({ nguoiQuyetId: "gv" })).toMatch(/chính mình/);
    expect(k({ kyKhoa: true })).toMatch(/khoá/);
    expect(k({ quyet: "REJECTED" })).toMatch(/lý do/);
    expect(k({ trangThai: "CONFIRMED" })).toMatch(/không còn/);
    expect(k({ trangThai: "CONFIRMED", quyet: "CANCELLED", lyDo: "nhầm người" })).toBeNull();
    expect(k({ trangThai: "REJECTED", quyet: "CANCELLED", lyDo: "nhầm người" })).toMatch(/Chỉ huỷ/);
  });
});
