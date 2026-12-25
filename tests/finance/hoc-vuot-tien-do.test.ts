// Buổi học vượt đã hoàn tất (không có dòng điểm danh) phải được đếm là đã học — trên POSTGRES THẬT.
import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { getStudentClassProgress } from "@/lib/students/progress";
import { getStudentProgressForClasses } from "@/lib/progress";
import { attendanceSummary } from "@/lib/attendance/summary";
import { getNearingEndEnrollments } from "@/lib/students/renewal";
import { RUN_DB_TESTS, LY_DO_BO_QUA } from "@/tests/_helpers/db-gate";

if (!RUN_DB_TESTS) console.warn(`[HVTD-DB] BỎ QUA bộ chạm DB: ${LY_DO_BO_QUA}`);

const T = "fx-hv-";
const CS = `${T}cs`;
const KHOA = `${T}khoa`;
const LOP = `${T}lop`;
const HV = `${T}hv`;
const GD = `${T}gd`;
const NGAY = 86_400_000;
const GOC = new Date("2026-10-01T03:00:00Z");
const buoi = (n: number) => `${T}s${n}`;

async function don() {
  await db.makeupNeed.deleteMany({ where: { studentId: HV } });
  await db.attendance.deleteMany({ where: { studentId: HV } });
  await db.classSession.deleteMany({ where: { classId: LOP } });
  await db.enrollment.deleteMany({ where: { id: GD } });
  await db.class.deleteMany({ where: { id: LOP } });
  await db.course.deleteMany({ where: { id: KHOA } });
  await db.student.deleteMany({ where: { id: HV } });
  await db.center.deleteMany({ where: { id: CS } });
}

const bu = (n: number, status: "COMPLETED" | "PENDING" = "COMPLETED") =>
  db.makeupNeed.create({ data: { studentId: HV, classId: LOP, centerId: CS, courseId: KHOA, missedSessionId: buoi(n), status, sourceType: "ORDER_CONVERSION" } });

/** 6 buổi đã diễn ra: 1-3 trước khi bé vào (không có dòng điểm danh), 4 vắng, 5-6 có mặt. */
async function dung() {
  await don();
  await db.center.create({ data: { id: CS, name: "CS HV", slug: CS, address: "x" } });
  await db.course.create({ data: { id: KHOA, name: "Khoá HV", slug: KHOA, totalSessions: 8 } });
  await db.class.create({ data: { id: LOP, name: "Lớp HV", courseId: KHOA, centerId: CS } });
  await db.student.create({ data: { id: HV, name: "HV HV", centerId: CS } });
  await db.enrollment.create({ data: { id: GD, studentId: HV, classId: LOP, courseId: KHOA, status: "STUDYING", centerId: CS } });
  for (let n = 1; n <= 6; n++) await db.classSession.create({ data: { id: buoi(n), classId: LOP, date: new Date(GOC.getTime() + n * NGAY), centerId: CS } });
  await db.attendance.create({ data: { sessionId: buoi(4), studentId: HV, status: "ABSENT" } });
  for (const n of [5, 6]) await db.attendance.create({ data: { sessionId: buoi(n), studentId: HV, status: "PRESENT" } });
}

const daHoc = async () => (await getStudentClassProgress(HV, LOP)).attended;

describe.skipIf(!RUN_DB_TESTS)("[HVTD-DB] học vượt tính vào tiến độ", () => {
  beforeEach(dung);
  afterAll(don);

  it("[HVTD-DB-01] chưa hoàn tất thì chưa tính", async () => {
    await bu(1, "PENDING");
    expect(await daHoc()).toBe(2);
  });

  it("[HVTD-DB-02] hoàn tất: mọi màn đếm cùng một số, buổi bù vắng không đếm đôi", async () => {
    for (const n of [1, 2, 3, 4]) await bu(n);
    expect(await daHoc()).toBe(6);
    expect((await getStudentProgressForClasses(HV, [LOP])).get(LOP)).toMatchObject({ attendedSessions: 6, totalSessions: 6 });
    expect(await attendanceSummary(GD)).toMatchObject({ attended: 6, absent: 0, daDienRa: 6 });
    const sapHet = await getNearingEndEnrollments({ threshold: 8, studentIds: [HV] });
    expect(sapHet[0]).toMatchObject({ attended: 6, remaining: 2 });
  });

  it("[HVTD-DB-03] dòng vắng ghi SAU khi đã học vượt không xoá mất buổi đã học", async () => {
    await bu(1);
    await db.attendance.create({ data: { sessionId: buoi(1), studentId: HV, status: "ABSENT", makeupStatus: "NEEDS_MAKEUP" } });
    expect(await daHoc()).toBe(3);
  });

  it("[HVTD-DB-04] buổi đã huỷ không được tính", async () => {
    await bu(1);
    await db.classSession.update({ where: { id: buoi(1) }, data: { status: "CANCELLED" } });
    expect(await daHoc()).toBe(2);
  });
});
