// tests/hoc-bu/doi-buoi-diem-danh.test.ts — [DBDB] dời buổi + [GL] ghép lớp học bù, trên Postgres THẬT (31/12/2026). Chạy: pnpm test:hoc-bu-db.
// Mô phỏng ca gốc thu nhỏ: lớp 6 buổi, bé học thật 3 bài nhưng bị chấm ở buổi 1, 3, 4 (buổi 4 ghi VẮNG dù có nhận xét) ⇒ dời về 1–3, buổi 4–5 ghép lớp khác, buổi 6 giữ nguyên.
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { RUN_DB_TESTS, LY_DO_BO_QUA } from "@/tests/_helpers/db-gate";
import { ghiKeHoachDoi, lapKeHoachDoi, type PhamViDoi } from "@/lib/hoc-bu/doi-buoi-diem-danh";
import { dongBoDongSauDiemDanh } from "@/lib/hoc-bu/dong-diem-danh";
import { cancelSession } from "@/lib/classes/adjust";
import { luiLichLop, nghiBuoiLop } from "@/lib/classes/lui-lich";
import { moLaiBuoi } from "@/lib/classes/mo-lai-buoi";
import { getSessionRosterStudentIds } from "@/lib/attendance/roster";
import { SYSTEM_ACTOR } from "@/lib/auth/system-actor";
import { dongBoNhanXetGhepLop } from "@/lib/hoc-bu/ghep-lop";

if (!RUN_DB_TESTS) console.warn(`[DBDB] BỎ QUA bộ chạm DB: ${LY_DO_BO_QUA}`);

const T = "fx-dbd-";
const id = (s: string) => `${T}${s}`;
const NOW = new Date("2026-12-31T03:00:00.000Z");
const [CS, KHOA, CUR, LOP, GHEP, HV, GV] = ["cs", "khoa", "cur", "lop", "ghep", "hv", "gv"].map(id) as [string, string, string, string, string, string, string];
const SO = [1, 2, 3, 4, 5, 6];
const b = (n: number) => id(`b${n}`);
const g = (n: number) => id(`g${n}`);
const P: PhamViDoi = { studentId: HV, classId: LOP, nguon: [1, 3, 4], buoiCuoi: 5, lopGhep: GHEP, giuPhieu: [], choXep: [] };

async function don() {
  const lop = { in: [LOP, GHEP] };
  await db.domainEvent.deleteMany({ where: { payloadJson: { path: ["studentId"], equals: HV } } });
  await db.makeupNeed.deleteMany({ where: { studentId: HV } });
  await db.classSession.deleteMany({ where: { classId: lop } });
  await db.enrollment.deleteMany({ where: { classId: lop } });
  await db.class.deleteMany({ where: { id: lop } });
  await db.lesson.deleteMany({ where: { curriculumId: CUR } });
  await db.curriculum.deleteMany({ where: { id: CUR } });
  await db.course.deleteMany({ where: { id: KHOA } });
  await db.student.deleteMany({ where: { id: HV } });
  await db.user.deleteMany({ where: { id: GV } });
  await db.center.deleteMany({ where: { id: CS } });
}

