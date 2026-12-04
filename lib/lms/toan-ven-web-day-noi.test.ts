import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * [TWW] MOBILE-17 — DÂY NỐI các cổng toàn vẹn của phía WEB (Server Action nộp / tự lưu / bắt đầu / chấm) + phần đổi ở API di động, chạy trong `test:unit` (CI gương)
 * với DB GIẢ ghi lại từng lời gọi THEO THỨ TỰ. Bộ Postgres thật (`tests/mobile-api/toan-ven-web-bai-nop.spec.ts`) KHÔNG nằm trong CI gương: không có tệp này thì gỡ một cổng vẫn xanh trên CI.
 * Mỗi ca khẳng định cả kết quả lẫn «không phép ghi nào chạy», hoặc thứ tự khoá → đọc.
 */
const M = vi.hoisted(() => {
  const nhatKy: string[] = [];
  const thamSo: { ten: string; arg: unknown }[] = [];
  const traVe = new Map<string, unknown>();
  const goi = (ten: string, arg: unknown) => {
    nhatKy.push(ten);
    thamSo.push({ ten, arg });
    const v = traVe.get(ten);
    return Promise.resolve().then(() => (typeof v === "function" ? (v as (a: unknown) => unknown)(arg) : v));
  };
  const sql = (s: TemplateStringsArray, ...gia: unknown[]) => {
    nhatKy.push(`sql:${s.join("?")} :: ${gia.join("|")}`);
    return Promise.resolve([]);
  };
  const models = new Map<string, unknown>();
  const db: unknown = new Proxy(
    {},
    {
      get(_t, m: string) {
        if (m === "$transaction") return (fn: unknown) => Promise.resolve(typeof fn === "function" ? (fn as (tx: unknown) => unknown)(db) : Promise.all(fn as Promise<unknown>[]));
        if (m === "$queryRaw" || m === "$executeRaw") return sql;
        if (m === "then") return undefined;
        if (!models.has(m)) models.set(m, new Proxy({}, { get: (_x, h: string) => (arg: unknown) => goi(`${m}.${h}`, arg) }));
        return models.get(m);
      },
    },
  );
  return { nhatKy, thamSo, traVe, db, lamMoi: [] as string[] };
});

vi.mock("@/lib/db", () => ({ db: M.db }));
vi.mock("@/lib/portal/db", () => ({ portalDb: () => M.db, portalTx: (fn: (tx: unknown) => unknown) => Promise.resolve(fn(M.db)) }));
vi.mock("@/lib/portal/session", () => ({ requireActiveStudent: async () => ({ studentId: "hs1", ctx: { parentUserId: "ph1", children: [{ id: "hs1" }] } }) }));
vi.mock("@/lib/portal/muc-tam-an", () => ({ LOI_MUC_DANG_AN: "an", mucBaiTapBaiThiDangHien: () => true }));
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => void M.lamMoi.push(p), revalidateTag: () => undefined, unstable_cache: (f: unknown) => f }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: () => undefined, notFound: () => undefined }));
vi.mock("@/lib/lms/exam-access", () => ({ markHomeworkAfterAttempt: async () => undefined, studentCanAccessExam: async () => true }));
vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "ad1", role: "SUPER_ADMIN" } }) }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({ isSuperAdmin: true, isHoLevel: true, assignedClassIds: new Set(["c1"]) }) }));
vi.mock("@/lib/auth/check-permission", () => ({ checkPermission: async () => true, assertPermission: async () => undefined }));
vi.mock("@/lib/db-scope", () => ({ scopedDb: () => M.db, passesScope: () => true, getModelVisibleCenterIds: () => "ALL", actorGiangDay: (a: unknown) => a, withMakeupException: () => M.db }));
vi.mock("@/app/(admin)/admin/sessions/[id]/_actions", () => ({ canManageSessionClass: async () => true }));
vi.mock("@/lib/events/publish", () => ({ publishEvent: async () => undefined }));

vi.mock("@/lib/email/queue", () => ({ enqueueEmail: async () => undefined }));
vi.mock("@/lib/audit", async (goc) => ({ ...(await goc<Record<string, unknown>>()), writeAudit: async () => undefined }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true, remaining: 1, resetAt: Date.now() + 1000 }) }));
vi.mock("@/lib/mobile-api/dich-vu/hoc-tap", () => ({ batNeuTat: () => undefined }));

import { deleteAssignment, gradeSubmission, gradeSubmissionRubric, recordSubmission } from "@/app/(admin)/admin/assignments/_actions";
import { manualGradeAnswer } from "@/app/(admin)/admin/exams/_actions";
import { gradeBatchAction } from "@/app/(teacher)/teacher/cham-bai/_actions";
import { submitAssignment } from "@/app/(portal)/portal/bai-tap/actions";
import { saveAnswer, startAttempt, submitAttempt } from "@/app/(portal)/portal/bai-thi/actions";
import { nopLuot } from "@/lib/mobile-api/dich-vu/bai-thi-luot";
import { nopBaiTap } from "@/lib/mobile-api/dich-vu/hoc-tap-nop";
import type { MaHocVienDaKiem } from "@/lib/mobile-api/so-huu";
import { cauKhacBanDaThay, chiSuaTrenUngDung, cungCauWeb, quyetDinhLuuCau, revisionBaiNop, revisionCau, revisionLuot } from "@/lib/mobile-api/toan-ven-bai-nop";
import { RUBRIC_CRITERIA } from "@/lib/rubric/criteria";

