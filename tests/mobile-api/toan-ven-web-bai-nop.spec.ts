import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const P = vi.hoisted(() => ({ nguoi: null as null | { id: string; role: string; roles: string[] }, phuHuynh: "", hocSinh: "twb-s1" }));

vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => (P.nguoi ? { user: P.nguoi } : null)), signIn: vi.fn(), signOut: vi.fn(), handlers: {} }));
vi.mock("@/lib/portal/session", () => ({ requireActiveStudent: vi.fn(async () => ({ studentId: P.hocSinh, ctx: { parentUserId: P.phuHuynh, children: [{ id: P.hocSinh }] } })) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (f: unknown) => f }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/rate-limit", async (goc) => {
  const that = await goc<typeof import("@/lib/rate-limit")>();
  return { ...that, rateLimit: () => Promise.resolve({ success: true, remaining: 999, resetAt: Date.now() + 1000 } as Awaited<ReturnType<typeof that.rateLimit>>) };
});

import { gradeSubmission, gradeSubmissionRubric, recordSubmission } from "@/app/(admin)/admin/assignments/_actions";
import { manualGradeAnswer } from "@/app/(admin)/admin/exams/_actions";
import { gradeBatchAction } from "@/app/(teacher)/teacher/cham-bai/_actions";
import { submitAssignment } from "@/app/(portal)/portal/bai-tap/actions";
import { saveAnswer, startAttempt, submitAttempt } from "@/app/(portal)/portal/bai-thi/actions";
import { db } from "@/lib/db";
import { RUBRIC_CRITERIA } from "@/lib/rubric/criteria";
import { laDbCucBo, laTenDbLaDbTest, tenDbCuaUrl } from "@/lib/security/url-db-cuc-bo";
import { batDauLuot, ketQuaLuot, layLuot, luuTraLoi, nopLuot } from "@/lib/mobile-api/dich-vu/bai-thi-luot";
import { nopBaiTap, trangThaiBaiNop, type NopBaiTapInput } from "@/lib/mobile-api/dich-vu/hoc-tap-nop";
import type { MaHocVienDaKiem } from "@/lib/mobile-api/so-huu";
import { revisionBaiNop, revisionCau } from "@/lib/mobile-api/toan-ven-bai-nop";

/**
 * [TWB] MOBILE-17 (P0, chỉ thị Owner mục C, 29/11/2026) — WEB ↔ APP dùng CHUNG dữ liệu bài nộp, trên POSTGRES THẬT.
 * Phía web gọi THẲNG Server Action thật (chỉ giả phiên đăng nhập + next/cache); phía app gọi thẳng dịch vụ của API di động.
 *   BT = nộp bài tập web · CB = chấm bài / ghi nhận hộ (bài tập, câu thi) · TH = lượt thi: tự lưu, nộp, tiếp tục, tệp sản phẩm.
 * Ca đua TẤT ĐỊNH: kết nối NGOÀI giữ khoá, đợi lời gọi xếp hàng (`pg_stat_activity`) rồi mới đổi dữ liệu + commit.
 */
const URL_DB = process.env.DATABASE_URL ?? "";
const TEN_DB = tenDbCuaUrl(URL_DB);
const RUN = laDbCucBo(URL_DB) && TEN_DB !== null && (TEN_DB === "satarobo_vitest" || laTenDbLaDbTest(TEN_DB));

const NS = "twb-";
const A = (k: string) => `${NS}${k}`;
const S1 = A("s1") as MaHocVienDaKiem;
const L1 = A("l1");
const R2 = "https://cdn.twb.test";
const gio = (ph: number) => new Date(Date.now() + ph * 60_000);
const EQ = (e: string, k: string) => A(`eq-${e}-${k}`);

type Web = { ok: boolean; ma?: string; error?: string; revision?: string | null; status?: string; banDangLuu?: any; graded?: boolean }; // eslint-disable-line @typescript-eslint/no-explicit-any
const goiWeb = async (p: Promise<unknown>) => (await p) as Web;
const nopWeb = (d: Record<string, unknown>) => goiWeb(submitAssignment(d));
const luuWeb = (d: Record<string, unknown>) => goiWeb(saveAnswer(d as never));
const nopThiWeb = (id: string, daThay: Record<string, string> | undefined) => goiWeb((submitAttempt as unknown as (a: string, b?: unknown) => Promise<unknown>)(id, daThay));
const maLoiApp = (p: Promise<unknown>) => p.then(() => "KHONG_NEM", (e: { code?: string; status?: number }) => `${e.status} ${e.code}`);
const tepWeb = (ten: string) => ({ fileUrl: `${R2}/uploads/submissions/2026-11/${ten}`, fileName: ten, fileSize: 100, mimeType: "image/jpeg" });

async function duaSauKhoa<T>(giuKhoa: (tx: PrismaClient) => Promise<unknown>, soCho: number, viec: () => Promise<T>[], truocKhiTha?: (tx: PrismaClient) => Promise<unknown>): Promise<T[]> {
  const ngoai = new PrismaClient();
  let tha!: () => void;
  const choTha = new Promise<void>((r) => (tha = r));
  let daKhoa!: () => void;
  const choKhoa = new Promise<void>((r) => (daKhoa = r));
  const giu = ngoai.$transaction(
    async (tx) => {
      await giuKhoa(tx as PrismaClient);
      daKhoa();
      await choTha;
      await truocKhiTha?.(tx as PrismaClient);
    },
    { timeout: 30_000, maxWait: 10_000 },
  );
  const quan = new PrismaClient();
  try {
    await Promise.race([choKhoa, giu]);
    const ds = viec();
    let du = false;
    for (let i = 0; i < 400 && !du; i++) {
      const [r] = await quan.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      du = (r?.n ?? 0) >= soCho;
      if (!du) await new Promise((res) => setTimeout(res, 25));
    }
    tha();
    await giu;
    const kq = await Promise.all(ds);
    expect(du, `không thấy đủ ${soCho} lời gọi xếp hàng sau khoá — ca đua không chứng minh được gì`).toBe(true);
    return kq;
  } finally {
    tha();
    await giu.catch(() => undefined);
    await ngoai.$disconnect();
    await quan.$disconnect();
  }
}