async function dung() {
  await don();
  await db.center.create({ data: { id: CS, name: "Cơ sở DBD", slug: id("cs"), address: "x" } });
  await db.user.create({ data: { id: GV, name: "GV DBD", email: `${GV}@test.local`, role: "TEACHER" } });
  await db.course.create({ data: { id: KHOA, name: "Khoá DBD", slug: id("khoa"), totalSessions: 12, price: 1 } });
  await db.curriculum.create({ data: { id: CUR, courseId: KHOA, name: "GT" } });
  await db.lesson.createMany({ data: SO.map((n) => ({ id: id(`l${n}`), curriculumId: CUR, order: n, title: `Bài số ${n}`, moduleCode: "M1" })) });
  for (const c of [LOP, GHEP]) await db.class.create({ data: { id: c, name: c, courseId: KHOA, centerId: CS, status: "ACTIVE", startTime: "18:00", endTime: "19:30", maxStudents: 12 } });
  await db.student.create({ data: { id: HV, name: "Bé DBD", centerId: CS, parentName: "PH", parentPhone: "0900000001" } });
  await db.enrollment.create({ data: { id: id("gd"), studentId: HV, classId: LOP, courseId: KHOA, status: "ACTIVE" } });
  for (const n of SO) {
    await db.classSession.create({ data: { id: b(n), classId: LOP, date: new Date(`2026-11-${10 + n}T11:00:00.000Z`), lessonId: id(`l${n}`), status: "COMPLETED", centerId: CS } });
    await db.classSession.create({ data: { id: g(n), classId: GHEP, date: new Date(`2027-01-${10 + n}T11:00:00.000Z`), lessonId: id(`l${n}`), status: "SCHEDULED", centerId: CS } });
  }
  const dd = (n: number, status: "PRESENT" | "LATE" | "ABSENT_EXCUSED", note: string | null, makeupStatus: "NONE" | "NEEDS_MAKEUP" = "NONE") =>
    db.attendance.create({ data: { id: id(`a${n}`), sessionId: b(n), studentId: HV, status, note, makeupStatus, centerId: CS } });
  await dd(1, "PRESENT", null);
  await dd(2, "ABSENT_EXCUSED", "chưa vào");
  await dd(3, "LATE", "có phép");
  await dd(4, "ABSENT_EXCUSED", null, "NEEDS_MAKEUP");
  await dd(5, "ABSENT_EXCUSED", null);
  await dd(6, "ABSENT_EXCUSED", null, "NEEDS_MAKEUP");
  for (const n of [1, 3, 4]) await db.studentSessionFeedback.create({ data: { id: id(`f${n}`), classSessionId: b(n), studentId: HV, comment: `chữ ${n}`, projectName: `Bài số ${n}`, createdById: GV } });
  for (const n of [4, 6])
    await db.makeupNeed.create({ data: { id: id(`n${n}`), studentId: HV, classId: LOP, centerId: CS, courseId: KHOA, sourceType: "ABSENCE", missedSessionId: b(n), missedLessonId: id(`l${n}`), originalAttendanceId: id(`a${n}`) } });
}

const chay = (P2: PhamViDoi = P) =>
  db.$transaction(async (tx) => {
    const kh = await lapKeHoachDoi(tx, P2, NOW);
    if (!kh.ok) throw new Error(kh.loi);
    return ghiKeHoachDoi(tx, P2, kh, { orgUnitId: null });
  });
const docDd = async () => Object.fromEntries((await db.attendance.findMany({ where: { studentId: HV, session: { classId: LOP } } })).map((a) => [a.sessionId, `${a.status}/${a.makeupStatus}/${a.note ?? ""}`]));
const chamGhep = async (n: number, status: "PRESENT" | "ABSENT_EXCUSED") => {
  const makeupStatus = status === "PRESENT" ? ("NONE" as const) : ("NEEDS_MAKEUP" as const);
  const a = await db.attendance.upsert({
    where: { sessionId_studentId: { sessionId: g(n), studentId: HV } },
    create: { sessionId: g(n), studentId: HV, status, makeupStatus, centerId: CS },
    update: { status, makeupStatus },
  });
  await db.$transaction((tx) => dongBoDongSauDiemDanh(tx, { sessionId: g(n), createdById: GV, soCai: null, ghi: [{ studentId: HV, attendanceId: a.id, status, makeupStatus, makeupStatusTruoc: undefined, absenceReason: null }] }));
};
const dong = (n: number) => db.makeupNeed.findUniqueOrThrow({ where: { studentId_missedSessionId: { studentId: HV, missedSessionId: b(n) } } });