const HS = "hs1" as MaHocVienDaKiem;
const now = new Date("2026-11-29T05:00:00Z");
const GHI = /^[a-zA-Z]+\.(create|createMany|update|updateMany|upsert|delete|deleteMany)$/;
const phepGhi = () => M.nhatKy.filter((x) => GHI.test(x));
const viTri = (re: RegExp) => M.nhatKy.findIndex((x) => re.test(x));
const doi = (o: Record<string, unknown>) => Object.entries(o).forEach(([k, v]) => M.traVe.set(k, v));
const argCua = (ten: string) => M.thamSo.filter((x) => x.ten === ten).map((x) => x.arg as Record<string, never>);
const loi = (p: Promise<unknown>) => p.then(() => "KHONG_NEM", (e: { code?: string; status?: number }) => `${e.status} ${e.code}`);
type Web = { ok: boolean; ma?: string; error?: string; revision?: string | null; attemptId?: string };
const web = async (p: Promise<unknown>) => (await p) as Web;

const KHOA_BT = /sql:SELECT pg_advisory_xact_lock.*:: lms-nop:a1:hs1/;
const KHOA_DONG_BT = /sql:SELECT "id" FROM "AssignmentSubmission" WHERE "assignmentId".*FOR UPDATE/;
const KHOA_CHAM = /sql:SELECT "id" FROM "AssignmentSubmission" WHERE "id".*FOR UPDATE/;
const KHOA_LUOT = /sql:SELECT pg_advisory_xact_lock.*:: thi-luot:l1/;
const KHOA_CAU = /sql:SELECT "id" FROM "ExamAnswer".*FOR UPDATE/;

beforeEach(() => {
  M.nhatKy.length = 0;
  M.thamSo.length = 0;
  M.lamMoi.length = 0;
  M.traVe.clear();
  process.env.R2_PUBLIC_URL = "https://cdn.tww.test";
  process.env.MOBILE_API_ENABLED = "true";
  if ((process.env.NEXTAUTH_SECRET ?? "").length < 32) process.env.NEXTAUTH_SECRET = "ci-build-only-secret-do-not-use-in-prod-32chars";
});

// ───────── NỘP BÀI TẬP ─────────
const TEP_APP = { id: "f-app", uploadId: "ve1", storageKey: "mobile/k1", fileUrl: "/api/lms/submission-file/f-app", fileName: "app.jpg", mimeType: "image/jpeg", fileSize: 10 };
const BAI = { id: "bn1", status: "SUBMITTED", textAnswer: "bản đang lưu", submittedAt: now, files: [TEP_APP], answers: [] };
const REV = revisionBaiNop(BAI)!;
const tepMoi = { fileUrl: "https://cdn.tww.test/uploads/submissions/x.jpg", fileName: "x.jpg", fileSize: 5, mimeType: "image/jpeg" };
const deBai = (o: Record<string, unknown> = {}, bai: unknown = BAI) =>
  doi({
    "assignment.findUnique": { id: "a1", classId: "c1", status: "PUBLISHED", dueAt: null, lateUntil: null, totalPoints: 10, allowText: true, allowFile: true, requireVideo: false, ...o },
    "enrollment.findFirst": { id: "gd1" },
    "question.findMany": [],
    "assignmentSubmission.findUnique": bai,
    "assignmentSubmission.update": { id: "bn1" },
    "assignmentSubmission.create": { id: "bn1" },
  });
const nop = (o: Record<string, unknown>) => web(submitAssignment({ assignmentId: "a1", ...o }));