async function don() {
  const uids = (await db.user.findMany({ where: { email: { startsWith: NS } }, select: { id: true } })).map((u) => u.id);
  await db.examAnswer.deleteMany({ where: { attempt: { studentId: { startsWith: NS } } } });
  await db.examAttempt.deleteMany({ where: { studentId: { startsWith: NS } } });
  await db.mobileUpload.deleteMany({ where: { studentId: { startsWith: NS } } });
  await db.examQuestion.deleteMany({ where: { id: { startsWith: NS } } });
  await db.exam.deleteMany({ where: { id: { startsWith: NS } } });
  await db.choice.deleteMany({ where: { id: { startsWith: NS } } });
  await db.question.deleteMany({ where: { id: { startsWith: NS } } });
  await db.submissionRubricScore.deleteMany({ where: { submission: { studentId: { startsWith: NS } } } });
  await db.assignmentAnswer.deleteMany({ where: { submission: { studentId: { startsWith: NS } } } });
  await db.assignmentSubmissionVersion.deleteMany({ where: { submission: { studentId: { startsWith: NS } } } });
  await db.assignmentSubmissionFile.deleteMany({ where: { submission: { studentId: { startsWith: NS } } } });
  await db.assignmentSubmission.deleteMany({ where: { studentId: { startsWith: NS } } });
  await db.assignment.deleteMany({ where: { id: { startsWith: NS } } });
  await db.enrollment.deleteMany({ where: { id: { startsWith: NS } } });
  await db.student.deleteMany({ where: { id: { startsWith: NS } } });
  await db.class.deleteMany({ where: { id: { startsWith: NS } } });
  await db.course.deleteMany({ where: { id: { startsWith: NS } } });
  await db.center.deleteMany({ where: { id: { startsWith: NS } } });
  await db.userOrgRole.deleteMany({ where: { userId: { in: uids } } });
  await db.user.deleteMany({ where: { id: { in: uids } } });
  await db.orgUnit.deleteMany({ where: { id: { startsWith: NS } } });
}

