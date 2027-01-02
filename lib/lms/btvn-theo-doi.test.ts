import { describe, expect, it } from "vitest";
import {
  dongTheoHocVien,
  thongKeBuoi,
  thongKeNhieuBai,
  tongHopBai,
  trangThaiGiaoBuoi,
  type BaiNopTho,
  type HocVienTrongLop,
} from "./btvn-theo-doi";

const hv = (id: string, name: string): HocVienTrongLop => ({ studentId: id, name, studentCode: null });
const nop = (p: Partial<BaiNopTho> & Pick<BaiNopTho, "studentId" | "status">): BaiNopTho => ({
  score: null,
  submittedAt: null,
  gradedAt: null,
  feedback: null,
  gradedByName: null,
  ...p,
});

describe("btvn-theo-doi", () => {
  const roster = [hv("c", "Cường"), hv("a", "An"), hv("b", "Bình"), hv("d", "Dũng")];

  it("[BTD-01] HV không có dòng bài nộp vẫn là 'chưa nộp' và nằm trong mẫu số", () => {
    const dong = dongTheoHocVien(roster, [nop({ studentId: "a", status: "SUBMITTED" })]);
    expect(dong).toHaveLength(4);
    expect(dong.find((d) => d.studentId === "d")?.status).toBe("NOT_SUBMITTED");
    expect(tongHopBai(dong)).toMatchObject({ tong: 4, daNop: 1, chuaNop: 3 });
  });

  it("[BTD-02] bài nộp của HV đã rời lớp KHÔNG lọt vào danh sách", () => {
    const dong = dongTheoHocVien(roster, [nop({ studentId: "ghost", status: "GRADED", score: 10 })]);
    expect(dong.map((d) => d.studentId)).not.toContain("ghost");
    expect(tongHopBai(dong).daCham).toBe(0);
  });

  it("[BTD-03] đếm đủ: nộp trễ tính vào đã nộp + chờ chấm; điểm TB chỉ trên bài đã chấm", () => {
    const dong = dongTheoHocVien(roster, [
      nop({ studentId: "a", status: "GRADED", score: 8 }),
      nop({ studentId: "b", status: "GRADED", score: 9 }),
      nop({ studentId: "c", status: "LATE" }),
    ]);
    expect(tongHopBai(dong)).toEqual({
      tong: 4,
      daNop: 3,
      nopTre: 1,
      chuaNop: 1,
      choCham: 1,
      daCham: 2,
      diemTB: 8.5,
    });
  });

  it("[BTD-04] chưa chấm bài nào ⇒ điểm TB null (không phải 0)", () => {
    const dong = dongTheoHocVien(roster, [nop({ studentId: "a", status: "SUBMITTED" })]);
    expect(tongHopBai(dong).diemTB).toBeNull();
  });

  it("[BTD-05] GRADED mà thiếu điểm (dữ liệu cũ) không được tính là đã chấm", () => {
    const dong = dongTheoHocVien(roster, [nop({ studentId: "a", status: "GRADED", score: null })]);
    const t = tongHopBai(dong);
    expect(t.daCham).toBe(0);
    expect(t.diemTB).toBeNull();
    expect(t.daNop).toBe(1);
  });

  it("[BTD-06] điểm 0 là điểm thật, vẫn vào trung bình", () => {
    const dong = dongTheoHocVien(roster, [
      nop({ studentId: "a", status: "GRADED", score: 0 }),
      nop({ studentId: "b", status: "GRADED", score: 10 }),
    ]);
    expect(tongHopBai(dong).diemTB).toBe(5);
  });

  it("[BTD-07] xếp theo tên tiếng Việt", () => {
    expect(dongTheoHocVien(roster, []).map((d) => d.name)).toEqual(["An", "Bình", "Cường", "Dũng"]);
  });

  it("[BTD-08] trạng thái giao: DRAFT không phải 'đã giao'; ARCHIVED coi như không có", () => {
    expect(trangThaiGiaoBuoi([])).toBe("chua-giao");
    expect(trangThaiGiaoBuoi([{ status: "ARCHIVED" }])).toBe("chua-giao");
    expect(trangThaiGiaoBuoi([{ status: "DRAFT" }])).toBe("dang-soan");
    expect(trangThaiGiaoBuoi([{ status: "DRAFT" }, { status: "PUBLISHED" }])).toBe("da-giao");
    expect(trangThaiGiaoBuoi([{ status: "CLOSED" }])).toBe("da-giao");
  });

  it("[BTD-09] buổi quá ngày mà quên đóng vẫn là đã qua; buổi huỷ và buổi chưa tới thì không", () => {
    const now = new Date("2026-12-29T00:00:00.000Z");
    const cu = new Date("2026-12-20T00:00:00.000Z");
    const moi = new Date("2027-01-05T00:00:00.000Z");
    expect(
      thongKeBuoi(
        [
          { status: "COMPLETED", date: cu, giao: "da-giao" },
          { status: "SCHEDULED", date: cu, giao: "chua-giao" },
          { status: "COMPLETED", date: cu, giao: "dang-soan" },
          { status: "CANCELLED", date: cu, giao: "chua-giao" },
          // Giao sớm cho buổi chưa tới: không được làm "đã giao" vượt số buổi đã qua.
          { status: "SCHEDULED", date: moi, giao: "da-giao" },
        ],
        now,
      ),
    ).toEqual({ daQua: 3, daGiao: 1, chuaGiao: 2 });
  });

  it("[BTD-10] gộp nhiều bài: cộng lượt, điểm quy về thang 10 kể cả khi khác thang", () => {
    expect(
      thongKeNhieuBai([
        { totalPoints: 10, dong: [{ status: "GRADED", score: 8 }, { status: "LATE", score: null }] },
        { totalPoints: 100, dong: [{ status: "GRADED", score: 60 }, { status: "NOT_SUBMITTED", score: null }] },
      ]),
    ).toEqual({ soBai: 2, luot: 4, daNop: 3, nopTre: 1, choCham: 1, diemTB10: 7 });
    expect(thongKeNhieuBai([]).diemTB10).toBeNull();
  });
});
