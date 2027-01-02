// lib/hoc-bu/doi-buoi-diem-danh.ts — DỜI điểm danh + nhận xét của MỘT bé về đúng bài đã học, phần còn thiếu ghép vào lớp khác để học bù (31/12/2026).
// Dùng bởi `scripts/hoc-bu/doi-buoi-diem-danh.ts` (chạy tay, owner ký — cổng ghi Wave 1).
//
// Ca gốc: bé vào lớp muộn, thực học bài 1–15 nhưng giáo viên chấm vào các buổi lớp đang dạy (1, 10–20, 22–24). Owner chốt: dời về buổi 1–15, buổi 16–24 học bù
// bằng cách ghép vào buổi cùng bài của lớp khác (giáo viên lớp đó không có công bù — `ghep-lop.ts`), buổi 25 trở đi giữ nguyên.
//
// Khai TƯỜNG MINH: danh sách buổi NGUỒN (số lộ trình, tăng dần) — nguồn thứ i dời về buổi i — và buổi CUỐI của đoạn sửa. Mọi phiếu nhận xét trong đoạn phải nằm đúng
// ở tập nguồn, thừa hay thiếu một phiếu là dừng. Dòng điểm danh được SỬA TẠI CHỖ (không xoá, không đổi buổi): nhu cầu bù trỏ vào id của nó, và buổi đã hoàn tất mà mất
// dòng điểm danh sẽ hiện "chưa điểm danh".
//
// Hai phần khai THÊM (owner chốt lại 31/12/2026: buổi 23 vẫn là VẮNG dù có phiếu nhận xét — phiếu chép y hệt buổi 22, lưu cách 16 giây):
//  · `giuPhieu` — buổi học bù có phiếu nhưng KHÔNG tính là đã học: phiếu nằm yên tại chỗ;
//  · `choXep`   — buổi học bù KHÔNG ghép (lớp ghép không còn buổi dạy bài đó, hoặc bé không đi được): dòng cần bù để chờ xếp như thường.
import type { AttendanceStatus, MakeupStatus, Prisma } from "@prisma/client";
import { deriveSessionProjectName } from "@/lib/lms/session-project-name";
import { soBuoiTheoLoTrinh } from "@/lib/lms/session-order";
import { ENROLLMENT_ACTIVE_STATUS_LIST } from "@/lib/enrollment-status";

const RE_ID = /^[a-z0-9]{20,32}$/;

export type PhamViDoi = { studentId: string; classId: string; nguon: number[]; buoiCuoi: number; lopGhep: string; giuPhieu: number[]; choXep: number[] };

/** `1,10-20` → dãy số tăng dần, không trùng. Chuỗi = câu lỗi. */
function docDay(ds: string, ten: string): number[] | string {
  const kq: number[] = [];
  for (const phan of ds.split(",")) {
    const m = /^([1-9][0-9]{0,2})(?:-([1-9][0-9]{0,2}))?$/.exec(phan.trim());
    if (!m) return `${ten} «${phan}» không đọc được.`;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    if (b < a) return `khoảng «${phan}» ngược.`;
    for (let i = a; i <= b; i++) kq.push(i);
  }
  return kq.some((n, i) => i > 0 && n <= kq[i - 1]!) ? `${ten} phải tăng dần, không trùng.` : kq;
}

