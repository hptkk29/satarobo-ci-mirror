// lib/lms/diem-danh-hoc-vien.ts — "Em này đã học / vắng những buổi nào" để ĐẾM. THUẦN — không DB, không đồng hồ.
//
// Chủ dự án chốt 30/11/2026 (HV CS2-26-4PT7E2: admin ghi 4, cổng phụ huynh ghi 1, trong khi em đã học 18 bài):
//  1. Chuyển lớp CÙNG KHOÁ: cộng buổi ở lớp cũ, mỗi BÀI chỉ tính một lần (có học ở lớp nào cũng là đã học).
//  2. Trong thời gian bảo lưu: buổi VẮNG không tính; buổi em CÓ đi học vẫn là đã học.
//  3. Buổi đã đánh dấu bù (`Attendance.makeupStatus = MADE_UP`) là đã học ở mọi màn.
// Đây là phép ĐẾM, không phải danh sách lớp: KHÔNG dùng để quyết ai được điểm danh (việc đó ở `lib/bao-luu/roster.ts`).
import { luotConHieuLuc, type LuotBaoLuu } from "@/lib/bao-luu/dang-bao-luu";

export type KhoangDem = Pick<LuotBaoLuu, "startedAt" | "endedAt" | "isActive">;

export interface DongDem {
  sessionId: string;
  classId: string;
  /** Bài thứ mấy của lộ trình; null = buổi chưa ghim giáo trình. */
  bai: number | null;
  date: Date;
  status: string;
  makeupStatus: string | null;
}

export interface BuoiDem {
  classId: string;
  bai: number | null;
  date: Date;
  id: string;
}

export const laDaHoc = (d: { status: string; makeupStatus: string | null }): boolean =>
  d.makeupStatus === "MADE_UP" || d.status === "PRESENT" || d.status === "LATE";

const hang = (d: DongDem) => (laDaHoc(d) ? 2 : d.makeupStatus === "NEEDS_MAKEUP" ? 1 : 0);

export const trongKhoangDem = (ngay: Date, khoang: readonly KhoangDem[] | undefined): boolean =>
  !!khoang && khoang.some((k) => luotConHieuLuc(k, ngay));

export interface KetQuaDem {
  /** Dòng điểm danh dùng để đếm (đã áp luật 1 + 2). */
  dong: DongDem[];
  /** Mẫu số chuyên cần: số buổi/bài đã diễn ra được tính. */
  daDienRa: number;
  /** true = đã cộng lớp cũ (mỗi bài một dòng). */
  gop: boolean;
  /** Các lớp đã được đưa vào phép đếm (lớp hiện tại, cộng lớp cũ khi `gop`). */
  lop: string[];
  /** Buổi VẮNG bị bỏ vì nằm trong thời gian bảo lưu. */
  boViBaoLuu: Set<string>;
}

export function gopDiemDanh(p: {
  lopHienTai: string;
  /** Các lớp cùng khoá mà em đã CHUYỂN từ đó sang lớp hiện tại. */
  lopTruoc: readonly string[];
  /** Dòng điểm danh (buổi chưa huỷ) của lớp hiện tại và lớp trước. */
  dong: readonly DongDem[];
  /** Buổi chưa huỷ đã diễn ra của LỚP HIỆN TẠI. */
  buoi: readonly BuoiDem[];
  /** Khoảng bảo lưu theo classId. */
  khoang: ReadonlyMap<string, readonly KhoangDem[]>;
}): KetQuaDem {
  const lop = new Set([p.lopHienTai, ...p.lopTruoc]);
  const cuaEm = p.dong.filter((d) => lop.has(d.classId));
  // Thiếu số bài ở bất kỳ đâu thì không biết bài nào trùng ⇒ KHÔNG gộp (giữ cách đếm một lớp), không đoán.
  const gop = p.lopTruoc.length > 0 && cuaEm.every((d) => d.bai !== null) && p.buoi.every((b) => b.bai !== null);
  const xet = gop ? cuaEm : cuaEm.filter((d) => d.classId === p.lopHienTai);

  const vangDuocBo = (d: { classId: string; date: Date }) => trongKhoangDem(d.date, p.khoang.get(d.classId));
  let dong = xet.filter((d) => laDaHoc(d) || !vangDuocBo(d));
  const boViBaoLuu = new Set(xet.filter((d) => !laDaHoc(d) && vangDuocBo(d)).map((d) => d.sessionId));
  const lopDem = gop ? [...lop] : [p.lopHienTai];
  const coHoc = new Set(dong.filter(laDaHoc).map((d) => d.sessionId));
  const buoiTinh = p.buoi.filter((b) => coHoc.has(b.id) || !vangDuocBo(b));

  if (!gop) return { dong, daDienRa: buoiTinh.length, gop, lop: lopDem, boViBaoLuu };

  const theoBai = new Map<number, DongDem>();
  for (const d of dong) {
    const cu = theoBai.get(d.bai!);
    if (!cu || hang(d) > hang(cu) || (hang(d) === hang(cu) && d.date > cu.date)) theoBai.set(d.bai!, d);
  }
  dong = [...theoBai.values()];
  const bai = new Set([...buoiTinh.map((b) => b.bai!), ...theoBai.keys()]);
  return { dong, daDienRa: bai.size, gop, lop: lopDem, boViBaoLuu };
}

/** Chuỗi lớp cũ: lần theo `transferredToId` NGƯỢC từ ghi danh của lớp hiện tại, chỉ trong cùng khoá. Tái đăng ký không đi đường này. */
export function lopTruocCua(
  ghiDanh: readonly { id: string; classId: string; courseId: string; transferredToId: string | null }[],
  classId: string,
): string[] {
  const dich = ghiDanh.filter((g) => g.classId === classId);
  const thay = new Set(dich.map((g) => g.id));
  const ra = new Set<string>();
  const hang_ = [...dich];
  while (hang_.length) {
    const g = hang_.pop()!;
    for (const t of ghiDanh) {
      if (t.transferredToId !== g.id || t.courseId !== g.courseId || thay.has(t.id)) continue;
      thay.add(t.id);
      if (t.classId !== classId) ra.add(t.classId);
      hang_.push(t);
    }
  }
  return [...ra];
}
