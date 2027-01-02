// Loader cho màn "Theo dõi BTVN" (quản lý cơ sở xem — KHÔNG sửa, KHÔNG chấm ở đây).
//
// Cách ly cơ sở: Assignment/AssignmentSubmission KHÔNG ∈ SCOPED_MODELS (không có centerId)
// nên scopedDb không tự lọc. Mọi truy vấn đều đi qua MỘT cổng: lớp phải nằm trong tầm
// nhìn của actor (`sdb.class` — Class có scope) rồi mới đọc bài của lớp đó.
import type { ClassStatus, Prisma } from "@prisma/client";
import { getModelVisibleCenterIds, scopedDb } from "@/lib/db-scope";
import type { Actor } from "@/lib/auth/actor";
import { rosterWhere } from "@/lib/enrollment-scope";
import { trongLop } from "@/lib/bao-luu/roster";
import { ENROLLMENT_ACTIVE_STATUS_LIST } from "@/lib/enrollment-status";
import {
  buildClassOrderBy,
  buildClassWhere,
  matchesFill,
  parseClassListFilters,
  type ClassListFilters,
} from "@/lib/classes/list-filter";
import { nhanSoBuoiVaBai, soBuoiTheoLich } from "@/lib/lms/session-order";
import {
  dongTheoHocVien,
  thongKeBuoi,
  thongKeNhieuBai,
  tongHopBai,
  trangThaiGiaoBuoi,
  type BaiNopTho,
  type DongHocVien,
  type HocVienTrongLop,
  type ThongKeBai,
  type ThongKeBuoi,
  type TongHopBai,
  type TrangThaiGiaoBuoi,
  type TrangThaiNop,
} from "@/lib/lms/btvn-theo-doi";

type Sdb = ReturnType<typeof scopedDb>;

export interface DongLop {
  id: string;
  name: string;
  classCode: string | null;
  status: ClassStatus;
  courseName: string | null;
  teacherName: string | null;
  soHv: number;
  buoi: ThongKeBuoi;
  bai: ThongKeBai;
}

const DA_GIAO = ["PUBLISHED", "CLOSED"] as const;
const daGiao = (a: { status: string }) => (DA_GIAO as readonly string[]).includes(a.status);

/** Cổng "lớp này có thuộc phần được xem không" — người chỉ xem lớp mình thì ép về lớp của họ. */
const congLop = (forceTeacherId: string | null) => buildClassWhere(parseClassListFilters({}), { forceTeacherId });

/**
 * Lớp khớp bộ lọc + số lớp theo từng trạng thái. CÙNG điều kiện với màn `/classes`
 * (`lib/classes/list-filter.ts`) nên hai màn không lệch nhau về "những lớp nào".
 */
