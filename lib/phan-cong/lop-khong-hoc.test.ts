import { describe, expect, it } from "vitest";
import { buoiLopKhongHoc, caseBuKhongHoc } from "./lop-khong-hoc";

const vang = (studentId: string) => ({ studentId, status: "ABSENT_EXCUSED" as const });
const lop = (p: Partial<Parameters<typeof buoiLopKhongHoc>[0]>) => buoiLopKhongHoc({ diemDanh: [vang("a")], daChot: false, siSo: ["a"], coKhachHocBu: false, ...p });

describe("[LKH] lớp không có học viên nào có mặt", () => {
  it("[LKH-01] điểm danh đủ, vắng hết ⇒ không dạy", () => expect(lop({})).toBe(true));
  it("[LKH-02] chưa điểm danh / điểm danh chưa đủ ⇒ KHÔNG kết luận", () => {
    expect(lop({ diemDanh: [], daChot: true })).toBe(false);
    expect(lop({ siSo: ["a", "b"] })).toBe(false);
  });
  it("[LKH-03] buổi đã chốt ⇒ coi là điểm danh đủ", () => expect(lop({ siSo: ["a", "b"], daChot: true })).toBe(true));
  it("[LKH-04] có một em có mặt (kể cả đi muộn, em không còn trong danh sách) ⇒ có dạy", () => {
    for (const status of ["PRESENT", "LATE"] as const) expect(lop({ diemDanh: [vang("a"), { studentId: "chuyen", status }] })).toBe(false);
  });
  it("[LKH-05] có học viên học bù ghé buổi ⇒ có dạy", () => expect(lop({ coKhachHocBu: true })).toBe(false));
  it("[LKH-06] case bù: vắng hết ⇒ không dạy; còn chờ / có mặt / không còn ai ⇒ không kết luận", () => {
    expect(caseBuKhongHoc(["ABSENT", "REMOVED"])).toBe(true);
    expect(caseBuKhongHoc(["ABSENT", "PENDING"])).toBe(false);
    expect(caseBuKhongHoc(["ABSENT", "PRESENT"])).toBe(false);
    expect(caseBuKhongHoc(["REMOVED"])).toBe(false);
    expect(caseBuKhongHoc([])).toBe(false);
  });
});
