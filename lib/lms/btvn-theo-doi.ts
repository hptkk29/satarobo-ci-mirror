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

/**
 * Buổi đã qua chưa (tính tới `now`)? Nhìn NGÀY chứ không chỉ nhìn trạng thái: buổi đã dạy mà
 * giáo viên quên đóng vẫn mang SCHEDULED (prod 29/12: 121 buổi) — đó đúng là buổi cần soi BTVN.
 */
export function buoiDaQua(b: { status: string; date: Date }, now: Date): boolean {
  if (b.status === "CANCELLED") return false;
  return b.status === "COMPLETED" || b.date.getTime() < now.getTime();
}

export interface ThongKeBai {
  soBai: number;
  /** Tổng lượt phải nộp = Σ sĩ số × số bài. */
  luot: number;
  daNop: number;
  nopTre: number;
  choCham: number;
  /** Quy về thang 10 (các bài có thể khác thang), trung bình trên từng lượt đã chấm. */
  diemTB10: number | null;
}

/** Gộp NHIỀU bài thành một dòng thống kê. Truyền vào chỉ bài ĐÃ GIAO (không DRAFT). */
export function thongKeNhieuBai(
  bai: readonly { totalPoints: number; dong: readonly Pick<DongHocVien, "status" | "score">[] }[],
): ThongKeBai {
  const r = { soBai: bai.length, luot: 0, daNop: 0, nopTre: 0, choCham: 0 };
  let tong = 0;
  let so = 0;
  for (const b of bai) {
    for (const d of b.dong) {
      r.luot++;
      if (DA_NOP.has(d.status)) r.daNop++;
      if (d.status === "LATE") r.nopTre++;
      if (d.status === "SUBMITTED" || d.status === "LATE") r.choCham++;
      if (coDiem(d) && b.totalPoints > 0) {
        tong += ((d.score as number) / b.totalPoints) * 10;
        so++;
      }
    }
  }
  return { ...r, diemTB10: so > 0 ? Math.round((tong / so) * 100) / 100 : null };
}

export interface ThongKeBuoi {
  daQua: number;
  daGiao: number;
  /** Đã qua mà chưa giao cho học viên (kể cả bài còn đang soạn). */
  chuaGiao: number;
}

export function thongKeBuoi(
  buoi: readonly { status: string; date: Date; giao: TrangThaiGiaoBuoi }[],
  now: Date,
): ThongKeBuoi {
  const qua = buoi.filter((b) => buoiDaQua(b, now));
  const daGiao = qua.filter((b) => b.giao === "da-giao").length;
  return { daQua: qua.length, daGiao, chuaGiao: qua.length - daGiao };
}
