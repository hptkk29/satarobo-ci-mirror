// lib/lms/btvn-theo-doi.ts — THUẦN (không DB). Số liệu cho màn "Theo dõi BTVN" của quản lý cơ sở.
//
// Trả lời ba câu: (1) buổi này CÓ giao BTVN không, (2) bài đã nộp/đã chấm tới đâu,
// (3) từng bạn được mấy điểm. Một chỗ tính duy nhất — hai màn (theo buổi + theo bài)
// cùng gọi, đừng đếm lại tại chỗ.
//
// Quy ước đếm:
//   • "Đã nộp"  = SUBMITTED | LATE | GRADED.
//   • "Chờ chấm" = SUBMITTED | LATE (đã nộp mà chưa có điểm).
//   • HV thuộc lớp mà KHÔNG có dòng bài nộp ⇒ coi là CHƯA NỘP (không bỏ khỏi mẫu số:
//     bài giao cho cả lớp, bạn nào vắng dòng vẫn là bạn chưa nộp).
//   • Điểm TB chỉ trên bài ĐÃ CHẤM có điểm — bài chưa chấm không kéo điểm về 0.

export type TrangThaiNop = "NOT_SUBMITTED" | "SUBMITTED" | "LATE" | "GRADED";

export interface BaiNopTho {
  studentId: string;
  status: TrangThaiNop;
  score: number | null;
  submittedAt: Date | null;
  gradedAt: Date | null;
  feedback: string | null;
  gradedByName: string | null;
}

export interface HocVienTrongLop {
  studentId: string;
  name: string;
  studentCode: string | null;
}

export interface DongHocVien {
  studentId: string;
  name: string;
  studentCode: string | null;
  status: TrangThaiNop;
  score: number | null;
  submittedAt: Date | null;
  gradedAt: Date | null;
  feedback: string | null;
  gradedByName: string | null;
}

export interface TongHopBai {
  /** Số HV trong lớp được giao bài (mẫu số). */
  tong: number;
  daNop: number;
  nopTre: number;
  chuaNop: number;
  /** Đã nộp nhưng chưa có điểm. */
  choCham: number;
  daCham: number;
  /** Điểm TB của các bài đã chấm có điểm; null khi chưa chấm bài nào. */
  diemTB: number | null;
}

const DA_NOP: ReadonlySet<TrangThaiNop> = new Set(["SUBMITTED", "LATE", "GRADED"]);

/** GRADED mà thiếu điểm (dữ liệu cũ) thì KHÔNG tính là đã chấm — không có gì để cộng. */
function coDiem(r: { status: TrangThaiNop; score: number | null }): boolean {
  return r.status === "GRADED" && r.score != null;
}

/** Ghép danh sách lớp với bài nộp: mỗi HV đúng MỘT dòng, theo tên. */
export function dongTheoHocVien(
  roster: readonly HocVienTrongLop[],
  nops: readonly BaiNopTho[],
): DongHocVien[] {
  const theoHv = new Map(nops.map((n) => [n.studentId, n]));
  return roster
    .map((hv): DongHocVien => {
      const n = theoHv.get(hv.studentId);
      return {
        studentId: hv.studentId,
        name: hv.name,
        studentCode: hv.studentCode,
        status: n?.status ?? "NOT_SUBMITTED",
        score: n?.score ?? null,
        submittedAt: n?.submittedAt ?? null,
        gradedAt: n?.gradedAt ?? null,
        feedback: n?.feedback ?? null,
        gradedByName: n?.gradedByName ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
}

export function tongHopBai(dong: readonly DongHocVien[]): TongHopBai {
  let daNop = 0;
  let nopTre = 0;
  let choCham = 0;
  let daCham = 0;
  let tongDiem = 0;
  let soDiem = 0;
  for (const d of dong) {
    if (DA_NOP.has(d.status)) daNop++;
    if (d.status === "LATE") nopTre++;
    if (d.status === "SUBMITTED" || d.status === "LATE") choCham++;
    if (coDiem(d)) {
      daCham++;
      tongDiem += d.score as number;
      soDiem++;
    }
  }
  return {
    tong: dong.length,
    daNop,
    nopTre,
    chuaNop: dong.length - daNop,
    choCham,
    daCham,
    diemTB: soDiem > 0 ? Math.round((tongDiem / soDiem) * 100) / 100 : null,
  };
}

export type TrangThaiGiaoBuoi = "chua-giao" | "dang-soan" | "da-giao";

/**
 * Buổi này đã giao BTVN chưa? Chỉ bài ĐÃ GIAO (PUBLISHED/CLOSED) mới tính là "đã giao";
 * bài còn DRAFT là giáo viên mới soạn, học viên chưa thấy ⇒ "đang soạn", KHÔNG phải đã giao.
 * ARCHIVED coi như không có.
 */
export function trangThaiGiaoBuoi(
  baiCuaBuoi: readonly { status: "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED" }[],
): TrangThaiGiaoBuoi {
  if (baiCuaBuoi.some((b) => b.status === "PUBLISHED" || b.status === "CLOSED")) return "da-giao";
  if (baiCuaBuoi.some((b) => b.status === "DRAFT")) return "dang-soan";
  return "chua-giao";
}