describe.skipIf(!RUN_DB_TESTS)("[DBDB] dời buổi điểm danh", () => {
  beforeEach(async () => {
    // Đóng băng ngày (chỉ `Date`, không đụng timer của Prisma): huỷ / mở lại buổi hỏi "đã diễn ra chưa".
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    await dung();
  });
  afterAll(async () => {
    await don();
    vi.useRealTimers();
  });

  it("[DBDB-01] điểm danh + nhận xét về buổi 1–3, tên bài theo buổi mới, buổi 6 không đổi", async () => {
    expect(await chay()).toEqual({ phieuDoi: 2, canBuTao: 1, daGhep: 2 });
    expect(await docDd()).toEqual({
      [b(1)]: "PRESENT/NONE/", [b(2)]: "LATE/NONE/có phép", [b(3)]: "PRESENT/NONE/",
      [b(4)]: "ABSENT_EXCUSED/NEEDS_MAKEUP/", [b(5)]: "ABSENT_EXCUSED/NEEDS_MAKEUP/", [b(6)]: "ABSENT_EXCUSED/NEEDS_MAKEUP/",
    });
    const f = await db.studentSessionFeedback.findMany({ where: { studentId: HV }, orderBy: { classSessionId: "asc" } });
    expect(f.map((x) => [x.classSessionId, x.comment, x.projectName])).toEqual([[b(1), "chữ 1", "Bài số 1"], [b(2), "chữ 3", "Bài số 2"], [b(3), "chữ 4", "Bài số 3"]]);
    expect(await dong(6)).toMatchObject({ status: "PENDING", makeupSessionId: null });
  });

  it("[DBDB-02] buổi 4–5 ghép đúng bài của lớp kia, không tạo case (⇒ không có giáo viên/công bù), không phát sự kiện nào (⇒ không tin cho phụ huynh)", async () => {
    const suKien = await db.domainEvent.count(); // MỌI sự kiện, không lọc theo khoá payload
    await chay();
    expect(await db.domainEvent.count()).toBe(suKien);
    expect(await dong(4)).toMatchObject({ id: id("n4"), status: "SCHEDULED", makeupSessionId: g(4) });
    expect(await dong(5)).toMatchObject({ status: "SCHEDULED", makeupSessionId: g(5), originalAttendanceId: id("a5"), usedQuota: false });
    expect(await db.makeupCaseParticipant.count({ where: { studentId: HV } })).toBe(0);
  });

  it("[DBDB-05] nhật ký mang đủ trạng thái cũ để hoàn tác", async () => {
    await chay();
    const [log] = await db.auditLog.findMany({ where: { entityId: HV, action: "hoc-bu.doi-buoi-diem-danh" }, orderBy: { createdAt: "desc" }, take: 1 });
    const cu = log!.oldValues as { dong: { buoi: number; status: string; note: string | null; phieu: { id: string; classSessionId: string } | null }[] };
    expect(cu.dong.map((d) => [d.buoi, d.status, d.note])).toEqual([[1, "PRESENT", null], [2, "ABSENT_EXCUSED", "chưa vào"], [3, "LATE", "có phép"], [4, "ABSENT_EXCUSED", null], [5, "ABSENT_EXCUSED", null]]);
    expect(cu.dong.map((d) => d.phieu && [d.phieu.id, d.phieu.classSessionId])).toEqual([[id("f1"), b(1)], [id("f3"), b(3)], [id("f4"), b(4)], null, null]);
  });

  it("[DBDB-06] buổi 4 vẫn VẮNG dù có nhận xét: phiếu nằm yên, ghép học bù; buổi 3 khai chờ xếp thì không ghép", async () => {
    const B: PhamViDoi = { ...P, nguon: [1, 3], giuPhieu: [4], choXep: [3] };
    // Không khai `giuPhieu` thì vẫn từ chối như cũ.
    expect((await lapKeHoachDoi(db, { ...B, giuPhieu: [] }, NOW)).ok).toBe(false);
    expect(await chay(B)).toEqual({ phieuDoi: 1, canBuTao: 2, daGhep: 2 });
    expect(await docDd()).toMatchObject({ [b(2)]: "LATE/NONE/có phép", [b(3)]: "ABSENT_EXCUSED/NEEDS_MAKEUP/", [b(4)]: "ABSENT_EXCUSED/NEEDS_MAKEUP/" });
    const f = await db.studentSessionFeedback.findMany({ where: { studentId: HV }, orderBy: { classSessionId: "asc" } });
    expect(f.map((x) => [x.classSessionId, x.comment, x.projectName])).toEqual([[b(1), "chữ 1", "Bài số 1"], [b(2), "chữ 3", "Bài số 2"], [b(4), "chữ 4", "Bài số 4"]]);
    expect(await dong(3)).toMatchObject({ status: "PENDING", makeupSessionId: null });
    expect(await dong(4)).toMatchObject({ status: "SCHEDULED", makeupSessionId: g(4) });
    // Học bù xong, nhận xét thật của buổi ghép thay phiếu giữ tại chỗ.
    await chamGhep(4, "PRESENT");
    await db.studentSessionFeedback.create({ data: { classSessionId: g(4), studentId: HV, comment: "buổi ghép", createdById: GV } });
    await db.$transaction((tx) => dongBoNhanXetGhepLop(tx, { sessionId: g(4), studentIds: [HV] }));
    expect((await db.studentSessionFeedback.findUniqueOrThrow({ where: { classSessionId_studentId: { classSessionId: b(4), studentId: HV } } })).comment).toBe("buổi ghép");
  });

  it("[DBDB-03] chạy lần hai ⇒ từ chối, không dời chồng", async () => {
    await chay();
    expect((await lapKeHoachDoi(db, P, NOW)).ok).toBe(false);
  });

  it.each([
    ["nhận xét nằm ngoài danh sách khai", () => db.studentSessionFeedback.create({ data: { classSessionId: b(5), studentId: HV, comment: "x", createdById: GV } })],
    ["buổi khai không có nhận xét", () => db.studentSessionFeedback.delete({ where: { id: id("f3") } })],
    ["có mặt ngoài danh sách khai", () => db.attendance.update({ where: { id: id("a5") }, data: { status: "PRESENT" } })],
    ["nhu cầu bù đã dùng lượt", () => db.makeupNeed.update({ where: { id: id("n4") }, data: { usedQuota: true } })],
    ["lớp ghép không còn buổi dạy bài đó", () => db.classSession.update({ where: { id: g(5) }, data: { status: "CANCELLED" } })],
    ["lớp ghép hết chỗ", async () => {
      await db.class.update({ where: { id: GHEP }, data: { maxStudents: 1 } });
      await db.enrollment.create({ data: { studentId: HV, classId: GHEP, courseId: KHOA, status: "ACTIVE" } });
    }],
  ])("[DBDB-04] từ chối: %s", async (_t, lam) => {
    await lam();
    expect((await lapKeHoachDoi(db, P, NOW)).ok).toBe(false);
  });

  it("[GL-01] giáo viên lớp ghép chấm CÓ MẶT ⇒ buổi gốc thành đã bù; nhận xét chép về buổi gốc", async () => {
    await chay();
    await chamGhep(4, "PRESENT");
    expect((await dong(4)).status).toBe("COMPLETED");
    expect((await docDd())[b(4)]).toBe("ABSENT_EXCUSED/MADE_UP/");
    await db.studentSessionFeedback.create({ data: { classSessionId: g(4), studentId: HV, comment: "buổi ghép", createdById: GV } });
    expect(await db.$transaction((tx) => dongBoNhanXetGhepLop(tx, { sessionId: g(4), studentIds: [HV] }))).toBe(1);
    expect((await db.studentSessionFeedback.findUniqueOrThrow({ where: { classSessionId_studentId: { classSessionId: b(4), studentId: HV } } })).comment).toBe("buổi ghép");
  });

  it("[GL-02] chấm VẮNG ở buổi ghép ⇒ buổi gốc chờ xếp lại, KHÔNG sinh thêm dòng cần bù; sửa lại thành có mặt thì hoàn tất", async () => {
    await chay();
    const truoc = await db.makeupNeed.count({ where: { studentId: HV } });
    await chamGhep(4, "PRESENT");
    await chamGhep(4, "ABSENT_EXCUSED");
    expect(await db.makeupNeed.count({ where: { studentId: HV } })).toBe(truoc);
    expect((await dong(4)).status).toBe("PENDING");
    expect((await docDd())[b(4)]).toBe("ABSENT_EXCUSED/NEEDS_MAKEUP/");
    expect((await db.attendance.findUniqueOrThrow({ where: { sessionId_studentId: { sessionId: g(4), studentId: HV } } })).makeupStatus).toBe("NONE");
    await chamGhep(4, "PRESENT");
    expect((await dong(4)).status).toBe("COMPLETED");
  });

  it("[GL-03] lớp ghép HUỶ buổi ⇒ bé sang buổi thay cùng bài; NGHỈ & LÙI BÀI ⇒ bé theo bài sang buổi mới", async () => {
    await chay();
    const baiCuaBuoiGhep = async (n: number) => {
      const s = await db.classSession.findUniqueOrThrow({ where: { id: (await dong(n)).makeupSessionId! } });
      return [s.id === g(n), s.status, s.lessonId];
    };
    expect(await cancelSession({ sessionId: g(4), reason: "nghỉ Tết", actorId: GV, actorName: "GV", dongBoPhanCong: false, toanQuyen: false })).toMatchObject({ ok: true });
    expect(await baiCuaBuoiGhep(4)).toEqual([false, "SCHEDULED", id("l4")]);
    await nghiBuoiLop({ sessionId: g(5), actor: { id: GV, name: "GV" }, lyDo: "nghỉ Tết" });
    expect(await baiCuaBuoiGhep(5)).toEqual([false, "SCHEDULED", id("l5")]);
    expect(await baiCuaBuoiGhep(4)).toEqual([false, "SCHEDULED", id("l4")]);
  });

  it("[GL-04] cổng ghi của giáo viên nhận bé TRƯỚC khi chấm, sau khi chấm có mặt và sau khi chấm vắng", async () => {
    const trongDanhSach = async () => (await getSessionRosterStudentIds(SYSTEM_ACTOR, g(4))).has(HV);
    expect(await trongDanhSach()).toBe(false);
    await chay();
    expect(await trongDanhSach()).toBe(true);
    await chamGhep(4, "PRESENT");
    expect(await trongDanhSach()).toBe(true);
    await chamGhep(4, "ABSENT_EXCUSED");
    expect(await trongDanhSach()).toBe(true);
  });

  it("[GL-05] huỷ rồi MỞ LẠI buổi ⇒ bé về buổi cũ; bé đã học ở buổi thay thì KHÔNG mở lại được", async () => {
    await chay();
    const huy = () => cancelSession({ sessionId: g(4), reason: "nghỉ Tết", actorId: GV, actorName: "GV", dongBoPhanCong: false, toanQuyen: false });
    await huy();
    expect((await dong(4)).makeupSessionId).not.toBe(g(4));
    expect(await moLaiBuoi({ sessionId: g(4), actorId: GV, actorName: "GV", now: NOW })).toMatchObject({ ok: true, daGoBuoiBu: true });
    expect((await dong(4)).makeupSessionId).toBe(g(4));

    const lan2 = await huy();
    await db.makeupNeed.update({ where: { id: id("n4") }, data: { status: "COMPLETED" } });
    expect(lan2.ok).toBe(true);
    expect((await moLaiBuoi({ sessionId: g(4), actorId: GV, actorName: "GV", now: NOW })).ok).toBe(false);
  });

  it("[GL-06] trung tâm nghỉ lễ ⇒ buổi ghép dời NGÀY, bé vẫn ở đúng buổi đúng bài", async () => {
    await chay();
    const truoc = await db.classSession.findUniqueOrThrow({ where: { id: g(4) } });
    const r = await luiLichLop({ classId: GHEP, ngayNghi: new Set(["2027-01-14"]), actor: { id: GV, name: "GV" }, lyDo: "nghỉ Tết", now: NOW });
    expect(r.moves.map((m) => m.id)).toContain(g(4));
    const sau = await db.classSession.findUniqueOrThrow({ where: { id: g(4) } });
    expect(sau.date > truoc.date).toBe(true);
    expect([sau.lessonId, (await dong(4)).makeupSessionId]).toEqual([id("l4"), g(4)]);
  });
});