describe("[TWW] web nộp bài tập", () => {
  it("[TWW-01] khoá tư vấn (đúng chuỗi app dùng) + khoá dòng đứng TRƯỚC lượt đọc bài đang lưu", async () => {
    deBai();
    await nop({ textAnswer: "mới", giuTepIds: ["f-app"], baseRevision: REV });
    const [a, b, c] = [viTri(KHOA_BT), viTri(KHOA_DONG_BT), viTri(/^assignmentSubmission\.findUnique$/)];
    expect([a >= 0, b > a, c > b]).toEqual([true, true, true]);
  });
  it.each([
    ["base cũ", { baseRevision: "r1-cu" }, "REVISION_CONFLICT"],
    ["base null khi đã có bài", { baseRevision: null }, "REVISION_CONFLICT"],
    ["không gửi base (tab cũ)", {}, "BASE_REVISION_REQUIRED"],
  ])("[TWW-02] %s ⇒ từ chối kèm bản đang lưu, không ghi gì", async (_t, base, ma) => {
    deBai();
    const r = (await nop({ textAnswer: "đè", ...base })) as Web & { banDangLuu?: { revision: string; chu: string } };
    expect([r.ok, r.ma, r.banDangLuu?.revision, r.banDangLuu?.chu, phepGhi()]).toEqual([false, ma, REV, "bản đang lưu", []]);
  });
  it("[TWW-03] giữ một tệp KHÔNG còn trong bài (dù base đúng) ⇒ xung đột, không ghi", async () => {
    deBai();
    const r = await nop({ textAnswer: "mới", giuTepIds: ["f-khong-con"], baseRevision: REV });
    expect([r.ok, r.ma, phepGhi()]).toEqual([false, "REVISION_CONFLICT", []]);
  });
  it("[TWW-04] bài đã chấm (đọc DƯỚI khoá) ⇒ DA_CHAM, không ghi", async () => {
    deBai({}, { ...BAI, status: "GRADED" });
    const r = await nop({ textAnswer: "mới", baseRevision: REV });
    expect([r.ok, r.ma, phepGhi()]).toEqual([false, "DA_CHAM", []]);
  });
  it("[TWW-05] gửi lại y hệt bản đang lưu bằng base cũ ⇒ ok, không ghi (kể cả khi bài vừa đóng)", async () => {
    deBai({ status: "CLOSED" });
    const r = await nop({ textAnswer: "bản đang lưu", giuTepIds: ["f-app"], baseRevision: null });
    expect([r.ok, r.revision, phepGhi()]).toEqual([true, REV, []]);
  });
  it("[TWW-06] bài không nhận chữ / không nhận tệp mà có gửi ⇒ từ chối, không ghi", async () => {
    deBai({ allowText: false });
    expect([(await nop({ textAnswer: "chữ", files: [tepMoi], baseRevision: REV })).ok, phepGhi()]).toEqual([false, []]);
    deBai({ allowFile: false });
    expect([(await nop({ textAnswer: "chữ", files: [tepMoi], baseRevision: REV })).ok, phepGhi()]).toEqual([false, []]);
  });
  it("[TWW-06b] bài yêu cầu video: tệp giữ + tệp mới đều không phải video ⇒ từ chối, không ghi; GIỮ được video đã nộp thì qua", async () => {
    deBai({ requireVideo: true });
    expect([(await nop({ textAnswer: "mới", giuTepIds: ["f-app"], files: [tepMoi], baseRevision: REV })).ok, phepGhi()]).toEqual([false, []]);
    const coVideo = { ...BAI, files: [{ ...TEP_APP, mimeType: "video/mp4" }] };
    deBai({ requireVideo: true }, coVideo);
    expect((await nop({ textAnswer: "mới", giuTepIds: ["f-app"], baseRevision: revisionBaiNop(coVideo) })).ok).toBe(true);
  });
  it("[TWW-07] chưa có dòng ⇒ create (KHÔNG upsert); đụng khoá duy nhất ⇒ xung đột, không đè", async () => {
    deBai({}, null);
    doi({ "assignmentSubmission.create": () => { throw Object.assign(new Error("trung"), { code: "P2002" }); } });
    const r = await nop({ textAnswer: "đầu", baseRevision: null });
    expect([r.ok, r.ma, phepGhi()]).toEqual([false, "REVISION_CONFLICT", ["assignmentSubmission.create"]]);
  });
  it("[TWW-08] ghi: chỉ gỡ dòng tệp KHÔNG được giữ (dòng của app còn nguyên), tệp mới được thêm", async () => {
    deBai();
    await nop({ textAnswer: "mới", giuTepIds: ["f-app"], files: [tepMoi], baseRevision: REV });
    expect(argCua("assignmentSubmissionFile.deleteMany")).toEqual([{ where: { submissionId: "bn1", id: { notIn: ["f-app"] } } }]);
    expect((argCua("assignmentSubmissionFile.createMany")[0] as unknown as { data: unknown[] }).data).toHaveLength(1);
    expect((argCua("assignmentSubmission.update")[0] as unknown as { data: { fileUrl: string } }).data.fileUrl).toBe(TEP_APP.fileUrl);
  });
});

// ───────── LƯỢT THI ─────────
const DE_THI = { id: "e1", title: "Đề", durationMinutes: 600, totalPoints: 1, passingScore: 1, shuffleQuestions: false, shuffleChoices: false, showResultAfterSubmit: true, maxAttempts: 1, closeAt: null };
const LUOT = { id: "l1", examId: "e1", studentId: "hs1", status: "IN_PROGRESS", startedAt: new Date(), submittedAt: null, deadlineAt: null, contentSnapshot: null, contentHash: null, seed: null, exam: DE_THI, answers: [] as unknown[] };
const CAU_DE = { id: "eq1", examId: "e1", points: 1, question: { type: "ESSAY", text: "Đề", imageUrl: null, correctAnswer: null, meta: null, choices: [] } };
const CAU = { answerData: null, selectedChoiceIds: [], textAnswer: "bản đang lưu" };
const deLuot = (o: { luot?: Record<string, unknown>; cau?: unknown } = {}) =>
  doi({
    "examAttempt.findUnique": { ...LUOT, ...o.luot },
    "examAttempt.findFirst": { ...LUOT, ...o.luot },
    "examAnswer.findUnique": o.cau === undefined ? CAU : o.cau,
    "examQuestion.findUnique": CAU_DE,
    "examQuestion.findMany": [CAU_DE],
    "examAnswer.update": CAU,
    "examAnswer.create": CAU,
  });
const luu = (o: Record<string, unknown>) => web(saveAnswer({ attemptId: "l1", examQuestionId: "eq1", ...o } as never));

