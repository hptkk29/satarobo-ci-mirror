// Loader cho màn "Theo dõi BTVN" (quản lý cơ sở xem — KHÔNG sửa, KHÔNG chấm ở đây).
//
// Cách ly cơ sở: Assignment/AssignmentSubmission KHÔNG ∈ SCOPED_MODELS (không có centerId)
// nên scopedDb không tự lọc. Mọi truy vấn đều đi qua MỘT cổng: lớp phải nằm trong tầm
// nhìn của actor (`sdb.class` — Class có scope) rồi mới đọc bài của lớp đó.
import type { Prisma } from "@prisma/client";
import { getModelVisibleCenterIds, scopedDb } from "@/lib/db-scope";
import type { Actor } from "@/lib/auth/actor";
import { rosterWhere } from "@/lib/enrollment-scope";
import { trongLop } from "@/lib/bao-luu/roster";
import { ENROLLMENT_ACTIVE_STATUS_LIST } from "@/lib/enrollment-status";
import {
  buildClassOrderBy,
  buildClassWhere,
  matchesFill,
  type ClassListFilters,
} from "@/lib/classes/list-filter";
import { nhanSoBuoiVaBai, soBuoiTheoLich } from "@/lib/lms/session-order";
import {
  dongTheoHocVien,
  tongHopBai,
  trangThaiGiaoBuoi,
  type DongHocVien,
  type TongHopBai,
  type TrangThaiGiaoBuoi,
  type TrangThaiNop,
} from "@/lib/lms/btvn-theo-doi";

type Sdb = ReturnType<typeof scopedDb>;

export interface LopLuaChon {
  id: string;
  name: string;
  classCode: string | null;
}

/**
 * Lớp khớp bộ lọc + số lớp theo từng trạng thái. CÙNG điều kiện với màn `/classes`
 * (`lib/classes/list-filter.ts`) nên hai màn không lệch nhau về "những lớp nào".
 */
export async function loadLopTheoBoLoc(
  sdb: Sdb,
  filters: ClassListFilters,
  forceTeacherId: string | null,
): Promise<{ lops: LopLuaChon[]; statusCounts: Record<string, number> }> {
  const tatCa = await sdb.class.findMany({
    // Bỏ điều kiện trạng thái để đếm cho từng chip; lọc trạng thái ngay bên dưới.
    where: buildClassWhere({ ...filters, statuses: [] }, { forceTeacherId }),
    orderBy: buildClassOrderBy(filters.sort),
    select: {
      id: true,
      name: true,
      classCode: true,
      status: true,
      maxStudents: true,
      _count: {
        select: {
          enrollments: {
            where: trongLop({ status: { in: ENROLLMENT_ACTIVE_STATUS_LIST }, deletedAt: null }, new Date()),
          },
        },
      },
    },
  });
  const khop = tatCa.filter((c) => matchesFill(c._count.enrollments, c.maxStudents, filters.fill));
  const statusCounts: Record<string, number> = {};
  for (const c of khop) statusCounts[c.status] = (statusCounts[c.status] ?? 0) + 1;
  const lops = khop
    .filter((c) => filters.statuses.length === 0 || filters.statuses.includes(c.status))
    .map((c) => ({ id: c.id, name: c.name, classCode: c.classCode }));
  return { lops, statusCounts };
}

export interface BaiCuaBuoi {
  id: string;
  title: string;
  status: "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED";
  dueAt: Date | null;
  totalPoints: number;
  tongHop: TongHopBai;
}

export interface DongBuoi {
  sessionId: string;
  nhan: string;
  date: Date;
  status: string;
  giao: TrangThaiGiaoBuoi;
  bai: BaiCuaBuoi[];
}

export interface TheoDoiLop {
  lop: { id: string; name: string; classCode: string | null; soHv: number };
  buoi: DongBuoi[];
  /** BTVN của lớp nhưng không gắn buổi nào (giáo viên giao thẳng cho lớp). */
  baiKhongGanBuoi: BaiCuaBuoi[];
}

async function dsHocVien(sdb: Sdb, classId: string) {
  const ens = await sdb.enrollment.findMany({
    // "ket-khoa" = đang học + đã hoàn thành: lớp đã kết thúc vẫn phải xem lại được điểm.
    where: { classId, ...rosterWhere("ket-khoa") },
    select: { studentId: true, student: { select: { name: true, studentCode: true } } },
  });
  // Một HV có thể có hai ghi danh trong cùng lớp (chuyển/ghi lại) — chỉ lấy một dòng.
  const seen = new Set<string>();
  return ens
    .filter((e) => (seen.has(e.studentId) ? false : (seen.add(e.studentId), true)))
    .map((e) => ({
      studentId: e.studentId,
      name: e.student?.name ?? "—",
      studentCode: e.student?.studentCode ?? null,
    }));
}

async function loadBaiNop(sdb: Sdb, assignmentIds: string[]) {
  if (assignmentIds.length === 0) return [];
  return sdb.assignmentSubmission.findMany({
    where: { assignmentId: { in: assignmentIds } },
    select: {
      assignmentId: true,
      studentId: true,
      status: true,
      score: true,
      submittedAt: true,
      gradedAt: true,
      feedback: true,
      gradedBy: { select: { fullName: true } },
    },
  });
}