describe.skipIf(!RUN)("[TWB] web ↔ app dùng chung dữ liệu bài nộp — Postgres thật", () => {
  let so = 0;
  let adminId = "";
  const envCu = { bt: process.env.PORTAL_BAI_TAP_BAI_THI_ENABLED, r2: process.env.R2_PUBLIC_URL, mob: process.env.MOBILE_API_ENABLED };

  const baiMoi = async (extra: Record<string, unknown> = {}) => {
    const id = A(`bt${++so}`);
    await db.assignment.create({ data: { id, title: id, description: "x", classId: L1, totalPoints: 10, status: "PUBLISHED", allowText: true, allowFile: true, dueAt: gio(60 * 24), ...extra } as never });
    return id;
  };
  const khoaBn = (aid: string) => ({ assignmentId_studentId: { assignmentId: aid, studentId: S1 } });
  const dbBai = (aid: string) => db.assignmentSubmission.findUnique({ where: khoaBn(aid), include: { files: { orderBy: { createdAt: "asc" } }, answers: true } });
  const revBai = async (aid: string) => revisionBaiNop(await dbBai(aid));
  const veDaTai = async (aid: string, ten: string) => {
    const id = A(`ve-${++so}`);
    await db.mobileUpload.create({ data: { id, parentUserId: P.phuHuynh, studentId: S1, purpose: "ASSIGNMENT_SUBMISSION", assignmentId: aid, storageKey: `mobile/bai_nop/${S1}/${id}.jpg`, fileName: ten, declaredMime: "image/jpeg", declaredSize: 100, actualSize: 100, status: "UPLOADED", expiresAt: gio(60) } });
    return id;
  };
  const appNopBt = (aid: string, o: Partial<NopBaiTapInput> & { khoaGuiLai: string }) => nopBaiTap(S1, aid, P.phuHuynh, o);

  /** Đề MỚI cho từng ca: chọn một · chọn nhiều · trả lời ngắn · tự luận · điền khuyết · (tuỳ chọn) video nộp sản phẩm. */
  const deMoi = async (coVideo = false) => {
    const e = `e${++so}`;
    const cau = [["mot", "q-mot", 1], ["nhieu", "q-nhieu", 2], ["ngan", "q-ngan", 1], ["luan", "q-luan", 4], ["khuyet", "q-khuyet", 2], ...(coVideo ? [["video", "q-video", 1] as const] : [])] as const;
    await db.exam.create({ data: { id: A(e), title: e, classId: L1, durationMinutes: 60, totalPoints: cau.reduce((s, c) => s + (c[2] as number), 0), passingScore: 3, status: "PUBLISHED", maxAttempts: 5, showResultAfterSubmit: true, examQuestions: { create: cau.map(([k, q, d], i) => ({ id: EQ(e, k as string), questionId: A(q as string), order: i + 1, points: d as number })) } } as never });
    return e;
  };
  const appBatDau = async (e: string) => batDauLuot(S1, A(e), P.phuHuynh, { khoaGuiLai: `khoa-bd-${e}-0001` });
  let seq = 0;
  const appLuu = (l: { luotId: string; phienBanDe: string }, cauHoiId: string, traLoi: unknown, baseRevision?: string | null, thuTuGhi = ++seq) =>
    luuTraLoi(S1, l.luotId, P.phuHuynh, { phienBanDe: l.phienBanDe, cauHoiId, traLoi: traLoi as never, thuTuGhi, ...(baseRevision === undefined ? {} : { baseRevision }) });
  const hang = (attemptId: string, eq: string) => db.examAnswer.findUnique({ where: { attemptId_examQuestionId: { attemptId, examQuestionId: eq } } });
  const dbLuot = (id: string) => db.examAttempt.findUniqueOrThrow({ where: { id }, include: { answers: true } });
  const revTatCa = async (id: string) => Object.fromEntries((await db.examAnswer.findMany({ where: { attemptId: id } })).flatMap((h) => { const r = revisionCau(h); return r ? [[h.examQuestionId, r]] : []; }));

  beforeAll(async () => {
    process.env.MOBILE_API_ENABLED = "true";
    process.env.PORTAL_BAI_TAP_BAI_THI_ENABLED = "true";
    process.env.R2_PUBLIC_URL = R2;
    if ((process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET ?? "").length < 32) process.env.NEXTAUTH_SECRET = "ci-build-only-secret-do-not-use-in-prod-32chars";
    await don();
    P.phuHuynh = (await db.user.create({ data: { email: `${NS}ph@seed.invalid`, name: `${NS}ph`, role: "PARENT", roles: ["PARENT"] } as never, select: { id: true } })).id;
    adminId = (await db.user.create({ data: { email: `${NS}ad@seed.invalid`, name: `${NS}ad`, role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"] } as never, select: { id: true } })).id;
    // Quản trị tối cao THẬT theo RBAC (vai gắn ở đơn vị HO): thiếu nó thì mọi ca chấm bài «bị từ chối» vì quyền chứ không vì cổng đang đo.
    const ho = (await db.orgUnit.findFirst({ where: { type: "HO" }, select: { id: true } })) ?? (await db.orgUnit.create({ data: { id: A("ho"), type: "HO", code: "TWB-HO", name: "HO TWB" }, select: { id: true } }));
    const vai = await db.roleDef.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" }, select: { id: true } });
    await db.userOrgRole.create({ data: { userId: adminId, orgUnitId: ho.id, roleId: vai.id, grantedById: adminId } });
    await db.center.create({ data: { id: A("cs"), name: "Cơ sở TWB", slug: A("cs"), address: "Địa chỉ" } });
    await db.course.create({ data: { id: A("kh"), name: "Khoá TWB", slug: A("kh"), totalSessions: 12 } });
    await db.class.create({ data: { id: L1, name: L1, classCode: L1, courseId: A("kh"), centerId: A("cs"), status: "ACTIVE", isActive: true, startTime: "18:00" } as never });
    await db.student.create({ data: { id: S1, name: `${NS}An`, parentUserId: P.phuHuynh, centerId: A("cs") } as never });
    await db.enrollment.create({ data: { id: A("dk1"), studentId: S1, classId: L1, courseId: A("kh"), status: "ACTIVE", centerId: A("cs") } as never });
    const lc = (p: string, dung: number[]) => ({ create: [1, 2, 3].map((n) => ({ id: A(`${p}-${n}`), order: n, text: `LC ${n}`, isCorrect: dung.includes(n) })) });
    await db.question.create({ data: { id: A("q-mot"), type: "MULTIPLE_CHOICE", text: "Chọn một", choices: lc("m", [1]) } as never });
    await db.question.create({ data: { id: A("q-nhieu"), type: "MULTIPLE_CHOICE", text: "Chọn nhiều", meta: { ui: "multiple" }, choices: lc("n", [1, 2]) } as never });
    await db.question.create({ data: { id: A("q-ngan"), type: "SHORT_ANSWER", text: "Ngắn", correctAnswer: "robot" } as never });
    await db.question.create({ data: { id: A("q-luan"), type: "ESSAY", text: "Tự luận" } as never });
    await db.question.create({ data: { id: A("q-khuyet"), type: "FILL_BLANK", text: "Robot có ___ bánh", meta: { answers: ["bốn"] } } as never });
    await db.question.create({ data: { id: A("q-video"), type: "VIDEO", text: "Quay video" } as never });
  }, 120_000);
  afterAll(async () => {
    for (const [k, v] of [["PORTAL_BAI_TAP_BAI_THI_ENABLED", envCu.bt], ["R2_PUBLIC_URL", envCu.r2], ["MOBILE_API_ENABLED", envCu.mob]] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await don();
  });
  beforeEach(() => {
    P.nguoi = null;
  });
  const laAdmin = () => (P.nguoi = { id: adminId, role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"] });

  // ═════════ BÀI TẬP: nộp web ═════════
  it("[TWB-BT-01] web mở khi chưa nộp (base null), app nộp trước ⇒ web bị từ chối REVISION_CONFLICT + trả bản đang lưu; DB giữ bản app", async () => {
    const b = await baiMoi();
    const r1 = await appNopBt(b, { khoaGuiLai: "khoa-twb-bt-01", vanBan: "bản của APP" });
    const w = await nopWeb({ assignmentId: b, textAnswer: "bản của WEB", baseRevision: null });
    expect([w.ok, w.ma]).toEqual([false, "REVISION_CONFLICT"]);
    expect(w.banDangLuu).toMatchObject({ revision: r1.revision, chu: "bản của APP" });
    expect((await dbBai(b))?.textAnswer).toBe("bản của APP");
  });

  it("[TWB-BT-02] app nộp lại kèm TỆP sau khi web đã mở ⇒ web (base cũ) không đè; chữ + dòng tệp app (storageKey, vé) còn nguyên", async () => {
    const b = await baiMoi();
    const w1 = await nopWeb({ assignmentId: b, textAnswer: "web v1", baseRevision: null });
    expect(w1.ok, w1.error).toBe(true);
    const ve = await veDaTai(b, "app.jpg");
    const v1 = await revBai(b);
    await appNopBt(b, { khoaGuiLai: "khoa-twb-bt-02", vanBan: "app v2", tepIds: [ve], baseRevision: v1! });
    const w2 = await nopWeb({ assignmentId: b, textAnswer: "web v2", files: [], baseRevision: v1 });
    expect([w2.ok, w2.ma]).toEqual([false, "REVISION_CONFLICT"]);
    const d = await dbBai(b);
    expect(d?.textAnswer).toBe("app v2");
    expect(d?.files.map((f) => [f.uploadId, !!f.storageKey])).toEqual([[ve, true]]);
  });

  it("[TWB-BT-03] web đã thấy bản app + base đúng: giữ tệp app (giuTepId) và thêm tệp web ⇒ dòng tệp app giữ id/storageKey/vé; app đọc trạng thái thấy đủ", async () => {
    const b = await baiMoi();
    const ve = await veDaTai(b, "app.jpg");
    const r1 = await appNopBt(b, { khoaGuiLai: "khoa-twb-bt-03", vanBan: "app v1", tepIds: [ve] });
    const cu = (await dbBai(b))!.files[0]!;
    const w = await nopWeb({ assignmentId: b, textAnswer: "web sửa chữ", giuTepIds: [cu.id], files: [tepWeb("them.jpg")], baseRevision: r1.revision });
    expect(w.ok, w.error).toBe(true);
    const d = (await dbBai(b))!;
    expect(d.files.find((f) => f.id === cu.id)).toMatchObject({ uploadId: ve, storageKey: cu.storageKey, fileUrl: cu.fileUrl });
    expect(d.files).toHaveLength(2);
    expect(w.revision).toBe(revisionBaiNop(d));
    const tt = await trangThaiBaiNop(S1, b);
    expect([tt.revision, tt.noiDung?.tep.map((t) => t.tepId).sort()]).toEqual([w.revision, [ve, null].sort()]);
  });

  it("[TWB-BT-04] web tham chiếu tệp KHÔNG còn trong bài (dù base đúng) ⇒ từ chối, KHÔNG âm thầm bỏ tệp rồi báo đã nộp", async () => {
    const b = await baiMoi();
    const w1 = await nopWeb({ assignmentId: b, textAnswer: "v1", files: [tepWeb("a.jpg")], baseRevision: null });
    const w = await nopWeb({ assignmentId: b, textAnswer: "v2", giuTepIds: [A("khong-con")], baseRevision: w1.revision });
    expect([w.ok, w.ma]).toEqual([false, "REVISION_CONFLICT"]);
    const d = (await dbBai(b))!;
    expect([d.textAnswer, d.files.map((f) => f.fileName)]).toEqual(["v1", ["a.jpg"]]);
  });

  it("[TWB-BT-05] tab web CŨ (không gửi baseRevision) sau khi đã có bài ⇒ BASE_REVISION_REQUIRED; lần đầu không base vẫn nộp được", async () => {
    const b = await baiMoi();
    expect((await nopWeb({ assignmentId: b, textAnswer: "đầu" })).ok).toBe(true);
    const w = await nopWeb({ assignmentId: b, textAnswer: "đè mù" });
    expect([w.ok, w.ma]).toEqual([false, "BASE_REVISION_REQUIRED"]);
    expect((await dbBai(b))?.textAnswer).toBe("đầu");
  });

  it("[TWB-BT-06] web gửi lại Y HỆT (mất phản hồi) bằng base cũ ⇒ thành công, không ghi lại (giờ nộp + dòng tệp giữ nguyên)", async () => {
    const b = await baiMoi();
    const than = { assignmentId: b, textAnswer: "bài", files: [tepWeb("a.jpg")], baseRevision: null };
    const w1 = await nopWeb(than);
    const d1 = (await dbBai(b))!;
    const w2 = await nopWeb(than);
    expect([w2.ok, w2.revision, w2.status]).toEqual([true, w1.revision, "SUBMITTED"]);
    const d2 = (await dbBai(b))!;
    expect([d2.submittedAt?.getTime(), d2.files.map((f) => f.id)]).toEqual([d1.submittedAt?.getTime(), d1.files.map((f) => f.id)]);
  });

  it("[TWB-BT-07] hai tab web nộp bản đầu ĐỒNG THỜI, nội dung khác ⇒ đúng một ok, một REVISION_CONFLICT; DB = bản thắng", async () => {
    const b = await baiMoi();
    const khoa = `lms-nop:${b}:${S1}`;
    const kq = await duaSauKhoa((tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${khoa}, 0))`, 2, () => [nopWeb({ assignmentId: b, textAnswer: "tab một", baseRevision: null }), nopWeb({ assignmentId: b, textAnswer: "tab hai", baseRevision: null })]);
    expect(kq.map((k) => k.ok).sort()).toEqual([false, true]);
    expect(kq.find((k) => !k.ok)?.ma).toBe("REVISION_CONFLICT");
    expect((await dbBai(b))?.textAnswer).toBe(kq[0]!.ok ? "tab một" : "tab hai");
  });

  it("[TWB-BT-08] giáo viên CHẤM xen giữa lúc web đang nộp ⇒ web bị từ chối DA_CHAM; bài vẫn GRADED, chữ không đổi", async () => {
    const b = await baiMoi();
    const w1 = await nopWeb({ assignmentId: b, textAnswer: "bản được chấm", baseRevision: null });
    const id = (await dbBai(b))!.id;
    const [w] = await duaSauKhoa(
      (tx) => tx.$queryRaw`SELECT "id" FROM "AssignmentSubmission" WHERE "id" = ${id} FOR UPDATE`,
      1,
      () => [nopWeb({ assignmentId: b, textAnswer: "nộp đè sau chấm", baseRevision: w1.revision })],
      (tx) => tx.assignmentSubmission.update({ where: { id }, data: { status: "GRADED", score: 9 } }),
    );
    expect([w!.ok, w!.ma]).toEqual([false, "DA_CHAM"]);
    expect(await dbBai(b)).toMatchObject({ status: "GRADED", textAnswer: "bản được chấm" });
  });

  it("[TWB-BT-09] bài vừa tắt nhận chữ / nhận tệp sau khi web mở trang ⇒ từ chối rõ, KHÔNG bỏ âm thầm phần học viên gửi", async () => {
    const b = await baiMoi({ allowText: false });
    const w = await nopWeb({ assignmentId: b, textAnswer: "chữ sẽ bị bỏ", files: [tepWeb("a.jpg")], baseRevision: null });
    expect(w.ok).toBe(false);
    const b2 = await baiMoi({ allowFile: false });
    const w2 = await nopWeb({ assignmentId: b2, textAnswer: "có chữ", files: [tepWeb("a.jpg")], baseRevision: null });
    expect(w2.ok).toBe(false);
    expect([await dbBai(b), await dbBai(b2)]).toEqual([null, null]);
  });

  it("[TWB-BT-10] app gửi base CŨ kèm vé đã bị web gỡ ⇒ 409 REVISION_CONFLICT (hướng xử lý: đọc lại bản đang lưu), không phải lỗi tệp mơ hồ", async () => {
    const b = await baiMoi();
    const ve = await veDaTai(b, "app.jpg");
    const r1 = await appNopBt(b, { khoaGuiLai: "khoa-twb-bt-10a", vanBan: "app v1", tepIds: [ve] });
    const w = await nopWeb({ assignmentId: b, textAnswer: "web bỏ tệp", files: [], baseRevision: r1.revision });
    expect(w.ok, w.error).toBe(true);
    expect(await maLoiApp(appNopBt(b, { khoaGuiLai: "khoa-twb-bt-10b", vanBan: "app v2", tepIds: [ve], baseRevision: r1.revision }))).toBe("409 REVISION_CONFLICT");
    expect((await dbBai(b))?.textAnswer).toBe("web bỏ tệp");
  });

  // ═════════ CHẤM BÀI ═════════
  it("[TWB-CB-01] GV mở bản v1, học viên nộp lại v2 ⇒ lưu điểm bị từ chối; bài v2 chưa bị khoá GRADED", async () => {
    const b = await baiMoi();
    const r1 = await appNopBt(b, { khoaGuiLai: "khoa-twb-cb-01a", vanBan: "v1" });
    const id = (await dbBai(b))!.id;
    await appNopBt(b, { khoaGuiLai: "khoa-twb-cb-01b", vanBan: "v2", baseRevision: r1.revision });
    laAdmin();
    const g = await goiWeb(gradeSubmission({ submissionId: id, score: 8, feedback: "ok", baseRevision: r1.revision } as never));
    expect(g.ok).toBe(false);
    expect(await dbBai(b)).toMatchObject({ status: "SUBMITTED", score: null, textAnswer: "v2" });
    const g2 = await goiWeb(gradeSubmission({ submissionId: id, score: 8, feedback: "ok", baseRevision: await revBai(b) } as never));
    expect(g2.ok, g2.error).toBe(true);
    expect(await dbBai(b)).toMatchObject({ status: "GRADED", score: 8 });
  });

  it("[TWB-CB-02] học viên nộp lại ĐÚNG LÚC GV bấm lưu rubric (đua) ⇒ rubric không được ghi lên bản GV chưa xem", async () => {
    const b = await baiMoi();
    const r1 = await appNopBt(b, { khoaGuiLai: "khoa-twb-cb-02", vanBan: "v1" });
    const id = (await dbBai(b))!.id;
    laAdmin();
    const [g] = await duaSauKhoa(
      (tx) => tx.$queryRaw`SELECT "id" FROM "AssignmentSubmission" WHERE "id" = ${id} FOR UPDATE`,
      1,
      () => [goiWeb(gradeSubmissionRubric({ submissionId: id, scores: RUBRIC_CRITERIA.map((c) => ({ criterion: c.key, level: "GOOD" })), feedback: "nhận xét đủ dài", sendEmail: false, baseRevision: r1.revision } as never))],
      (tx) => tx.assignmentSubmission.update({ where: { id }, data: { textAnswer: "v2 chưa ai xem" } }),
    );
    expect(g!.ok).toBe(false);
    expect(await dbBai(b)).toMatchObject({ status: "SUBMITTED", textAnswer: "v2 chưa ai xem" });
    expect(await db.submissionRubricScore.count({ where: { submissionId: id } })).toBe(0);
  });

  it("[TWB-CB-03] «Ghi nhận hộ» trên bài học viên ĐÃ nộp (trang admin cũ) ⇒ từ chối; nội dung + tệp không đổi", async () => {
    const b = await baiMoi();
    const ve = await veDaTai(b, "app.jpg");
    await appNopBt(b, { khoaGuiLai: "khoa-twb-cb-03", vanBan: "bài thật", tepIds: [ve] });
    laAdmin();
    const g = await goiWeb(recordSubmission({ submissionId: (await dbBai(b))!.id, textAnswer: "nhập từ Zalo" }));
    expect([g.ok, g.error]).toEqual([false, expect.stringContaining("đã nộp")]);
    expect((await dbBai(b))?.textAnswer).toBe("bài thật");
  });

  it("[TWB-CB-04] chấm tay MỘT câu khi lượt còn đang làm ⇒ từ chối (không chấm câu trả lời còn đổi được)", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    await appLuu(l, EQ(e, "luan"), { dang: "tu_luan", vanBan: "đang viết" });
    const h = (await hang(l.luotId, EQ(e, "luan")))!;
    laAdmin();
    const g = await goiWeb(manualGradeAnswer({ examAnswerId: h.id, isCorrect: true, score: 3 }));
    expect([g.ok, g.error]).toEqual([false, expect.stringContaining("chưa được nộp")]);
    expect((await hang(l.luotId, EQ(e, "luan")))?.score).toBeNull();
  });

  it("[TWB-CB-05] chấm CẢ LỚP khi học viên đã nộp sau lúc mở bảng ⇒ không ghi điểm; revision đúng ⇒ ghi", async () => {
    const b = await baiMoi();
    laAdmin();
    await db.class.update({ where: { id: L1 }, data: { teacherId: adminId } as never });
    await appNopBt(b, { khoaGuiLai: "khoa-twb-cb-05", vanBan: "nộp sau khi GV mở bảng" });
    const goi = (revision: string | null) => goiWeb(gradeBatchAction({ assignmentId: b, scores: [{ studentId: S1, score: 6, revision }] }));
    const g = await goi(null);
    expect([g.ok, g.error]).toEqual([false, expect.stringContaining("CHƯA lưu điểm")]);
    expect(await dbBai(b)).toMatchObject({ status: "SUBMITTED", score: null });
    const g2 = await goi(await revBai(b));
    expect(g2.ok, g2.error).toBe(true);
    expect(await dbBai(b)).toMatchObject({ status: "GRADED", score: 6, textAnswer: "nộp sau khi GV mở bảng" });
  });

  // ═════════ LƯỢT THI ═════════
  it("[TWB-TH-01] tab web chưa thấy câu app đã lưu (base null / không base) ⇒ saveAnswer bị từ chối + trả bản đang lưu; DB giữ bản app", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    const a = await appLuu(l, EQ(e, "luan"), { dang: "tu_luan", vanBan: "câu của APP" });
    const w = await luuWeb({ attemptId: l.luotId, examQuestionId: EQ(e, "luan"), textAnswer: "câu của WEB", baseRevision: null });
    expect([w.ok, w.ma]).toEqual([false, "REVISION_CONFLICT"]);
    expect(w.banDangLuu).toMatchObject({ revision: a.revision, textAnswer: "câu của APP" });
    const w2 = await luuWeb({ attemptId: l.luotId, examQuestionId: EQ(e, "luan"), textAnswer: "câu của WEB" });
    expect([w2.ok, w2.ma]).toEqual([false, "BASE_REVISION_REQUIRED"]);
    expect((await hang(l.luotId, EQ(e, "luan")))?.textAnswer).toBe("câu của APP");
  });

  it("[TWB-TH-02] 🔴 web sửa câu app đã lưu (base đúng) rồi nộp trên APP ⇒ app đọc và CHẤM đúng đáp án web, không phải bản app cũ", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    const a = await appLuu(l, EQ(e, "ngan"), { dang: "ngan", vanBan: "sai bét" });
    const w = await luuWeb({ attemptId: l.luotId, examQuestionId: EQ(e, "ngan"), textAnswer: "robot", baseRevision: a.revision });
    expect(w.ok, w.error).toBe(true);
    expect(w.revision).toBe(revisionCau(await hang(l.luotId, EQ(e, "ngan"))));
    expect((await layLuot(S1, l.luotId)).daLuu[EQ(e, "ngan")]).toEqual({ dang: "ngan", vanBan: "robot" });
    await nopLuot(S1, l.luotId, P.phuHuynh, { phienBanDe: l.phienBanDe, khoaGuiLai: "khoa-nop-th02" });
    expect(await hang(l.luotId, EQ(e, "ngan"))).toMatchObject({ isCorrect: true, score: 1 });
  });

  it("[TWB-TH-03] web gửi lại đúng đáp án đang lưu bằng base cũ ⇒ ok, KHÔNG ghi (câu app giữ nguyên bản cấu trúc)", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    const a = await appLuu(l, EQ(e, "nhieu"), { dang: "chon_nhieu", luaChonIds: [A("n-2"), A("n-1")] });
    const w = await luuWeb({ attemptId: l.luotId, examQuestionId: EQ(e, "nhieu"), selectedChoiceIds: [A("n-1"), A("n-2")], textAnswer: "", baseRevision: null });
    expect([w.ok, w.revision]).toEqual([true, a.revision]);
    expect((await hang(l.luotId, EQ(e, "nhieu")))?.answerData).not.toBeNull();
  });

  it("[TWB-TH-04] câu app trả lời bằng dạng web KHÔNG hiển thị được (điền khuyết) ⇒ web bị từ chối CHI_SUA_TREN_UNG_DUNG, bản app nguyên vẹn", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    const a = await appLuu(l, EQ(e, "khuyet"), { dang: "dien_khuyet", cho: ["bốn"] });
    const w = await luuWeb({ attemptId: l.luotId, examQuestionId: EQ(e, "khuyet"), textAnswer: "hai", baseRevision: a.revision });
    expect([w.ok, w.ma]).toEqual([false, "CHI_SUA_TREN_UNG_DUNG"]);
    expect(await hang(l.luotId, EQ(e, "khuyet"))).toMatchObject({ answerData: { dang: "dien_khuyet", cho: ["bốn"] }, textAnswer: null });
  });

  it("[TWB-TH-05] app NỘP xen giữa lúc web đang tự lưu ⇒ web bị từ chối LUOT_DA_NOP; không câu nào đổi sau khi đã nộp", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    const a = await appLuu(l, EQ(e, "luan"), { dang: "tu_luan", vanBan: "bản nộp" });
    const [w] = await duaSauKhoa(
      (tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`thi-luot:${l.luotId}`}, 0))`,
      1,
      () => [luuWeb({ attemptId: l.luotId, examQuestionId: EQ(e, "luan"), textAnswer: "sửa sau khi nộp", baseRevision: a.revision })],
      (tx) => tx.examAttempt.update({ where: { id: l.luotId }, data: { status: "SUBMITTED", submittedAt: new Date() } }),
    );
    expect([w!.ok, w!.ma]).toEqual([false, "LUOT_DA_NOP"]);
    expect((await hang(l.luotId, EQ(e, "luan")))?.textAnswer).toBe("bản nộp");
  });

  it("[TWB-TH-06] web bấm nộp khi bài đã đổi ở app ⇒ từ chối REVISION_CONFLICT, nêu câu khác; lượt vẫn ĐANG LÀM", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    const a = await appLuu(l, EQ(e, "luan"), { dang: "tu_luan", vanBan: "v1" });
    const thay = await revTatCa(l.luotId);
    await appLuu(l, EQ(e, "luan"), { dang: "tu_luan", vanBan: "v2 trên app" }, a.revision);
    const w = await nopThiWeb(l.luotId, thay);
    expect([w.ok, w.ma]).toEqual([false, "REVISION_CONFLICT"]);
    expect((w as unknown as { cauKhac: { examQuestionId: string; banDangLuu: unknown }[] }).cauKhac).toMatchObject([{ examQuestionId: EQ(e, "luan"), banDangLuu: { textAnswer: "v2 trên app" } }]);
    expect((await dbLuot(l.luotId)).status).toBe("IN_PROGRESS");
    const w2 = await nopThiWeb(l.luotId, await revTatCa(l.luotId));
    expect(w2.ok, w2.error).toBe(true);
    expect((await dbLuot(l.luotId)).status).toBe("SUBMITTED");
  });

  it("[TWB-TH-07] 🔴 app nộp (chấm máy điền khuyết) XEN GIỮA lúc web nộp ⇒ web không chấm đè điểm/trạng thái của lượt app vừa nộp", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    await appLuu(l, EQ(e, "khuyet"), { dang: "dien_khuyet", cho: ["bốn"] });
    const thay = await revTatCa(l.luotId);
    const [w] = await duaSauKhoa(
      (tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`thi-luot:${l.luotId}`}, 0))`,
      1,
      () => [nopThiWeb(l.luotId, thay)],
      async (tx) => {
        await tx.examAnswer.updateMany({ where: { attemptId: l.luotId }, data: { isCorrect: true, score: 2 } });
        await tx.examAttempt.update({ where: { id: l.luotId }, data: { status: "GRADED", totalScore: 2, submittedAt: new Date("2026-11-29T00:00:00Z") } });
      },
    );
    expect(w!.ok, w!.error).toBe(true); // cùng bài đã nộp ⇒ không phải thất bại giả
    const d = await dbLuot(l.luotId);
    expect([d.status, d.totalScore, d.submittedAt?.toISOString()]).toEqual(["GRADED", 2, "2026-11-29T00:00:00.000Z"]);
    expect(d.answers[0]).toMatchObject({ isCorrect: true, score: 2 });
  });

  it("[TWB-TH-08] web nộp lặp: cùng bài đã thấy ⇒ ok, không chấm lại; màn đang hiện bài KHÁC ⇒ LUOT_DA_NOP (không báo «đã nộp» giả)", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    await appLuu(l, EQ(e, "luan"), { dang: "tu_luan", vanBan: "bài" });
    const thay = await revTatCa(l.luotId);
    expect((await nopThiWeb(l.luotId, thay)).ok).toBe(true);
    const luc = (await dbLuot(l.luotId)).submittedAt?.getTime();
    expect((await nopThiWeb(l.luotId, thay)).ok).toBe(true);
    expect((await dbLuot(l.luotId)).submittedAt?.getTime()).toBe(luc);
    const w = await nopThiWeb(l.luotId, { [EQ(e, "luan")]: "a1-00000000000000000000000000000000" });
    expect([w.ok, w.ma]).toEqual([false, "LUOT_DA_NOP"]);
  });

  it("[TWB-TH-09] web nộp lượt app có TỆP sản phẩm ⇒ vé chuyển ATTACHED (cron dọn vé «tải lên mà không gắn» không được xoá tệp bài nộp)", async () => {
    const e = await deMoi(true);
    const l = await appBatDau(e);
    const ve = A(`ve-${++so}`);
    await db.mobileUpload.create({ data: { id: ve, parentUserId: P.phuHuynh, studentId: S1, purpose: "EXAM_ANSWER", attemptId: l.luotId, examQuestionId: EQ(e, "video"), storageKey: `mobile/cau_tra_loi/${S1}/${ve}.mp4`, fileName: "v.mp4", declaredMime: "video/mp4", declaredSize: 100, actualSize: 100, status: "UPLOADED", verifiedAt: new Date(), expiresAt: gio(60) } });
    await appLuu(l, EQ(e, "video"), { dang: "nop_san_pham", tepIds: [ve] });
    const w = await nopThiWeb(l.luotId, await revTatCa(l.luotId));
    expect(w.ok, w.error).toBe(true);
    expect((await db.mobileUpload.findUniqueOrThrow({ where: { id: ve } })).status).toBe("ATTACHED");
  });

  it("[TWB-TH-10] web gõ chữ vào câu app không đọc được (điền khuyết) rồi nộp trên APP ⇒ NỘP ĐƯỢC, câu đó chờ giáo viên, KHÔNG chấm 0 (MOBILE-25 thay 409 của r9)", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    const w = await luuWeb({ attemptId: l.luotId, examQuestionId: EQ(e, "khuyet"), textAnswer: "bốn", baseRevision: null });
    expect(w.ok, w.error).toBe(true);
    expect((await nopLuot(S1, l.luotId, P.phuHuynh, { phienBanDe: l.phienBanDe, khoaGuiLai: "khoa-nop-th10" })).trangThai).toBe("CHO_CHAM");
    expect((await dbLuot(l.luotId)).status).toBe("SUBMITTED");
    expect(await hang(l.luotId, EQ(e, "khuyet"))).toMatchObject({ isCorrect: null, score: null, textAnswer: "bốn" });
  });

  it("[TWB-TH-11] câu một đáp án: web KHÔNG lưu được hai lựa chọn nữa; dòng hai lựa chọn có sẵn (bản web cũ) nộp trên APP ⇒ chờ giáo viên, không lặng lẽ chấm một đáp án, không 0", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    const w = await luuWeb({ attemptId: l.luotId, examQuestionId: EQ(e, "mot"), selectedChoiceIds: [A("m-1"), A("m-2")], textAnswer: "", baseRevision: null });
    expect([w.ok, await hang(l.luotId, EQ(e, "mot"))]).toEqual([false, null]);
    await db.examAnswer.create({ data: { attemptId: l.luotId, examQuestionId: EQ(e, "mot"), selectedChoiceIds: [A("m-1"), A("m-2")] } });
    expect((await nopLuot(S1, l.luotId, P.phuHuynh, { phienBanDe: l.phienBanDe, khoaGuiLai: "khoa-nop-th11" })).trangThai).toBe("CHO_CHAM");
    expect(await hang(l.luotId, EQ(e, "mot"))).toMatchObject({ isCorrect: null, score: null, selectedChoiceIds: [A("m-1"), A("m-2")] });
  });

  it("[TWB-TH-12] app gửi lại ĐÚNG số thứ tự + đúng thứ đã gửi sau khi web sửa ⇒ 409 REVISION_CONFLICT (web sửa), không phải «dùng lại khoá»", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    const a = await appLuu(l, EQ(e, "luan"), { dang: "tu_luan", vanBan: "app" }, undefined, 500);
    expect((await luuWeb({ attemptId: l.luotId, examQuestionId: EQ(e, "luan"), textAnswer: "web sửa", baseRevision: a.revision })).ok).toBe(true);
    expect(await maLoiApp(appLuu(l, EQ(e, "luan"), { dang: "tu_luan", vanBan: "app" }, undefined, 500))).toBe("409 REVISION_CONFLICT");
    expect((await hang(l.luotId, EQ(e, "luan")))?.textAnswer).toBe("web sửa");
  });

  it("[TWB-TH-13] web bấm «Bắt đầu» ĐÚNG LÚC app bắt đầu ⇒ một lượt duy nhất, cả hai làm tiếp trên lượt đó", async () => {
    const e = await deMoi();
    const kq = await duaSauKhoa<unknown>((tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`thi-bat-dau:${A(e)}:${S1}`}, 0))`, 2, () => [startAttempt(A(e)), appBatDau(e)]);
    const ds = await db.examAttempt.findMany({ where: { examId: A(e), studentId: S1 } });
    expect(ds).toHaveLength(1);
    expect([(kq[0] as { attemptId: string }).attemptId, (kq[1] as { luotId: string }).luotId]).toEqual([ds[0]!.id, ds[0]!.id]);
  });

  it("[TWB-TH-14] lưu trên app rồi đọc kết quả: dấu bài đã nộp từ web khớp bài đang lưu", async () => {
    const e = await deMoi();
    const l = await appBatDau(e);
    await appLuu(l, EQ(e, "luan"), { dang: "tu_luan", vanBan: "bài" });
    expect((await nopThiWeb(l.luotId, await revTatCa(l.luotId))).ok).toBe(true);
    const kq = await ketQuaLuot(S1, l.luotId, false);
    expect([kq.trangThai, kq.baiDaNop?.revisionTungCau]).toEqual(["CHO_CHAM", await revTatCa(l.luotId)]);
  });
});