/** `idHocVien:idLop:1,10-20,22-24:24:idLopGhep[:giuPhieu[:choXep]]` — hai phần cuối để trống được. */
export function docPhamViDoi(raw: string): { ok: true; p: PhamViDoi } | { ok: false; loi: string } {
  const loi = (l: string) => ({ ok: false as const, loi: l });
  const o = raw.trim().split(":");
  if (o.length < 5 || o.length > 7) return loi("Phạm vi phải có đúng khuôn idHocVien:idLop:cacBuoiNguon:buoiCuoi:idLopGhep[:giuPhieu[:choXep]].");
  const [studentId, classId, ds, cuoi, lopGhep] = o as [string, string, string, string, string];
  const hong = [studentId, classId, lopGhep].find((x) => !RE_ID.test(x));
  if (hong !== undefined) return loi(`id «${hong}» không đúng khuôn cuid.`);
  if (lopGhep === classId) return loi("lớp ghép trùng lớp của bé.");
  if (!/^[1-9][0-9]{0,2}$/.test(cuoi)) return loi(`buổi cuối «${cuoi}» phải là số nguyên dương.`);
  const nguon = docDay(ds, "buổi nguồn");
  const giuPhieu = o[5] ? docDay(o[5], "buổi giữ nhận xét") : [];
  const choXep = o[6] ? docDay(o[6], "buổi chờ xếp") : [];
  if (typeof nguon === "string") return loi(nguon);
  if (typeof giuPhieu === "string") return loi(giuPhieu);
  if (typeof choXep === "string") return loi(choXep);
  if (nguon[nguon.length - 1]! > Number(cuoi)) return loi("buổi nguồn vượt quá buổi cuối của đoạn sửa.");
  // Cả hai chỉ có nghĩa ở buổi HỌC BÙ (sau các buổi được dời về, tới buổi cuối).
  const laBu = (n: number) => n > nguon.length && n <= Number(cuoi);
  if (!giuPhieu.every((n) => laBu(n) && !nguon.includes(n))) return loi("buổi giữ nhận xét phải là buổi học bù và không nằm trong buổi nguồn.");
  if (!choXep.every(laBu)) return loi("buổi chờ xếp phải là buổi học bù.");
  return { ok: true, p: { studentId, classId, nguon, buoiCuoi: Number(cuoi), lopGhep, giuPhieu, choXep } };
}

type TrangThaiDong = { status: AttendanceStatus; note: string | null; makeupStatus: MakeupStatus; absenceReason: string | null };
export type DongDoi = {
  so: number;
  sessionId: string;
  attendanceId: string;
  cu: TrangThaiDong;
  moi: TrangThaiDong;
  /** Phiếu nhận xét dời VỀ buổi này (null = buổi học bù). */
  phieu: { id: string; tuBuoi: number; tuSessionId: string; tenCu: string | null; tenMoi: string } | null;
  /** Buổi nguồn đang ghi VẮNG dù có phiếu nhận xét — dời về thành CÓ MẶT; người ký phải thấy. */
  nguonGhiVang: boolean;
  /** Nhu cầu bù đang có của buổi học bù (null = sẽ tạo mới). */
  needId: string | null;
  /** Phiếu nhận xét nằm yên ở buổi học bù này (khai ở `giuPhieu`). */
  phieuGiu: string | null;
  /** Buổi cùng bài của lớp ghép; null ở buổi học bù = khai chờ xếp. */
  buoiGhep: { id: string; date: Date } | null;
};
export type KeHoachDoi = { ok: true; centerId: string | null; dong: DongDoi[] } | { ok: false; loi: string };

const CO_MAT = new Set<AttendanceStatus>(["PRESENT", "LATE"]);