describe("[TWW] web tự lưu câu", () => {
  it("[TWW-09] khoá lượt → đọc trạng thái → khoá dòng câu → đọc câu → ghi", async () => {
    deLuot();
    await luu({ textAnswer: "mới", baseRevision: revisionCau(CAU) });
    const t = [KHOA_LUOT, /^examAttempt\.findFirst$/, KHOA_CAU, /^examAnswer\.findUnique$/, /^examAnswer\.update$/].map(viTri);
    expect(t.every((v, i) => v >= 0 && (i === 0 || v > t[i - 1]!)), String(t)).toBe(true);
  });
  it("[TWW-10] lượt đã nộp (đọc DƯỚI khoá) ⇒ LUOT_DA_NOP, không ghi", async () => {
    deLuot({ luot: { status: "SUBMITTED" } });
    doi({ "examAttempt.findUnique": LUOT }); // bản đọc NGOÀI khoá còn nói «đang làm»
    const r = await luu({ textAnswer: "mới", baseRevision: revisionCau(CAU) });
    expect([r.ok, r.ma, phepGhi()]).toEqual([false, "LUOT_DA_NOP", []]);
  });
  it.each([
    ["base cũ", { baseRevision: "a1-cu" }, "REVISION_CONFLICT"],
    ["không gửi base", {}, "BASE_REVISION_REQUIRED"],
  ])("[TWW-11] %s ⇒ từ chối, không ghi", async (_t, base, ma) => {
    deLuot();
    const r = await luu({ textAnswer: "mới", ...base });
    expect([r.ok, r.ma, phepGhi()]).toEqual([false, ma, []]);
  });
  it("[TWW-12] câu app giữ dạng web không hiển thị được ⇒ CHI_SUA_TREN_UNG_DUNG dù base đúng, không ghi", async () => {
    const cau = { answerData: { dang: "dien_khuyet", cho: ["x"] }, selectedChoiceIds: [], textAnswer: null };
    deLuot({ cau });
    const r = await luu({ textAnswer: "đè", baseRevision: revisionCau(cau) });
    expect([r.ok, r.ma, phepGhi()]).toEqual([false, "CHI_SUA_TREN_UNG_DUNG", []]);
  });
  it("[TWW-12b] gửi RỖNG vào câu app trả lời dạng cấu trúc (hai cột cũ rỗng) ⇒ KHÔNG coi là trùng, không trả revision của câu chưa thấy", async () => {
    const cau = { answerData: { dang: "dien_khuyet", cho: ["x"] }, selectedChoiceIds: [], textAnswer: null };
    deLuot({ cau });
    const r = await luu({ textAnswer: "", selectedChoiceIds: [], baseRevision: null });
    expect([r.ok, r.ma, r.revision, phepGhi()]).toEqual([false, "CHI_SUA_TREN_UNG_DUNG", undefined, []]);
  });
  it("[TWW-13b] đầu vào sai hình (base không phải chuỗi / bản đã thấy không phải bảng) ⇒ từ chối trước mọi khoá, không ghi", async () => {
    deLuot();
    expect((await luu({ textAnswer: "x", baseRevision: 5 })).ok).toBe(false);
    expect((await luu({ textAnswer: "x", selectedChoiceIds: "c1" })).ok).toBe(false);
    expect((await web(submitAttempt("l1", ["a1"] as never))).ok).toBe(false);
    expect([M.nhatKy.filter((x) => x.startsWith("sql:")), phepGhi()]).toEqual([[], []]);
  });
  it("[TWW-13] ghi từ web phải BỎ `answerData` (app đọc và chấm nó trước)", async () => {
    deLuot({ cau: { answerData: { dang: "tu_luan", vanBan: "app" }, selectedChoiceIds: [], textAnswer: "app" } });
    await luu({ textAnswer: "web", baseRevision: revisionCau({ answerData: { dang: "tu_luan", vanBan: "app" }, selectedChoiceIds: [], textAnswer: "app" }) });
    const d = (argCua("examAnswer.update")[0] as unknown as { data: Record<string, unknown> }).data;
    expect(["answerData" in d, d.answerData === undefined, d.answerData === null, d.textAnswer]).toEqual([true, false, false, "web"]); // Prisma.DbNull
    expect(String((d.answerData as { constructor: { name: string } }).constructor.name)).toBe("DbNull");
  });
  it("[TWW-14] gửi đúng thứ đang lưu ⇒ ok, không ghi (kể cả sau khi đã nộp)", async () => {
    deLuot({ luot: { status: "SUBMITTED" } });
    const r = await luu({ textAnswer: "  bản đang lưu  " });
    expect([r.ok, r.revision, phepGhi()]).toEqual([true, revisionCau(CAU), []]);
  });
  it("[TWW-15] lượt của nhà khác ⇒ từ chối TRƯỚC khi giữ bất kỳ khoá nào", async () => {
    deLuot({ luot: { studentId: "hs-khac" } });
    expect((await luu({ textAnswer: "x" })).ok).toBe(false);
    expect((await web(submitAttempt("l1", {}))).ok).toBe(false);
    expect(M.nhatKy.filter((x) => x.startsWith("sql:"))).toEqual([]);
  });
});

const HANG = (o: Record<string, unknown> = {}) => ({ id: "ans1", examQuestionId: "eq1", answerData: null, selectedChoiceIds: [], textAnswer: "bài", examQuestion: { points: 1, question: { type: "ESSAY", choices: [], correctAnswer: null } }, ...o });

