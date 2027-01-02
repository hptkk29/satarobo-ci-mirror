// tests/hoc-bu/go-vang-truoc-vao-lop.test.ts — [GVD] kế hoạch gỡ «vắng» do di trú trước ngày bé vào lớp, trên Postgres THẬT (22/12/2026).
// Chạy: pnpm test:hoc-bu-db. Mô phỏng ca Ngô Duy Anh: buổi 0-1 bị di trú ghi vắng, buổi 2 đã học bù THẬT, buổi 3 là buổi ĐẦU có mặt, buổi 4 vắng SAU ngày vào lớp (cũng nguồn di trú — phải giữ).
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { RUN_DB_TESTS, LY_DO_BO_QUA } from "@/tests/_helpers/db-gate";
import { lapKeHoachGo } from "@/lib/hoc-bu/go-vang-truoc-vao-lop";

if (!RUN_DB_TESTS) console.warn(`[GVD] BỎ QUA bộ chạm DB: ${LY_DO_BO_QUA}`);

const T = "fx-gvd-";
const id = (s: string) => `${T}${s}`;
const [CS, KHOA, CUR, BAI, LOP, HV] = [id("cs"), id("khoa"), id("cur"), id("bai"), id("lop"), id("hv")];
const B = [0, 1, 2, 3, 4].map((i) => id(`b${i}`));
const N = [0, 1, 2, 3].map((i) => id(`n${i}`));

async function don() {
  await db.makeupNeed.deleteMany({ where: { studentId: HV } });
  await db.attendance.deleteMany({ where: { studentId: HV } });
  await db.classSession.deleteMany({ where: { classId: LOP } });
  await db.enrollment.deleteMany({ where: { studentId: HV } });
  await db.class.deleteMany({ where: { id: LOP } });
  await db.lesson.deleteMany({ where: { id: BAI } });
  await db.curriculum.deleteMany({ where: { id: CUR } });
  await db.course.deleteMany({ where: { id: KHOA } });
  await db.student.deleteMany({ where: { id: HV } });
  await db.center.deleteMany({ where: { id: CS } });
}

async function dung() {
  await don();
  await db.center.create({ data: { id: CS, name: "Cơ sở GVD", slug: `${T}cs`, address: "114 Hoàng Diệu" } });
  await db.course.create({ data: { id: KHOA, name: "Khoá GVD", slug: `${T}khoa`, totalSessions: 12, price: 1 } });
  await db.curriculum.create({ data: { id: CUR, courseId: KHOA, name: "GT GVD" } });
  await db.lesson.create({ data: { id: BAI, curriculumId: CUR, order: 1, title: "Bài 1", moduleCode: "M1" } });
  await db.class.create({ data: { id: LOP, name: LOP, courseId: KHOA, centerId: CS, status: "ACTIVE", startTime: "18:00", endTime: "19:30" } });
  await db.student.create({ data: { id: HV, name: "Bé GVD", centerId: CS, parentName: "PH", parentPhone: "0900000001" } });
  await db.enrollment.create({ data: { id: id("gd"), studentId: HV, classId: LOP, courseId: KHOA, status: "ACTIVE" } });
  for (const [i, b] of B.entries()) {
    await db.classSession.create({ data: { id: b, classId: LOP, date: new Date(`2026-08-${10 + i}T11:00:00.000Z`), lessonId: BAI, status: "COMPLETED", centerId: CS } });
  }
  const att = (i: number, status: "ABSENT_EXCUSED" | "PRESENT" | "ABSENT_UNEXCUSED", makeupStatus: "NEEDS_MAKEUP" | "MADE_UP" | "NONE") =>
    db.attendance.create({ data: { id: id(`a${i}`), sessionId: B[i]!, studentId: HV, status, makeupStatus, centerId: CS } });
  await att(0, "ABSENT_EXCUSED", "NEEDS_MAKEUP");
  await att(1, "ABSENT_EXCUSED", "NEEDS_MAKEUP");
  await att(2, "ABSENT_EXCUSED", "MADE_UP");
  await att(3, "PRESENT", "NONE");
  await att(4, "ABSENT_EXCUSED", "NEEDS_MAKEUP");
  const need = (i: number, buoi: number, status: "PENDING" | "CANCELLED" | "COMPLETED", sourceType: "SYSTEM_MIGRATION" | "ABSENCE") =>
    db.makeupNeed.create({
      data: { id: N[i]!, studentId: HV, classId: LOP, centerId: CS, courseId: KHOA, sourceType, missedSessionId: B[buoi]!, missedLessonId: BAI, status, originalAttendanceId: id(`a${buoi}`) },
    });
  await need(0, 0, "PENDING", "SYSTEM_MIGRATION");
  await need(1, 1, "CANCELLED", "SYSTEM_MIGRATION");
  await need(2, 2, "COMPLETED", "SYSTEM_MIGRATION");
  await need(3, 4, "PENDING", "SYSTEM_MIGRATION");
}

const P = (soDong: number) => ({ studentId: HV, classId: LOP, soDong });

describe.skipIf(!RUN_DB_TESTS)("[GVD] kế hoạch gỡ vắng trước ngày vào lớp", () => {
  beforeEach(dung);
  afterAll(don);

  it("[GVD-01] chỉ gỡ buổi di trú TRƯỚC buổi có mặt đầu tiên; giữ buổi đã bù thật và buổi vắng thật sau đó", async () => {
    const kh = await lapKeHoachGo(db, P(2));
    expect(kh.ok).toBe(true);
    if (!kh.ok) return;
    expect(kh.dong.map((d) => d.needId).sort()).toEqual([N[0], N[1]].sort());
    expect(kh.daBuThat).toBe(1);
  });

  it("[GVD-02] khai sai số dòng ⇒ từ chối (thừa hoặc thiếu)", async () => {
    expect((await lapKeHoachGo(db, P(3))).ok).toBe(false);
    expect((await lapKeHoachGo(db, P(1))).ok).toBe(false);
  });

  it("[GVD-03] nhu cầu đã dùng lượt ⇒ từ chối cả bé", async () => {
    await db.makeupNeed.update({ where: { id: N[0]! }, data: { usedQuota: true } });
    const kh = await lapKeHoachGo(db, P(2));
    expect(kh.ok).toBe(false);
  });

  it("[GVD-04] nhu cầu đã xếp buổi bù (SCHEDULED) ⇒ từ chối", async () => {
    await db.makeupNeed.update({ where: { id: N[0]! }, data: { status: "SCHEDULED" } });
    expect((await lapKeHoachGo(db, P(2))).ok).toBe(false);
  });

  it("[GVD-05] điểm danh gốc không phải vắng có phép ⇒ từ chối", async () => {
    await db.attendance.update({ where: { id: id("a0") }, data: { status: "ABSENT_UNEXCUSED" } });
    expect((await lapKeHoachGo(db, P(2))).ok).toBe(false);
  });

  it("[GVD-06] bé chưa có buổi nào có mặt ⇒ từ chối (không xác định được ngày vào lớp)", async () => {
    await db.attendance.update({ where: { id: id("a3") }, data: { status: "ABSENT_UNEXCUSED" } });
    expect((await lapKeHoachGo(db, P(2))).ok).toBe(false);
  });
});