/** CHỈ ĐỌC. Mọi điều kiện lạ ⇒ từ chối cả lượt. */
export async function lapKeHoachDoi(tx: Prisma.TransactionClient, p: PhamViDoi, now: Date): Promise<KeHoachDoi> {
  const loi = (l: string): KeHoachDoi => ({ ok: false, loi: l });
  const [ghiDanh, quyenHoc, lop, tatCaBuoi] = await Promise.all([
    tx.enrollment.count({ where: { studentId: p.studentId, classId: p.classId, deletedAt: null, status: { in: ENROLLMENT_ACTIVE_STATUS_LIST } } }),
    tx.studyEntitlement.count({ where: { studentId: p.studentId } }),
    tx.class.findUnique({ where: { id: p.classId }, select: { centerId: true } }),
    tx.classSession.findMany({
      where: { classId: p.classId, status: { not: "CANCELLED" } },
      select: {
        id: true, status: true, topic: true, lessonId: true,
        plan: { select: { order: true, customTitle: true } },
        lesson: { select: { order: true, title: true, moduleCode: true } },
      },
    }),
  ]);
  if (!lop || ghiDanh !== 1) return loi("bé không có đúng một ghi danh đang học ở lớp này");
  if (quyenHoc > 0) return loi("bé có sổ quyền học — công cụ này không đồng bộ sổ đó, xử lý tay");

  const theoSo = new Map<number, (typeof tatCaBuoi)[number]>();
  for (const b of tatCaBuoi) {
    const so = soBuoiTheoLoTrinh({ planOrder: b.plan?.order ?? null, lessonOrder: b.lesson?.order ?? null });
    if (so === null || so > p.buoiCuoi) continue;
    if (theoSo.has(so)) return loi(`lớp có hai buổi cùng số ${so}`);
    theoSo.set(so, b);
  }
  for (let so = 1; so <= p.buoiCuoi; so++) {
    const b = theoSo.get(so);
    if (!b) return loi(`lớp không có buổi ${so}`);
    if (b.status !== "COMPLETED") return loi(`buổi ${so} đang ${b.status}, chưa hoàn tất`);
  }
  const ids = [...theoSo.values()].map((b) => b.id);
  const [diemDanh, phieu, nhuCau, mucCase, baiTap] = await Promise.all([
    tx.attendance.findMany({ where: { studentId: p.studentId, sessionId: { in: ids } } }),
    tx.studentSessionFeedback.findMany({ where: { studentId: p.studentId, classSessionId: { in: ids } }, select: { id: true, classSessionId: true, projectName: true } }),
    tx.makeupNeed.findMany({ where: { studentId: p.studentId, missedSessionId: { in: ids } }, include: { _count: { select: { caseStudents: true, parentRequests: true } } } }),
    tx.makeupCaseStudent.count({ where: { makeupNeed: { studentId: p.studentId, missedSessionId: { in: ids } } } }),
    tx.homeworkAssignment.count({ where: { studentId: p.studentId, classSessionId: { in: ids } } }),
  ]);
  if (mucCase > 0) return loi("có buổi đã xếp vào case học bù — gỡ khỏi case trước");
  if (baiTap > 0) return loi("bé đã được giao bài tập riêng ở các buổi này — xử lý tay");

  const ddTheo = new Map(diemDanh.map((a) => [a.sessionId, a]));
  const phieuTheo = new Map(phieu.map((f) => [f.classSessionId, f]));
  const canTheo = new Map(nhuCau.map((n) => [n.missedSessionId, n]));
  const nguon = new Set(p.nguon);
  const giu = new Set(p.giuPhieu);
  const choXep = new Set(p.choXep);
  for (let so = 1; so <= p.buoiCuoi; so++) {
    const b = theoSo.get(so)!;
    const a = ddTheo.get(b.id);
    if (!a) return loi(`buổi ${so} chưa có điểm danh của bé`);
    if (a.makeupStatus === "MADE_UP" || a.makeupSessionId) return loi(`buổi ${so} đã học bù`);
    if ((nguon.has(so) || giu.has(so)) !== phieuTheo.has(b.id)) return loi(nguon.has(so) ? `buổi ${so} khai là đã học nhưng không có nhận xét` : giu.has(so) ? `buổi ${so} khai giữ nhận xét nhưng không có nhận xét` : `buổi ${so} có nhận xét nhưng không nằm trong danh sách đã khai`);
    if (!nguon.has(so) && CO_MAT.has(a.status)) return loi(`buổi ${so} ghi có mặt nhưng không nằm trong danh sách đã khai`);
    const n = canTheo.get(b.id);
    if (n && (n.status !== "PENDING" || n.usedQuota || n.feeOrderItemId || n.makeupSessionId || n._count.caseStudents || n._count.parentRequests)) return loi(`nhu cầu bù của buổi ${so} đã được xử lý (${n.status})`);
    if (n && so <= p.nguon.length) return loi(`buổi ${so} sẽ thành có mặt nhưng đang có nhu cầu bù`);
  }

  const [lopGhep, siSoGhep, buoiLopGhep] = await Promise.all([
    tx.class.findUnique({ where: { id: p.lopGhep }, select: { maxStudents: true, centerId: true, deletedAt: true } }),
    tx.enrollment.count({ where: { classId: p.lopGhep, deletedAt: null, status: { in: ENROLLMENT_ACTIVE_STATUS_LIST } } }),
    tx.classSession.findMany({ where: { classId: p.lopGhep, status: "SCHEDULED", date: { gt: now } }, select: { id: true, date: true, lessonId: true } }),
  ]);
  if (!lopGhep || lopGhep.deletedAt) return loi("lớp ghép không tồn tại");
  if (lopGhep.centerId !== lop.centerId) return loi("lớp ghép ở cơ sở khác lớp của bé");
  if (lopGhep.maxStudents && siSoGhep >= lopGhep.maxStudents) return loi("lớp ghép đã đủ chỗ");

  const dong: DongDoi[] = [];
  for (let so = 1; so <= p.buoiCuoi; so++) {
    const b = theoSo.get(so)!;
    const a = ddTheo.get(b.id)!;
    const cu: TrangThaiDong = { status: a.status, note: a.note, makeupStatus: a.makeupStatus, absenceReason: a.absenceReason };
    const tuBuoi = p.nguon[so - 1];
    if (tuBuoi === undefined) {
      // Khớp theo BÀI (cùng `lessonId`), không theo số buổi: hai lớp có thể lệch lộ trình.
      const ghep = b.lessonId && !choXep.has(so) ? buoiLopGhep.filter((g) => g.lessonId === b.lessonId) : [];
      if (!choXep.has(so) && ghep.length !== 1) return loi(`lớp ghép có ${ghep.length} buổi sắp tới dạy bài của buổi ${so} (cần đúng 1)`);
      dong.push({ so, sessionId: b.id, attendanceId: a.id, cu, moi: { status: "ABSENT_EXCUSED", note: null, makeupStatus: "NEEDS_MAKEUP", absenceReason: null }, phieu: null, nguonGhiVang: false, needId: canTheo.get(b.id)?.id ?? null, phieuGiu: giu.has(so) ? phieuTheo.get(b.id)!.id : null, buoiGhep: ghep[0] ? { id: ghep[0].id, date: ghep[0].date } : null });
      continue;
    }
    const goc = theoSo.get(tuBuoi)!;
    const aGoc = ddTheo.get(goc.id)!;
    const f = phieuTheo.get(goc.id)!;
    const coMat = CO_MAT.has(aGoc.status);
    dong.push({
      so,
      sessionId: b.id,
      attendanceId: a.id,
      cu,
      moi: { status: coMat ? aGoc.status : "PRESENT", note: coMat ? aGoc.note : null, makeupStatus: "NONE", absenceReason: null },
      phieu: {
        id: f.id,
        tuBuoi,
        tuSessionId: goc.id,
        tenCu: f.projectName,
        // Tên dự án là bản sao đông lạnh lúc lưu phiếu: giữ tên cũ thì phiếu ở buổi 2 in tên bài 10.
        tenMoi: deriveSessionProjectName({ planTitle: b.plan?.customTitle, planOrder: b.plan?.order, lessonTitle: b.lesson?.title, lessonOrder: b.lesson?.order, moduleCode: b.lesson?.moduleCode, topic: b.topic }),
      },
      nguonGhiVang: !coMat,
      needId: null,
      phieuGiu: null,
      buoiGhep: null,
    });
  }
  return { ok: true, centerId: lop.centerId, dong };
}