describe("[TWW] web nộp lượt thi + bắt đầu", () => {
  it("[TWW-16] khoá lượt → dòng câu ORDER BY id → dòng lượt → đọc → ghi", async () => {
    deLuot({ luot: { answers: [HANG()] } });
    await submitAttempt("l1", { eq1: revisionCau(HANG())! });
    const t = [KHOA_LUOT, /sql:SELECT "id" FROM "ExamAnswer".*ORDER BY "id" FOR UPDATE/, /sql:SELECT "id" FROM "ExamAttempt".*FOR UPDATE/, /^examAttempt\.findFirst$/, /^examAnswer\.update$/, /^examAttempt\.update$/].map(viTri);
    expect(t.every((v, i) => v >= 0 && (i === 0 || v > t[i - 1]!)), String(t)).toBe(true);
  });
  it.each([
    ["màn thiếu một câu máy chủ có", {}, "REVISION_CONFLICT"],
    ["màn giữ revision cũ", { eq1: "a1-cu" }, "REVISION_CONFLICT"],
    ["tab cũ không gửi gì", undefined, "BASE_REVISION_REQUIRED"],
  ])("[TWW-17] %s ⇒ không nộp, không ghi", async (_t, daThay, ma) => {
    deLuot({ luot: { answers: [HANG()] } });
    const r = await web(submitAttempt("l1", daThay as never));
    expect([r.ok, r.ma, phepGhi()]).toEqual([false, ma, []]);
  });
  it("[TWW-18] lượt đã nộp (đọc DƯỚI khoá) ⇒ không chấm lại: cùng bài ⇒ ok, khác bài ⇒ LUOT_DA_NOP; không ghi gì", async () => {
    deLuot({ luot: { status: "GRADED", answers: [HANG()] } });
    doi({ "examAttempt.findUnique": LUOT });
    expect((await web(submitAttempt("l1", { eq1: revisionCau(HANG())! }))).ok).toBe(true);
    const r = await web(submitAttempt("l1", { eq1: "a1-khac" }));
    expect([r.ok, r.ma, phepGhi()]).toEqual([false, "LUOT_DA_NOP", []]);
  });
  it("[TWW-18b] `giuTrang` ⇒ KHÔNG làm mới trang đang mở (làm mới là chuyển hướng, mất chữ chưa lưu); bình thường vẫn làm mới", async () => {
    deLuot({ luot: { answers: [HANG()] } });
    expect((await web(submitAttempt("l1", { eq1: revisionCau(HANG())! }, { giuTrang: true }))).ok).toBe(true);
    expect(M.lamMoi).toEqual([]);
    expect((await web(submitAttempt("l1", { eq1: revisionCau(HANG())! }))).ok).toBe(true);
    expect(M.lamMoi).toContain("/portal/bai-thi");
  });
  it("[TWW-19] nộp lượt có tệp sản phẩm ⇒ vé chuyển ATTACHED", async () => {
    const hang = HANG({ answerData: { dang: "nop_san_pham", tepIds: ["ve9"] }, textAnswer: null, examQuestion: { points: 1, question: { type: "VIDEO", choices: [], correctAnswer: null } } });
    deLuot({ luot: { answers: [hang] } });
    expect((await web(submitAttempt("l1", { eq1: revisionCau(hang)! }))).ok).toBe(true);
    expect(argCua("mobileUpload.updateMany")).toMatchObject([{ where: { id: { in: ["ve9"] }, attemptId: "l1", studentId: "hs1", status: "UPLOADED" }, data: { status: "ATTACHED" } }]);
  });
  it("[TWW-20] bắt đầu: khoá (đề, học viên) đúng chuỗi của app đứng TRƯỚC lượt tìm bài dở", async () => {
    doi({ "exam.findUnique": { ...DE_THI, classId: "c1", status: "PUBLISHED", openAt: null, _count: { examQuestions: 1 } }, "examQuestion.findMany": [CAU_DE], "examAttempt.findFirst": null, "examAttempt.count": 0, "examAttempt.create": { id: "l-moi" } });
    expect((await web(startAttempt("e1"))).attemptId).toBe("l-moi");
    const [a, b] = [viTri(/sql:SELECT pg_advisory_xact_lock.*:: thi-bat-dau:e1:hs1/), viTri(/^examAttempt\.findFirst$/)];
    expect([a >= 0, b > a]).toEqual([true, true]);
  });
});

// ───────── CHẤM ─────────
const HANG_CHAM = { ...BAI, assignmentId: "a1", studentId: "hs1", assignment: { totalPoints: 10, title: "BT", dueAt: null, class: { teacherId: "ad1", assistantId: null, centerId: "cs1" } }, student: { name: "An", parentUser: null } };
const deCham = (dangLuu: Record<string, unknown> = {}) => {
  let lan = 0;
  doi({ "assignmentSubmission.findUnique": () => (++lan === 1 ? HANG_CHAM : { ...HANG_CHAM, ...dangLuu }), "user.findUnique": { employeeId: "nv1" } });
};
const rubric = (baseRevision?: string) => web(gradeSubmissionRubric({ submissionId: "bn1", scores: RUBRIC_CRITERIA.map((c) => ({ criterion: c.key, level: "GOOD" })), feedback: "nhận xét đủ dài", ...(baseRevision ? { baseRevision } : {}) }));