export async function loadLopTheoBoLoc(
  sdb: Sdb,
  filters: ClassListFilters,
  forceTeacherId: string | null,
  now: Date = new Date(),
): Promise<{ lops: DongLop[]; statusCounts: Record<string, number> }> {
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
      course: { select: { name: true } },
      teacher: { select: { name: true } },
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
  const chon = khop.filter((c) => filters.statuses.length === 0 || filters.statuses.includes(c.status));
  const ids = chon.map((c) => c.id);
  if (ids.length === 0) return { lops: [], statusCounts };

  // Một lượt cho CẢ danh sách, không tra từng lớp (N+1).
  const [sessions, assignments, rosters] = await Promise.all([
    sdb.classSession.findMany({
      where: { classId: { in: ids } },
      select: { id: true, classId: true, date: true, status: true },
    }),
    sdb.assignment.findMany({
      where: { classId: { in: ids }, kind: "HOMEWORK", status: { not: "ARCHIVED" } },
      select: { id: true, classId: true, status: true, totalPoints: true, classSessionId: true },
    }),
    dsHocVienNhieuLop(sdb, ids),
  ]);
  const nopTheoBai = nhomTheo(
    await loadBaiNop(sdb, assignments.filter(daGiao).map((a) => a.id)),
    (n) => n.assignmentId,
  );
  const buoiTheoLop = nhomTheo(sessions, (s) => s.classId);
  const baiTheoLop = nhomTheo(assignments, (a) => a.classId);

  const lops = chon.map((c): DongLop => {
    const roster = rosters.get(c.id) ?? [];
    const baiCuaLop = baiTheoLop.get(c.id) ?? [];
    const baiTheoBuoi = nhomTheo(baiCuaLop, (a) => a.classSessionId ?? "");
    return {
      id: c.id,
      name: c.name,
      classCode: c.classCode,
      status: c.status,
      courseName: c.course?.name ?? null,
      teacherName: c.teacher?.name ?? null,
      soHv: roster.length,
      buoi: thongKeBuoi(
        (buoiTheoLop.get(c.id) ?? []).map((s) => ({
          status: s.status,
          date: s.date,
          giao: trangThaiGiaoBuoi(baiTheoBuoi.get(s.id) ?? []),
        })),
        now,
      ),
      bai: thongKeNhieuBai(
        baiCuaLop.filter(daGiao).map((a) => ({
          totalPoints: a.totalPoints,
          dong: dongTheoHocVien(roster, (nopTheoBai.get(a.id) ?? []).map(sangBaiNop)),
        })),
      ),
    };
  });
  return { lops, statusCounts };
}

function nhomTheo<T>(ds: readonly T[], khoa: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of ds) {
    const k = khoa(x);
    const l = m.get(k);
    if (l) l.push(x);
    else m.set(k, [x]);
  }
  return m;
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

/** Một dòng của bảng điểm: một bạn × mọi bài đã giao (cùng thứ tự `TheoDoiLop.cotBai`). */
export interface DongBangDiem {
  studentId: string;
  name: string;
  studentCode: string | null;
  o: { status: TrangThaiNop; score: number | null }[];
  tong: ThongKeBai;
}

export interface TheoDoiLop {
  lop: {
    id: string;
    name: string;
    classCode: string | null;
    status: ClassStatus;
    courseName: string | null;
    teacherName: string | null;
    soHv: number;
  };
  thongKeBuoi: ThongKeBuoi;
  thongKeBai: ThongKeBai;
  cotBai: { id: string; title: string; nhan: string | null; totalPoints: number }[];
  bangDiem: DongBangDiem[];
  buoi: DongBuoi[];
  /** BTVN của lớp nhưng không gắn buổi nào (giáo viên giao thẳng cho lớp). */
  baiKhongGanBuoi: BaiCuaBuoi[];
}