/** Đầu ra để owner ký — một dòng mỗi buổi, chỉ id và trạng thái, không tên. */
export function dongDauRaDoi(p: PhamViDoi, dong: readonly DongDoi[]): string[] {
  return dong.map((d) =>
    [
      "doi-buoi-diem-danh/v1", p.studentId, p.classId, `buoi=${d.so}`, d.attendanceId,
      `${d.cu.status}/${d.cu.makeupStatus}>${d.moi.status}/${d.moi.makeupStatus}`,
      d.phieu ? `phieu=${d.phieu.id}:tu-buoi-${d.phieu.tuBuoi}` : `bu=${d.needId ?? "TAO"}:${d.buoiGhep ? `ghep-${d.buoiGhep.id}` : "cho-xep"}${d.phieuGiu ? `:giu-phieu=${d.phieuGiu}` : ""}`,
    ].join("|"),
  );
}

const LY_DO = "Điểm danh nhầm buổi: bé học bài 1 trở đi nhưng được chấm vào buổi lớp đang dạy (owner chốt 31/12/2026)";

/** GHI theo kế hoạch vừa lập TRONG CÙNG transaction. Lệch bất kỳ dòng nào ⇒ ném ⇒ cả lượt lùi. */
export async function ghiKeHoachDoi(
  tx: Prisma.TransactionClient,
  p: PhamViDoi,
  kh: Extract<KeHoachDoi, { ok: true }>,
  o: { orgUnitId: string | null },
): Promise<{ phieuDoi: number; canBuTao: number; daGhep: number }> {
  const { taoDongHocBu, chuyenTrangThaiDong } = await import("@/lib/hoc-bu/dong-service");
  const { ghiNhatKy } = await import("@/lib/hoc-bu/nhat-ky");
  const kq = { phieuDoi: 0, canBuTao: 0, daGhep: 0 };
  const doi1 = (n: number, viec: string) => {
    if (n !== 1) throw new Error(`${viec}: đổi ${n}/1 dòng — cả lượt lùi.`);
  };
  // Tăng dần theo buổi ĐÍCH: đích ≤ nguồn và nguồn tăng dần ⇒ phiếu đang ở buổi đích đã được dời đi trước đó, không đụng khoá (buổi, bé).
  for (const d of kh.dong) {
    const r = await tx.attendance.updateMany({ where: { id: d.attendanceId, ...d.cu }, data: d.moi });
    doi1(r.count, `điểm danh buổi ${d.so}`);
    if (d.phieu && d.phieu.tuBuoi !== d.so) {
      const f = await tx.studentSessionFeedback.updateMany({ where: { id: d.phieu.id, classSessionId: d.phieu.tuSessionId }, data: { classSessionId: d.sessionId, projectName: d.phieu.tenMoi } });
      doi1(f.count, `nhận xét buổi ${d.phieu.tuBuoi} → ${d.so}`);
      kq.phieuDoi++;
    }
  }
  for (const d of kh.dong) {
    if (d.phieu) continue;
    let needId = d.needId;
    if (!needId) {
      // MANUAL chứ không ABSENCE: đây là sửa sổ, không phải bé vừa vắng — ABSENCE phát `makeup.requested` báo phụ huynh MỖI buổi một tin.
      const t = await taoDongHocBu(tx, { studentId: p.studentId, missedSessionId: d.sessionId, nguon: "MANUAL", originalAttendanceId: d.attendanceId, note: LY_DO, orgUnitId: o.orgUnitId });
      if (t.ket !== "TAO") throw new Error(`nhu cầu bù buổi ${d.so}: ${t.ket} — cả lượt lùi.`);
      needId = t.id;
      kq.canBuTao++;
    }
    if (!d.buoiGhep) continue; // khai chờ xếp
    await chuyenTrangThaiDong(tx, { ids: [needId], tu: "PENDING", sang: "SCHEDULED", lyDo: "XEP_CASE", ngoai: { waivedAt: null }, them: { makeupSessionId: d.buoiGhep.id } });
    kq.daGhep++;
  }
  // Trạng thái CŨ của mọi dòng — đủ để hoàn tác bằng tay.
  await ghiNhatKy(tx, {
    actorId: null,
    ten: "Script dời buổi điểm danh (doi-buoi-diem-danh)",
    entityType: "Student",
    entityId: p.studentId,
    action: "hoc-bu.doi-buoi-diem-danh",
    oldValues: {
      lop: p.classId,
      dong: kh.dong.map((d) => ({ buoi: d.so, attendanceId: d.attendanceId, ...d.cu, needId: d.needId, phieu: d.phieu && { id: d.phieu.id, classSessionId: d.phieu.tuSessionId, projectName: d.phieu.tenCu } })),
    },
    newValues: { nguon: p.nguon, buoiCuoi: p.buoiCuoi, lopGhep: p.lopGhep, giuPhieu: p.giuPhieu, choXep: p.choXep, ...kq },
    reason: LY_DO,
  });
  return kq;
}
