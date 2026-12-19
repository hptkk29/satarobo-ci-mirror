// lib/lms/diem-danh-hoc-vien-db.ts — đọc cho `diem-danh-hoc-vien.ts`. Số truy vấn CỐ ĐỊNH, không phụ thuộc số cặp (trang học bạ GV gọi cả lớp).
// `db` trần như `lib/students/progress.ts`: người gọi đã gác quyền trên (học viên, lớp); lớp CŨ có thể ở phạm vi khác nên không scope được.
import { db } from "@/lib/db";
import { soBuoiTheoLoTrinh } from "@/lib/lms/session-order";
import { themBuoiBu } from "./buoi-bu-hoan-tat-db";
import { gopDiemDanh, laDaHoc, lopTruocCua, type KetQuaDem, type KhoangDem } from "./diem-danh-hoc-vien";

/** Hồ sơ bảo lưu đã từng có hiệu lực — gồm cả hồ sơ KIỂU CŨ (chưa có `approvedAt`). Chỉ dùng để ĐẾM, không dùng cho danh sách lớp. */
const DA_TUNG_HIEU_LUC = ["ACTIVE", "RESUME_PENDING", "OVERDUE", "NOTICE_SENT", "ENDED", "TERMINATED"] as const;

export const khoaCap = (studentId: string, classId: string) => `${studentId}:${classId}`;

const BAI = { plan: { select: { order: true } }, lesson: { select: { order: true } } } as const;
const baiCua = (s: { plan: { order: number } | null; lesson: { order: number | null } | null }) =>
  soBuoiTheoLoTrinh({ planOrder: s.plan?.order ?? null, lessonOrder: s.lesson?.order ?? null });

export async function docDiemDanhHocVien(cap: readonly { studentId: string; classId: string }[], denMoc: Date): Promise<Map<string, KetQuaDem>> {
  const out = new Map<string, KetQuaDem>();
  if (cap.length === 0) return out;
  const studentIds = [...new Set(cap.map((c) => c.studentId))];

  const ghiDanh = await db.enrollment.findMany({
    where: { studentId: { in: studentIds }, deletedAt: null },
    select: { id: true, studentId: true, classId: true, transferredToId: true, class: { select: { courseId: true } } },
  });
  const cuaEm = new Map<string, { id: string; classId: string; courseId: string; transferredToId: string | null }[]>();
  for (const g of ghiDanh) {
    const a = cuaEm.get(g.studentId) ?? [];
    a.push({ id: g.id, classId: g.classId, courseId: g.class.courseId, transferredToId: g.transferredToId });
    cuaEm.set(g.studentId, a);
  }
  const lopTruoc = new Map(cap.map((c) => [khoaCap(c.studentId, c.classId), lopTruocCua(cuaEm.get(c.studentId) ?? [], c.classId)]));
  const lopHienTai = [...new Set(cap.map((c) => c.classId))];
  const moiLop = [...new Set([...lopHienTai, ...[...lopTruoc.values()].flat()])];

  const [diemDanh, buoi, baoLuu] = await Promise.all([
    db.attendance.findMany({
      where: { studentId: { in: studentIds }, session: { classId: { in: moiLop }, status: { not: "CANCELLED" } } },
      select: { studentId: true, sessionId: true, status: true, makeupStatus: true, session: { select: { classId: true, date: true, ...BAI } } },
    }),
    db.classSession.findMany({
      where: { classId: { in: lopHienTai }, status: { not: "CANCELLED" }, date: { lte: denMoc } },
      select: { id: true, classId: true, date: true, ...BAI },
    }),
    db.studentReserve.findMany({
      where: { enrollmentId: { in: ghiDanh.map((g) => g.id) }, status: { in: [...DA_TUNG_HIEU_LUC] } },
      select: { enrollmentId: true, startedAt: true, endedAt: true, isActive: true },
    }),
  ]);

  const dong = await themBuoiBu(db, { studentIds, classIds: moiLop }, diemDanh);

  const ghiDanhTheoId = new Map(ghiDanh.map((g) => [g.id, g]));
  const khoang = new Map<string, Map<string, KhoangDem[]>>();
  for (const r of baoLuu) {
    const g = ghiDanhTheoId.get(r.enrollmentId ?? "");
    if (!g) continue;
    const m = khoang.get(g.studentId) ?? new Map<string, KhoangDem[]>();
    m.set(g.classId, [...(m.get(g.classId) ?? []), r]);
    khoang.set(g.studentId, m);
  }

  for (const c of cap) {
    const k = khoaCap(c.studentId, c.classId);
    out.set(
      k,
      gopDiemDanh({
        lopHienTai: c.classId,
        lopTruoc: lopTruoc.get(k) ?? [],
        dong: dong
          .filter((d) => d.studentId === c.studentId)
          .map((d) => ({ sessionId: d.sessionId, classId: d.session.classId, bai: baiCua(d.session), date: d.session.date, status: d.status, makeupStatus: d.makeupStatus })),
        buoi: buoi.filter((b) => b.classId === c.classId).map((b) => ({ id: b.id, classId: b.classId, date: b.date, bai: baiCua(b) })),
        khoang: khoang.get(c.studentId) ?? new Map(),
      }),
    );
  }
  return out;
}

/** Số bài đã học của em trong một lớp (đã cộng lớp cũ) — để màn danh sách buổi đánh dấu đúng buổi mang bài đó. */
export function baiDaHoc(kq: KetQuaDem | undefined): Set<number> {
  return new Set(kq?.gop ? kq.dong.filter(laDaHoc).map((d) => d.bai!) : []);
}