describe("[TWW] chấm bài / ghi nhận hộ", () => {
  it("[TWW-21] chấm nhanh: bản đang lưu KHÁC bản đã xem ⇒ từ chối, không ghi; thiếu revision cũng vậy", async () => {
    deCham({ textAnswer: "học viên vừa nộp lại" });
    expect([(await web(gradeSubmission({ submissionId: "bn1", score: 5, baseRevision: REV }))).ok, phepGhi()]).toEqual([false, []]);
    deCham();
    expect([(await web(gradeSubmission({ submissionId: "bn1", score: 5 }))).ok, phepGhi()]).toEqual([false, []]);
  });
  it("[TWW-22] chấm đúng bản đã xem ⇒ khoá dòng → đọc lại → ghi", async () => {
    deCham();
    expect((await web(gradeSubmission({ submissionId: "bn1", score: 5, baseRevision: REV }))).ok).toBe(true);
    const khoa = viTri(KHOA_CHAM);
    const docSau = M.nhatKy.findIndex((x, i) => i > khoa && x === "assignmentSubmission.findUnique");
    expect([khoa >= 0, docSau > khoa, viTri(/^assignmentSubmission\.update$/) > docSau]).toEqual([true, true, true]);
  });
  it("[TWW-23] rubric: bản đã đổi ⇒ không xoá/ghi rubric, không đổi trạng thái", async () => {
    deCham({ textAnswer: "bản khác" });
    expect([(await rubric(REV)).ok, phepGhi()]).toEqual([false, []]);
  });
  it("[TWW-23b] chấm CẢ LỚP: một em có bài khác lúc mở bảng ⇒ không em nào nhận điểm; đúng hết ⇒ khoá từng em (đúng chuỗi của người nộp) rồi mới ghi", async () => {
    doi({
      "assignment.findUnique": { id: "a1", classId: "c1", totalPoints: 10, class: { enrollments: [{ studentId: "hs1" }, { studentId: "hs2" }] } },
      "assignmentSubmission.findUnique": (a: { where: { assignmentId_studentId: { studentId: string } } }) => (a.where.assignmentId_studentId.studentId === "hs1" ? BAI : null),
      "user.findUnique": { employeeId: "nv1" },
    });
    const goi = (rev2: string | null, rev1: string | null = REV) => web(gradeBatchAction({ assignmentId: "a1", scores: [{ studentId: "hs2", score: 5, revision: rev2 }, { studentId: "hs1", score: 7, revision: rev1 }] }));
    expect([(await goi(null, "r1-cu")).ok, phepGhi()]).toEqual([false, []]);
    expect([(await goi("r1-la", REV)).ok, phepGhi()]).toEqual([false, []]);
    M.nhatKy.length = 0;
    expect((await goi(null)).ok).toBe(true);
    const khoa = [viTri(/sql:SELECT pg_advisory_xact_lock.*:: lms-nop:a1:hs1/), viTri(/sql:SELECT pg_advisory_xact_lock.*:: lms-nop:a1:hs2/), viTri(/^assignmentSubmission\.upsert$/)];
    expect(khoa.every((v, i) => v >= 0 && (i === 0 || v > khoa[i - 1]!)), String(khoa)).toBe(true);
  });
  it("[TWW-24] «ghi nhận hộ» trên bài đã nộp ⇒ từ chối dưới khoá, không ghi", async () => {
    deCham();
    const r = await web(recordSubmission({ submissionId: "bn1", textAnswer: "nhập hộ" }));
    expect([r.ok, viTri(KHOA_CHAM) >= 0, phepGhi()]).toEqual([false, true, []]);
  });
  it("[TWW-25] xoá bài tập chỉ được gỡ dòng CHƯA nộp", async () => {
    doi({ "assignment.findUnique": { class: { centerId: "cs1" } }, "assignmentSubmission.count": 0 });
    await deleteAssignment("a1");
    expect(argCua("assignmentSubmission.deleteMany")).toEqual([{ where: { assignmentId: "a1", status: "NOT_SUBMITTED" } }]);
  });
  it("[TWW-26] chấm tay một câu của lượt ĐANG LÀM ⇒ từ chối, không ghi", async () => {
    doi({ "examAnswer.findUnique": { examQuestion: { points: 4 }, attemptId: "l1", attempt: { status: "IN_PROGRESS", exam: { class: { teacherId: "ad1", assistantId: null, centerId: "cs1" } } } } });
    expect([(await web(manualGradeAnswer({ examAnswerId: "ans1", isCorrect: true, score: 3 }))).ok, phepGhi()]).toEqual([false, []]);
  });
});

