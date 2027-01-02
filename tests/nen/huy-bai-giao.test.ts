// tests/nen/huy-bai-giao.test.ts — [HBG-*] GV huỷ bài đã giao nhầm (02/01/2027), Postgres THẬT.
// Chạy: pnpm test:nen-db. Mỗi ca tự dựng lại từ đầu.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { RUN_DB_TESTS, LY_DO_BO_QUA } from "@/tests/_helpers/db-gate";
import { huyBaiDaGiao, LoiHuyBai } from "@/lib/assignments/huy-bai-giao";

if (!RUN_DB_TESTS) console.warn(`[HBG] BỎ QUA bộ chạm DB: ${LY_DO_BO_QUA}`);

const T = "fx-hbg-";
const id = (s: string) => `${T}${s}`;
const [CS, KHOA, LOP, HV1, HV2, DE, BAI, CAU] = ["cs", "khoa", "lop", "hv1", "hv2", "de", "bai", "cau"].map(id) as [string, string, string, string, string, string, string, string];

async function don() {
  await db.auditLog.deleteMany({ where: { entityId: { startsWith: T } } });
  await db.assignmentSubmission.deleteMany({ where: { assignment: { classId: LOP } } });
  await db.assignment.deleteMany({ where: { classId: LOP } });
  await db.assignmentTemplate.deleteMany({ where: { id: DE } });
  await db.class.deleteMany({ where: { id: LOP } });
  await db.course.deleteMany({ where: { id: KHOA } });
  await db.student.deleteMany({ where: { id: { in: [HV1, HV2] } } });
  await db.center.deleteMany({ where: { id: CS } });
}
async function dung() {
  await don();
  await db.center.create({ data: { id: CS, name: "Cơ sở HBG", slug: `${T}cs`, address: "114 Hoàng Diệu" } });
  await db.course.create({ data: { id: KHOA, name: "Khoá HBG", slug: `${T}khoa`, totalSessions: 12, price: 12_000_000 } });
  await db.class.create({ data: { id: LOP, name: LOP, courseId: KHOA, centerId: CS, status: "ACTIVE", startTime: "18:00", endTime: "19:30" } });
  for (const h of [HV1, HV2]) await db.student.create({ data: { id: h, name: h, centerId: CS, parentName: "PH", parentPhone: "0900000000" } });
  await db.assignmentTemplate.create({ data: { id: DE, title: "Đề", description: "Mô tả" } });
  await db.assignment.create({
    data: {
      id: BAI, title: "Bài giao nhầm", description: "Mô tả", classId: LOP, templateId: DE, status: "PUBLISHED",
      questions: { create: { id: CAU, type: "ESSAY", text: "Câu 1" } },
      submissions: { create: [HV1, HV2].map((studentId) => ({ studentId })) },
    },
  });
}
const huy = () => db.$transaction((tx) => huyBaiDaGiao(tx, { assignmentId: BAI, actor: { id: null, name: "GV HBG" } }));
const giaoLai = () => db.assignment.create({ data: { id: id("bai2"), title: "Giao lại", description: "x", classId: LOP, templateId: DE, status: "PUBLISHED" } });
const nhatKy = () => db.auditLog.findMany({ where: { entityId: BAI }, select: { action: true } });

describe.skipIf(!RUN_DB_TESTS)("[HBG] GV huỷ bài đã giao — Postgres thật", () => {
  beforeEach(dung);
  afterAll(don);

  it("[HBG-01] chưa em nào nộp ⇒ xoá hẳn bài + câu hỏi bản sao + dòng chưa nộp; đề gốc còn, giao lại được", async () => {
    expect(await huy()).toEqual({ ket: "DA_XOA" });
    expect(await db.assignment.count({ where: { id: BAI } })).toBe(0);
    expect(await db.question.count({ where: { id: CAU } })).toBe(0);
    expect(await db.assignmentSubmission.count({ where: { assignmentId: BAI } })).toBe(0);
    expect(await db.assignmentTemplate.count({ where: { id: DE } })).toBe(1);
    await expect(giaoLai()).resolves.toBeTruthy();
    expect(await nhatKy()).toEqual([{ action: "assignment.deleted-by-teacher" }]);
  });

  it("[HBG-02] đã có em nộp ⇒ chỉ ẩn bài, bài làm + điểm còn nguyên, em chưa nộp không bị tính thiếu, giao lại được", async () => {
    await db.assignmentSubmission.updateMany({ where: { assignmentId: BAI, studentId: HV1 }, data: { status: "GRADED", score: 8, textAnswer: "bài của em" } });
    expect(await huy()).toEqual({ ket: "DA_HUY", soBaiNop: 1 });
    expect(await db.assignment.findUnique({ where: { id: BAI }, select: { status: true, templateId: true } })).toEqual({ status: "ARCHIVED", templateId: null });
    const con = await db.assignmentSubmission.findMany({ where: { assignmentId: BAI }, select: { studentId: true, score: true, textAnswer: true } });
    expect(con).toEqual([{ studentId: HV1, score: 8, textAnswer: "bài của em" }]);
    await expect(giaoLai()).resolves.toBeTruthy();
    expect(await nhatKy()).toEqual([{ action: "assignment.cancelled-by-teacher" }]);
  });

  it("[HBG-03] bấm lần hai, hoặc bài còn nháp ⇒ từ chối, không đổi gì", async () => {
    await db.assignment.update({ where: { id: BAI }, data: { status: "DRAFT" } });
    await expect(huy()).rejects.toBeInstanceOf(LoiHuyBai);
    expect(await db.assignmentSubmission.count({ where: { assignmentId: BAI } })).toBe(2);
    await db.assignment.update({ where: { id: BAI }, data: { status: "CLOSED" } });
    await huy();
    await expect(huy()).rejects.toBeInstanceOf(LoiHuyBai);
  });
});