/** Tổng quan BTVN của MỘT lớp theo từng buổi. null = lớp ngoài tầm nhìn / không tồn tại. */
export async function loadTheoDoiLop(sdb: Sdb, classId: string): Promise<TheoDoiLop | null> {
  const lop = await sdb.class.findFirst({
    where: { id: classId, deletedAt: null },
    select: { id: true, name: true, classCode: true },
  });
  if (!lop) return null;

  const [sessions, assignments, roster] = await Promise.all([
    sdb.classSession.findMany({
      where: { classId },
      orderBy: { date: "asc" },
      select: { id: true, date: true, status: true, plan: { select: { order: true } } },
    }),
    sdb.assignment.findMany({
      where: { classId, kind: "HOMEWORK", status: { not: "ARCHIVED" } },
      orderBy: { assignedAt: "asc" },
      select: {
        id: true,
        title: true,
        status: true,
        dueAt: true,
        totalPoints: true,
        classSessionId: true,
      },
    }),
    dsHocVien(sdb, classId),
  ]);
  const nops = await loadBaiNop(sdb, assignments.map((a) => a.id));

  const nopTheoBai = new Map<string, typeof nops>();
  for (const n of nops) {
    const l = nopTheoBai.get(n.assignmentId) ?? [];
    l.push(n);
    nopTheoBai.set(n.assignmentId, l);
  }
  const dungBai = (a: (typeof assignments)[number]): BaiCuaBuoi => {
    const dong = dongTheoHocVien(
      roster,
      (nopTheoBai.get(a.id) ?? []).map((n) => ({
        studentId: n.studentId,
        status: n.status as TrangThaiNop,
        score: n.score,
        submittedAt: n.submittedAt,
        gradedAt: n.gradedAt,
        feedback: n.feedback,
        gradedByName: n.gradedBy?.fullName ?? null,
      })),
    );
    return {
      id: a.id,
      title: a.title,
      status: a.status,
      dueAt: a.dueAt,
      totalPoints: a.totalPoints,
      tongHop: tongHopBai(dong),
    };
  };

  const soBuoi = soBuoiTheoLich(sessions.map((s) => ({ id: s.id, date: s.date })));
  const buoi: DongBuoi[] = sessions.map((s) => {
    const bai = assignments.filter((a) => a.classSessionId === s.id);
    return {
      sessionId: s.id,
      nhan: nhanSoBuoiVaBai({
        lich: soBuoi.get(s.id),
        loTrinh: s.plan?.order != null ? s.plan.order + 1 : null,
      }),
      date: s.date,
      status: s.status,
      giao: trangThaiGiaoBuoi(bai),
      bai: bai.map(dungBai),
    };
  });
  const baiKhongGanBuoi = assignments.filter((a) => a.classSessionId == null).map(dungBai);

  return { lop: { ...lop, soHv: roster.length }, buoi, baiKhongGanBuoi };
}

export interface ChiTietBai {
  bai: {
    id: string;
    title: string;
    status: "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED";
    dueAt: Date | null;
    totalPoints: number;
    classId: string;
    className: string;
    buoiNhan: string | null;
  };
  dong: DongHocVien[];
  tongHop: TongHopBai;
}

/** Điểm từng bạn của MỘT bài. null = bài ngoài tầm nhìn (lớp thuộc cơ sở khác) / không có. */
export async function loadChiTietBai(
  sdb: Sdb,
  actor: Actor,
  assignmentId: string,
): Promise<ChiTietBai | null> {
  const visible = getModelVisibleCenterIds("Class", actor);
  const where: Prisma.AssignmentWhereInput = { id: assignmentId, kind: "HOMEWORK" };
  if (visible !== "ALL") where.class = { centerId: { in: visible } };

  const a = await sdb.assignment.findFirst({
    where,
    select: {
      id: true,
      title: true,
      status: true,
      dueAt: true,
      totalPoints: true,
      classId: true,
      classSessionId: true,
      class: { select: { name: true } },
    },
  });
  if (!a) return null;

  const [roster, nops] = await Promise.all([dsHocVien(sdb, a.classId), loadBaiNop(sdb, [a.id])]);
  const dong = dongTheoHocVien(
    roster,
    nops.map((n) => ({
      studentId: n.studentId,
      status: n.status as TrangThaiNop,
      score: n.score,
      submittedAt: n.submittedAt,
      gradedAt: n.gradedAt,
      feedback: n.feedback,
      gradedByName: n.gradedBy?.fullName ?? null,
    })),
  );

  let buoiNhan: string | null = null;
  if (a.classSessionId) {
    const sessions = await sdb.classSession.findMany({
      where: { classId: a.classId },
      select: { id: true, date: true, plan: { select: { order: true } } },
    });
    const so = soBuoiTheoLich(sessions.map((s) => ({ id: s.id, date: s.date })));
    const cur = sessions.find((s) => s.id === a.classSessionId);
    buoiNhan = nhanSoBuoiVaBai({
      lich: so.get(a.classSessionId),
      loTrinh: cur?.plan?.order != null ? cur.plan.order + 1 : null,
    });
  }

  return {
    bai: {
      id: a.id,
      title: a.title,
      status: a.status,
      dueAt: a.dueAt,
      totalPoints: a.totalPoints,
      classId: a.classId,
      className: a.class.name,
      buoiNhan,
    },
    dong,
    tongHop: tongHopBai(dong),
  };
}
