import { describe, expect, it } from "vitest";
import { gopDiemDanh, laDaHoc, lopTruocCua, type BuoiDem, type DongDem, type KhoangDem } from "./diem-danh-hoc-vien";

const ng = (n: number) => new Date(Date.UTC(2026, 8, n, 8));
const d = (classId: string, bai: number | null, day: number, status = "PRESENT", makeupStatus: string | null = "NONE"): DongDem => ({ sessionId: `${classId}-${day}`, classId, bai, date: ng(day), status, makeupStatus });
const b = (x: DongDem): BuoiDem => ({ id: x.sessionId, classId: x.classId, bai: x.bai, date: x.date });
const khongBaoLuu = new Map<string, KhoangDem[]>();
const hocCua = (r: { dong: DongDem[] }) => r.dong.filter(laDaHoc).map((x) => x.bai).sort();

describe("[DDHV] đếm điểm danh của học viên", () => {
  const cu = [d("cu", 1, 1), d("cu", 2, 2), d("cu", 3, 3), d("cu", 4, 4, "ABSENT_EXCUSED")];
  const moi = [d("moi", 1, 11, "ABSENT_UNEXCUSED", "NEEDS_MAKEUP"), d("moi", 2, 12)];

  it("[DDHV-01] cộng lớp cũ, mỗi bài một lần; bài đã học ở lớp cũ không thành vắng ở lớp mới", () => {
    const r = gopDiemDanh({ lopHienTai: "moi", lopTruoc: ["cu"], dong: [...cu, ...moi], buoi: moi.map(b), khoang: khongBaoLuu });
    expect(hocCua(r)).toEqual([1, 2, 3]);
    expect(r.dong).toHaveLength(4);
    expect(r.daDienRa).toBe(4);
  });
  it("[DDHV-02] không chuyển lớp ⇒ chỉ lớp hiện tại, không gộp bài trùng", () => {
    const hai = [d("moi", 1, 11), d("moi", 1, 12)];
    const r = gopDiemDanh({ lopHienTai: "moi", lopTruoc: [], dong: [...cu, ...hai], buoi: hai.map(b), khoang: khongBaoLuu });
    expect([r.gop, r.dong.length, r.daDienRa]).toEqual([false, 2, 2]);
  });
  it("[DDHV-03] thiếu số bài ⇒ không gộp", () => {
    const r = gopDiemDanh({ lopHienTai: "moi", lopTruoc: ["cu"], dong: [...cu, d("moi", null, 13)], buoi: [], khoang: khongBaoLuu });
    expect([r.gop, r.dong.length]).toEqual([false, 1]);
  });
  it("[DDHV-04] bảo lưu: bỏ buổi vắng, GIỮ buổi có đi học; mẫu số khớp (không vượt 100%)", () => {
    const l = [d("moi", 1, 11), d("moi", 2, 20, "ABSENT_UNEXCUSED"), d("moi", 3, 21), d("moi", 4, 22, "ABSENT_EXCUSED", "MADE_UP")];
    const khoang = new Map([["moi", [{ startedAt: ng(15), endedAt: ng(30), isActive: false }]]]);
    const r = gopDiemDanh({ lopHienTai: "moi", lopTruoc: [], dong: l, buoi: l.map(b), khoang });
    expect(hocCua(r)).toEqual([1, 3, 4]);
    expect([r.dong.length, r.daDienRa]).toEqual([3, 3]);
  });
  it("[DDHV-05] chuỗi lớp cũ: nhiều chặng, cùng khoá; khoá khác không tính", () => {
    const g = (id: string, classId: string, transferredToId: string | null, courseId = "k") => ({ id, classId, courseId, transferredToId });
    expect(lopTruocCua([g("e1", "a", "e2"), g("e2", "b", "e3"), g("e3", "c", null), g("x", "z", "e3", "khac")], "c").sort()).toEqual(["a", "b"]);
    expect(lopTruocCua([g("e1", "a", null), g("e2", "b", null)], "b")).toEqual([]);
  });
});