// ───────── API DI ĐỘNG: phần đổi vì web ─────────
describe("[TWW] API di động đọc đúng thứ web đã ghi", () => {
  const anhChup = (type: string, meta?: unknown) => ({ v: 1, tieuDe: "đề", thoiLuongPhut: 60, tongDiem: 1, diemDat: 1, xaoCau: false, xaoLuaChon: false, hienKetQua: true, soLuotToiDa: 1, cau: [{ id: "eq1", type, text: "Robot có ___ bánh", meta, correctAnswer: null, points: 1, choices: [1, 2].map((n) => ({ id: `c${n}`, order: n, text: `${n}`, isCorrect: n === 1 })) }] });
  const luotApp = (cau: unknown, snap: unknown) => doi({ "examAttempt.count": 1, "examQuestion.findMany": [], "examAttempt.findFirst": { ...LUOT, deadlineAt: new Date("2099-01-01"), contentSnapshot: snap, contentHash: "h", seed: "s", answers: [cau] } });
  const nopApp = () => nopLuot(HS, "l1", "ph1", { phienBanDe: "h", khoaGuiLai: "khoa-tww-nop" }, now);

  it.each([
    ["web gõ chữ vào câu điền khuyết", { id: "x", examQuestionId: "eq1", answerData: null, selectedChoiceIds: [], textAnswer: "bốn" }, anhChup("FILL_BLANK", { answers: ["bốn"] })],
    ["web tích hai ô ở câu chọn-một", { id: "x", examQuestionId: "eq1", answerData: null, selectedChoiceIds: ["c1", "c2"], textAnswer: null }, anhChup("MULTIPLE_CHOICE")],
  ])("[TWW-27] %s ⇒ NỘP ĐƯỢC, câu đó CHỜ GIÁO VIÊN (không 0 điểm, không coi bỏ trống, không lấy một ô) — MOBILE-25 thay 409 của r9", async (_t, cau, snap) => {
    luotApp(cau, snap);
    expect((await nopApp()).trangThai).toBe("CHO_CHAM");
    expect((argCua("examAnswer.update")[0] as unknown as { data: unknown }).data).toEqual({ isCorrect: null, score: null });
    const luot = (argCua("examAttempt.update")[0] as unknown as { data: Record<string, unknown> }).data;
    expect([luot.status, "totalScore" in luot, "passed" in luot]).toEqual(["SUBMITTED", false, false]);
  });

  it("[TWW-28] vé không dùng được + base CŨ ⇒ REVISION_CONFLICT; base đúng ⇒ vẫn là lỗi tệp", async () => {
    doi({ "assignment.findUnique": { id: "a1", classId: "l1", status: "PUBLISHED", dueAt: null, lateUntil: null, allowText: true, allowFile: true, requireVideo: false }, "enrollment.findFirst": { id: "gd" }, "assignmentSubmission.findUnique": BAI, "assignmentSubmissionVersion.findUnique": null, "mobileUpload.findMany": [] });
    process.env.PORTAL_BAI_TAP_BAI_THI_ENABLED = "true";
    const goi = (baseRevision: string) => loi(nopBaiTap(HS, "a1", "ph1", { khoaGuiLai: "khoa-tww-ve", vanBan: "x", tepIds: ["ve-go"], baseRevision }, now));
    expect([await goi("r1-cu"), await goi(REV), phepGhi()]).toEqual(["409 REVISION_CONFLICT", "422 TEP_KHONG_HOP_LE", []]);
  });

  it("[TWW-29] bài không nhận chữ mà yêu cầu có chữ KÈM tệp ⇒ từ chối, không bỏ chữ rồi báo đã nộp", async () => {
    doi({ "assignment.findUnique": { id: "a1", classId: "l1", status: "PUBLISHED", dueAt: null, lateUntil: null, allowText: false, allowFile: true, requireVideo: false }, "enrollment.findFirst": { id: "gd" }, "assignmentSubmission.findUnique": null, "mobileUpload.findMany": [{ id: "ve1", status: "UPLOADED", fileName: "a.jpg", declaredMime: "image/jpeg", declaredSize: 1, actualSize: 1, storageKey: "k" }] });
    process.env.PORTAL_BAI_TAP_BAI_THI_ENABLED = "true";
    expect([await loi(nopBaiTap(HS, "a1", "ph1", { khoaGuiLai: "khoa-tww-chu", vanBan: "ghi chú", tepIds: ["ve1"] }, now)), phepGhi()]).toEqual(["400 VALIDATION", []]);
  });
});

describe("[TWW] luật thuần web ↔ app", () => {
  it("[TWW-U1] dạng web sửa được / chỉ sửa trên ứng dụng", () => {
    expect([null, { dang: "chon_mot" }, { dang: "chon_nhieu" }, { dang: "dung_sai" }, { dang: "ngan" }, { dang: "tu_luan" }].map(chiSuaTrenUngDung)).toEqual(Array(6).fill(false));
    expect(["dien_khuyet", "ghep_cap", "sap_xep", "nop_san_pham", "phan_loai", "chon_tren_hinh", "nhap_so", "sap_khoi_lenh", "la"].map((dang) => chiSuaTrenUngDung({ dang }))).toEqual(Array(9).fill(true));
  });
  it("[TWW-U2] so câu web: lựa chọn như tập hợp; chữ rỗng = chưa có; chưa có dòng + gửi rỗng = giống", () => {
    expect(cungCauWeb({ answerData: null, selectedChoiceIds: ["b", "a"], textAnswer: null }, { selectedChoiceIds: ["a", "b"], textAnswer: null })).toBe(true);
    expect(cungCauWeb(null, { selectedChoiceIds: [], textAnswer: null })).toBe(true);
    expect(cungCauWeb(CAU, { selectedChoiceIds: [], textAnswer: "khác" })).toBe(false);
  });
  it("[TWW-U3] bản đã thấy khác bản lưu: khác giá trị, thừa, thiếu", () => {
    expect(cauKhacBanDaThay({ a: "1", b: "2", c: "3" }, { a: "1", b: "x", d: "4" })).toEqual(["b", "c", "d"]);
    expect(revisionLuot([]).startsWith("t1-")).toBe(true);
  });
  it("[TWW-U4] app gửi lại đúng số thứ tự sau khi WEB ghi (không còn answerData) ⇒ REVISION_CONFLICT", () => {
    const dongWeb = { answerData: null, selectedChoiceIds: [], textAnswer: "web", answerSeq: 5 };
    expect(quyetDinhLuuCau({ cu: dongWeb, traLoi: { dang: "tu_luan", vanBan: "app" }, thuTuGhi: 5, baseRevision: undefined })).toEqual({ loai: "TU_CHOI", ma: "REVISION_CONFLICT" });
    expect(quyetDinhLuuCau({ cu: { ...dongWeb, answerData: { dang: "tu_luan", vanBan: "một" } }, traLoi: { dang: "tu_luan", vanBan: "hai" }, thuTuGhi: 5, baseRevision: undefined })).toEqual({ loai: "TU_CHOI", ma: "IDEMPOTENCY_CONFLICT" });
  });
});