async function dsHocVienNhieuLop(sdb: Sdb, classIds: string[]) {
  const ens = await sdb.enrollment.findMany({
    // "ket-khoa" = đang học + đã hoàn thành: lớp đã kết thúc vẫn phải xem lại được điểm.
    where: { classId: { in: classIds }, ...rosterWhere("ket-khoa") },
    select: { classId: true, studentId: true, student: { select: { name: true, studentCode: true } } },
  });
  const theoLop = new Map<string, HocVienTrongLop[]>();
  // Một HV có thể có hai ghi danh trong cùng lớp (chuyển/ghi lại) — chỉ lấy một dòng.
  const seen = new Set<string>();
  for (const e of ens) {
    if (!e.classId) continue;
    const k = `${e.classId}|${e.studentId}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const l = theoLop.get(e.classId) ?? [];
    l.push({
      studentId: e.studentId,
      name: e.student?.name ?? "—",
      studentCode: e.student?.studentCode ?? null,
    });
    theoLop.set(e.classId, l);
  }
  return theoLop;
}

const dsHocVien = async (sdb: Sdb, classId: string) =>
  (await dsHocVienNhieuLop(sdb, [classId])).get(classId) ?? [];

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

function sangBaiNop(n: Awaited<ReturnType<typeof loadBaiNop>>[number]): BaiNopTho {
  return {
    studentId: n.studentId,
    status: n.status as TrangThaiNop,
    score: n.score,
    submittedAt: n.submittedAt,
    gradedAt: n.gradedAt,
    feedback: n.feedback,
    gradedByName: n.gradedBy?.fullName ?? null,
  };
}

/** Tổng quan BTVN của MỘT lớp theo từng buổi. null = lớp ngoài tầm nhìn / không tồn tại. */
export async function loadTheoDoiLop(
  sdb: Sdb,
  classId: string,
  forceTeacherId: string | null,
  now: Date = new Date(),
): Promise<TheoDoiLop | null> {
  const lop = await sdb.class.findFirst({
    where: { AND: [{ id: classId }, congLop(forceTeacherId)] },
    select: {
      id: true,
      name: true,
      classCode: true,
      status: true,
      course: { select: { name: true } },
      teacher: { select: { name: true } },
    },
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

  const nopTheoBai = nhomTheo(nops, (n) => n.assignmentId);
  const dongCuaBai = new Map(
    assignments.map((a) => [a.id, dongTheoHocVien(roster, (nopTheoBai.get(a.id) ?? []).map(sangBaiNop))]),
  );
  const dungBai = (a: (typeof assignments)[number]): BaiCuaBuoi => ({
    id: a.id,
    title: a.title,
    status: a.status,
    dueAt: a.dueAt,
    totalPoints: a.totalPoints,
    tongHop: tongHopBai(dongCuaBai.get(a.id) ?? []),
  });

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


  // Cột bảng điểm: theo thứ tự buổi, bài không gắn buổi xếp cuối. Chỉ bài học viên đã thấy.
  const daGiaoTheoCot = [
    ...buoi.flatMap((b) => b.bai.map((x) => ({ ...x, nhan: b.nhan as string | null }))),
    ...baiKhongGanBuoi.map((x) => ({ ...x, nhan: null })),
  ].filter(daGiao);
  const cot = daGiaoTheoCot.map((c) => ({
    totalPoints: c.totalPoints,
    dong: dongCuaBai.get(c.id) ?? [],
  }));
  // Mọi bài đi qua cùng `dongTheoHocVien(roster)` nên dòng thứ i của các cột là CÙNG một bạn.
  const bangDiem = dongTheoHocVien(roster, []).map((hv, i): DongBangDiem => {
    const o = cot.map((c) => c.dong[i]!);
    return {
      studentId: hv.studentId,
      name: hv.name,
      studentCode: hv.studentCode,
      o: o.map((d) => ({ status: d.status, score: d.score })),
      tong: thongKeNhieuBai(cot.map((c, j) => ({ totalPoints: c.totalPoints, dong: [o[j]!] }))),
    };
  });

  return {
    lop: {
      id: lop.id,
      name: lop.name,
      classCode: lop.classCode,
      status: lop.status,
      courseName: lop.course?.name ?? null,
      teacherName: lop.teacher?.name ?? null,
      soHv: roster.length,
    },
    thongKeBuoi: thongKeBuoi(buoi, now),
    thongKeBai: thongKeNhieuBai(cot),
    cotBai: daGiaoTheoCot.map((c) => ({ id: c.id, title: c.title, nhan: c.nhan, totalPoints: c.totalPoints })),
    bangDiem,
    buoi,
    baiKhongGanBuoi,
  };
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
  forceTeacherId: string | null,
): Promise<ChiTietBai | null> {
  const visible = getModelVisibleCenterIds("Class", actor);
  const where: Prisma.AssignmentWhereInput = { id: assignmentId, kind: "HOMEWORK" };
  where.class = {
    AND: [congLop(forceTeacherId), visible === "ALL" ? {} : { centerId: { in: visible } }],
  };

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
  const dong = dongTheoHocVien(roster, nops.map(sangBaiNop));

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