// ───────── NỐI DÂY TỚI MÀN HÌNH ─────────
describe("[TWW] màn hình nhận đúng revision của bản đang hiện", () => {
  it("[TWW-30] bộ nạp trang bài tập trả `revision` = đúng dấu mà action tính trên bản đang lưu (lệch là mọi lần nộp lại đều thành xung đột)", async () => {
    const traLoi = [{ questionId: "q1", answer: { k: "text", t: "một" }, autoRatio: null }];
    doi({
      "enrollment.findMany": [{ class: { id: "c1", name: "Lớp", classCode: "L1", course: { name: "K" }, teacher: null } }],
      "assignment.findFirst": { id: "a1", title: "BT", description: "", instructions: null, dueAt: null, totalPoints: 10, allowText: true, allowFile: true, requireVideo: false, documents: [], attachments: [], submissions: [{ id: "bn1", status: "SUBMITTED", textAnswer: "bản đang lưu", fileUrl: null, fileName: null, score: null, feedback: null, rubricScores: [], files: [TEP_APP] }] },
      "question.findMany": [],
      "assignmentAnswer.findMany": traLoi,
    });
    const { getAssignmentDetail } = await import("@/lib/portal/learning");
    const a = await getAssignmentDetail("hs1", "a1");
    expect(a?.submission?.revision).toBe(revisionBaiNop({ ...BAI, answers: traLoi }));
    // `uploadId`/`storageKey` tham gia dấu: bộ nạp phải XIN chúng.
    expect(JSON.stringify(argCua("assignment.findFirst")[0])).toContain('"uploadId":true,"storageKey":true');
  });

  const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8").split("\r\n").join("\n");
  const dem = (s: string, chuoi: string) => s.split(chuoi).length - 1;

  it("[TWW-31] hai trang làm bài thi đọc `answerData` và truyền revision + cờ khoá của TỪNG câu", () => {
    for (const p of ["app/(portal)/portal/bai-thi/[examId]/page.tsx", "app/(portal)/portal/hoc-sinh/(hoc-sinh)/bai-thi/[examId]/page.tsx"]) {
      const s = doc(p);
      expect(s, p).toContain("select: { examQuestionId: true, selectedChoiceIds: true, textAnswer: true, answerData: true },");
      expect(s, p).toContain("revision: revisionCau(a),");
      expect(s, p).toContain("chiSuaTrenUngDung: chiSuaTrenUngDung(a?.answerData),");
    }
  });
  it("[TWW-32] hai trang bài tập truyền revision, giữ id dòng tệp, KHÔNG ký lại đường tải tệp kho riêng", () => {
    for (const p of ["app/(portal)/portal/bai-tap/[assignmentId]/page.tsx", "app/(portal)/portal/hoc-sinh/(hoc-sinh)/bai-tap/[assignmentId]/page.tsx"]) {
      const s = doc(p);
      expect(s, p).toContain("initialRevision={sub?.revision ?? null}");
      expect(s, p).toContain("fileId: f.id as string | undefined");
      expect(s, p).toContain("rieng: !!f.storageKey");
      expect(s, p).toContain("url: rieng ? f.url : await resolveMediaUrl(f.url)");
    }
  });
  it("[TWW-33] ba màn chấm gửi kèm revision của đúng bản đang hiện (cả chấm nhanh lẫn rubric)", () => {
    for (const p of ["app/(teacher)/teacher/cham-bai/page.tsx", "app/(teacher)/teacher/lop/_components/hub-assignments-tab.tsx"]) {
      expect(doc(p), p).toContain("revision={revisionBaiNop(sub)}");
      expect(doc(p), p).toContain("...CHON_BAI_NOP,");
    }
    expect(doc("app/(admin)/admin/assignments/[id]/edit/page.tsx")).toContain("revision: revisionBaiNop(s),");
    expect(doc("app/(teacher)/teacher/cham-bai/page.tsx")).toContain("revision: revisionBaiNop(subByStudent.get(e.student.id) ?? null),");
    expect(doc("app/(teacher)/teacher/cham-bai/_components/batch-grade.tsx")).toContain("payload.push({ studentId: r.studentId, score: n, revision: r.revision });");
    expect(dem(doc("app/(teacher)/teacher/cham-bai/_components/grade-form.tsx"), "baseRevision: revision,")).toBe(2);
    const row = doc("app/(admin)/admin/assignments/_components/submission-row.tsx");
    expect([dem(row, "baseRevision: revision,"), dem(row, "revision={row.revision}")]).toEqual([2, 2]);
  });
});
