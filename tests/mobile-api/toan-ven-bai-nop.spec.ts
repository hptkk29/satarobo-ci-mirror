import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null), signIn: vi.fn(), signOut: vi.fn(), handlers: {} }));
vi.mock("@/lib/settings/service", async (goc) => ({ ...(await goc<typeof import("@/lib/settings/service")>()), getSetting: vi.fn(async () => false) }));
vi.mock("@/lib/storage/signed-url", () => ({ keyFromPublicUrl: () => null, signedMediaUrl: async (k: string) => k }));
vi.mock("@/lib/rate-limit", async (goc) => {
  const that = await goc<typeof import("@/lib/rate-limit")>();
  return { ...that, rateLimit: () => Promise.resolve({ success: true, remaining: 999, resetAt: Date.now() + 1000 } as Awaited<ReturnType<typeof that.rateLimit>>) };
});

import { POST as dangNhapRoute } from "@/app/api/mobile/v1/auth/login/route";
import { POST as quyDinhDongY } from "@/app/api/mobile/v1/parent/policy/accept/route";
import * as routeBaiNop from "@/app/api/mobile/v1/students/[studentId]/learning/assignments/[assignmentId]/submissions/route";
import { POST as batDauRoute } from "@/app/api/mobile/v1/students/[studentId]/learning/exams/[examId]/attempts/route";
import { GET as khoiPhucRoute } from "@/app/api/mobile/v1/students/[studentId]/learning/attempts/[attemptId]/route";
import { POST as luuRoute } from "@/app/api/mobile/v1/students/[studentId]/learning/attempts/[attemptId]/answers/route";
import { POST as nopLuotRoute } from "@/app/api/mobile/v1/students/[studentId]/learning/attempts/[attemptId]/submit/route";
import { GET as ketQuaRoute } from "@/app/api/mobile/v1/students/[studentId]/learning/attempts/[attemptId]/result/route";
import { POST as veRoute } from "@/app/api/mobile/v1/students/[studentId]/learning/uploads/route";
import { db } from "@/lib/db";
import { datKhoTepRieng, type KhoTepRieng } from "@/lib/mobile-api/kho-tep-rieng";
import { revisionCau } from "@/lib/mobile-api/toan-ven-bai-nop";
import { laDbCucBo, laTenDbLaDbTest, tenDbCuaUrl } from "@/lib/security/url-db-cuc-bo";

/**
 * [TVN-DB] MOBILE-11 (P0, 29/11/2026) — TOÀN VẸN BÀI NỘP API di động (lớp offline) trên POSTGRES THẬT, gọi thẳng route handler.
 *   BT = nộp bài tập (khoá `khoaGuiLai`) · EX = lượt thi: lưu từng câu (khoá `thuTuGhi`) + nộp lượt · UP = vé tải lên (khoá `khoaGuiLai`).
 * Cùng khoá + cùng nội dung ⇒ kết quả cũ; cùng khoá + nội dung khác ⇒ 409 IDEMPOTENCY_CONFLICT; ghi đè nội dung đã lưu phải kèm `baseRevision` đúng.
 * Ca đua TẤT ĐỊNH: một kết nối NGOÀI giữ khoá/hàng, đợi lời gọi xếp hàng (`pg_stat_activity`) rồi mới thả.
 */
const URL_DB = process.env.DATABASE_URL ?? "";
const TEN_DB = tenDbCuaUrl(URL_DB);
const RUN = laDbCucBo(URL_DB) && TEN_DB !== null && (TEN_DB === "satarobo_vitest" || laTenDbLaDbTest(TEN_DB));

const NS = "tvn-";
const MK = "Mat-khau-test-2026";
const PHONE = { A: "0966300001", B: "0966300002" };
let dem = 0;
const ip = () => `10.93.0.${(++dem % 250) + 1}`;
const req = (url: string, body?: unknown, auth?: string) =>
  new Request(`http://localhost${url}`, { method: body === undefined ? "GET" : "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip(), ...(auth ? { authorization: auth } : {}) }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
type Tra = { ok: boolean; data?: any; error?: { code: string; message: string; chiTiet?: any } }; // eslint-disable-line @typescript-eslint/no-explicit-any
const json = async (r: Response) => (await r.json()) as Tra;
const ma = async (r: Response) => [r.status, (await json(r)).error?.code ?? null];
const ok = async (r: Response) => {
  expect(r.status, await r.clone().text()).toBe(200);
  return (await json(r)).data;
};
const bearer = (t: string) => `Bearer ${t}`;
const A = (k: string) => `${NS}${k}`;
const EQ = (k: string) => `${NS}eq-${k}`;
const gio = (ph: number) => new Date(Date.now() + ph * 60_000);
const S1 = A("s1");
const S3 = A("s3");
const L1 = A("l1");
const L2 = A("l2");

const khoGia: KhoTepRieng = {
  ten: "gia",
  async kyPut(key, ct) { return { url: `fake://put/${key}`, headers: { "Content-Type": ct } }; },
  async dau() { return null; },
  async docByteDau() { return null; },
  async kyGet() { return null; },
  async xoa() {},
};

/** Kết nối NGOÀI giữ khoá: `giuKhoa(tx)` chạy trước, `viec()` phát lời gọi (sẽ xếp hàng), đủ `soCho` người chờ khoá thì chạy `truocKhiTha(tx)` rồi commit. */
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
  const us = await db.user.findMany({ where: { email: { startsWith: NS } }, select: { id: true } });
  const uids = us.map((u) => u.id);
  await db.examAnswer.deleteMany({ where: { attempt: { studentId: { startsWith: NS } } } });
  await db.examAttempt.deleteMany({ where: { studentId: { startsWith: NS } } });
  await db.mobileUpload.deleteMany({ where: { studentId: { startsWith: NS } } });
  await db.examQuestion.deleteMany({ where: { id: { startsWith: NS } } });
  await db.exam.deleteMany({ where: { id: { startsWith: NS } } });
  await db.choice.deleteMany({ where: { id: { startsWith: NS } } });
  await db.question.deleteMany({ where: { id: { startsWith: NS } } });
  await db.assignmentSubmissionVersion.deleteMany({ where: { submission: { studentId: { startsWith: NS } } } });
  await db.assignmentSubmissionFile.deleteMany({ where: { submission: { studentId: { startsWith: NS } } } });
  await db.assignmentSubmission.deleteMany({ where: { studentId: { startsWith: NS } } });
  await db.assignment.deleteMany({ where: { id: { startsWith: NS } } });
  await db.enrollment.deleteMany({ where: { id: { startsWith: NS } } });
  await db.mobileSession.deleteMany({ where: { userId: { in: uids } } });
  await db.sitePolicyAcceptance.deleteMany({ where: { userId: { in: uids } } });
  await db.student.deleteMany({ where: { id: { startsWith: NS } } });
  await db.class.deleteMany({ where: { id: { startsWith: NS } } });
  await db.course.deleteMany({ where: { id: { startsWith: NS } } });
  await db.center.deleteMany({ where: { id: { startsWith: NS } } });
  await db.authAttemptCounter.deleteMany({});
  await db.user.deleteMany({ where: { id: { in: uids } } });
}

describe.skipIf(!RUN)("[TVN-DB] toàn vẹn bài nộp — Postgres thật", () => {
  let tA = "";
  let tB = "";
  let soBt = 0;
  const ids: Record<string, string> = {};

  const ctxBt = (aid: string, sv = S1) => ({ params: Promise.resolve({ studentId: sv, assignmentId: aid }) as never });
  const urlBt = (aid: string, sv = S1) => `/api/mobile/v1/students/${sv}/learning/assignments/${aid}/submissions`;
  const nopBt = (aid: string, than: unknown, tok = tA) => routeBaiNop.POST(req(urlBt(aid), than, bearer(tok)), ctxBt(aid));
  const trangThaiBt = (aid: string, khoa?: string, tok = tA) => {
    const get = (routeBaiNop as unknown as { GET: (r: Request, c: unknown) => Promise<Response> }).GET;
    return get(req(`${urlBt(aid)}${khoa ? `?khoaGuiLai=${khoa}` : ""}`, undefined, bearer(tok)), ctxBt(aid));
  };
  /** Bài tập MỚI cho từng ca (không ca nào ăn trạng thái của ca khác). */
  const baiMoi = async (extra: Record<string, unknown> = {}) => {
    const id = A(`bt${++soBt}`);
    await db.assignment.create({ data: { id, title: id, description: "x", classId: L1, totalPoints: 10, status: "PUBLISHED", allowText: true, allowFile: true, dueAt: gio(60 * 24), ...extra } as never });
    return id;
  };
  const dbBai = async (aid: string) => {
    const s = await db.assignmentSubmission.findUnique({ where: { assignmentId_studentId: { assignmentId: aid, studentId: S1 } }, include: { versions: { orderBy: { versionNo: "asc" } }, files: true } });
    return { chu: s?.textAnswer ?? null, soPhienBan: s?.versions.length ?? 0, soDong: await db.assignmentSubmission.count({ where: { assignmentId: aid, studentId: S1 } }), s };
  };
  /** Vé UPLOADED dựng thẳng trong DB (luồng tải lên đã có bộ riêng [UP-DB]). */
  const veDaTai = async (aid: string, ten: string) => {
    const id = A(`ve-${++soBt}`);
    await db.mobileUpload.create({ data: { id, parentUserId: ids.A!, studentId: S1, purpose: "ASSIGNMENT_SUBMISSION", assignmentId: aid, storageKey: `mobile/bai_nop/${S1}/${id}.jpg`, fileName: ten, declaredMime: "image/jpeg", declaredSize: 100, actualSize: 100, status: "UPLOADED", expiresAt: gio(60) } });
    return id;
  };

  beforeAll(async () => {
    process.env.MOBILE_API_ENABLED = "true";
    delete process.env.LOGIN_RATELIMIT_DISABLED;
    if ((process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET ?? "").length < 32) process.env.NEXTAUTH_SECRET = "ci-build-only-secret-do-not-use-in-prod-32chars";
    await don();
    const hash = await bcrypt.hash(MK, 4);
    for (const k of ["A", "B"] as const) ids[k] = (await db.user.create({ data: { email: `${NS}${k}@seed.invalid`, name: `${NS}${k}`, phone: `84${PHONE[k].slice(1)}`, password: hash, role: "PARENT", roles: ["PARENT"] } as never, select: { id: true } })).id;
    await db.center.create({ data: { id: A("cs"), name: "Cơ sở TVN", slug: A("cs"), address: "Địa chỉ" } });
    await db.course.create({ data: { id: A("kh"), name: "Khoá TVN", slug: A("kh"), totalSessions: 12 } });
    for (const l of [L1, L2]) await db.class.create({ data: { id: l, name: `Lớp ${l}`, classCode: l, courseId: A("kh"), centerId: A("cs"), status: "ACTIVE", isActive: true, startTime: "18:00" } as never });
    await db.student.create({ data: { id: S1, name: `${NS}An`, parentUserId: ids.A, centerId: A("cs") } as never });
    await db.student.create({ data: { id: S3, name: `${NS}Cuong`, parentUserId: ids.B, centerId: A("cs") } as never });
    await db.enrollment.create({ data: { id: A("dk1"), studentId: S1, classId: L1, courseId: A("kh"), status: "ACTIVE", centerId: A("cs") } as never });
    await db.enrollment.create({ data: { id: A("dk3"), studentId: S3, classId: L2, courseId: A("kh"), status: "ACTIVE", centerId: A("cs") } as never });
    await db.question.create({ data: { id: A("q-nhieu"), type: "MULTIPLE_CHOICE", text: "Chọn nhiều", meta: { ui: "multi" }, choices: { create: [1, 2, 3].map((n) => ({ id: A(`c-${n}`), order: n, text: `LC ${n}`, isCorrect: n < 3 })) } } as never });
    await db.question.create({ data: { id: A("q-luan"), type: "ESSAY", text: "Tự luận" } as never });
    const dang = async (aid: string, ten: string) => void (await db.exam.create({ data: { id: A(aid), title: ten, classId: L1, durationMinutes: 60, totalPoints: 6, passingScore: 3, status: "PUBLISHED", maxAttempts: 20, showResultAfterSubmit: true, examQuestions: { create: [{ id: EQ(`${aid}-nhieu`), questionId: A("q-nhieu"), order: 1, points: 2 }, { id: EQ(`${aid}-luan`), questionId: A("q-luan"), order: 2, points: 4 }] } } as never }));
    for (const e of ["e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9", "e10", "e11"]) await dang(e, `Đề ${e}`);
    const dn = async (phone: string, n: number) => (await ok(await dangNhapRoute(req("/x", { dinhDanh: phone, matKhau: MK, thietBi: { maThietBi: `00000000-0000-4000-a000-${String(n).padStart(12, "0")}`, nenTang: "android", tenMay: "Pixel", phienBanApp: "1.0.0" } })))).accessToken as string;
    tA = await dn(PHONE.A, 1);
    tB = await dn(PHONE.B, 2);
    for (const t of [tA, tB]) await quyDinhDongY(req("/x", {}, bearer(t)));
  }, 120_000);
  afterAll(async () => {
    datKhoTepRieng(null);
    delete process.env.PORTAL_BAI_TAP_BAI_THI_ENABLED;
    await don();
  });
  beforeEach(() => {
    process.env.PORTAL_BAI_TAP_BAI_THI_ENABLED = "true";
    datKhoTepRieng(khoGia);
  });

  // ═════════ BÀI TẬP ═════════
  it("[TVN-BT-01] 🔴 (lỗi Agent B đo) cùng khoaGuiLai + bài ĐÃ SỬA ⇒ 409 IDEMPOTENCY_CONFLICT; DB giữ nguyên, không thêm phiên bản", async () => {
    const b = await baiMoi();
    await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-01", vanBan: "bản gốc" }));
    const r = await nopBt(b, { khoaGuiLai: "khoa-bt-01", vanBan: "bản ĐÃ SỬA" });
    expect(await ma(r)).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
    const d = await dbBai(b);
    expect([d.chu, d.soPhienBan, d.soDong]).toEqual(["bản gốc", 1, 1]);
  });

  it("[TVN-BT-02] cùng khoá + cùng nội dung (thừa khoảng trắng, đảo thứ tự trường) ⇒ 200 kết quả cũ, cùng revision, MỘT phiên bản", async () => {
    const b = await baiMoi();
    const r1 = await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-02", vanBan: "bài của em" }));
    const r2 = await ok(await nopBt(b, `{"vanBan":"  bài của em  ","khoaGuiLai":"khoa-bt-02"}`));
    expect(r2).toMatchObject({ trungLap: true, phienBan: 1, nopLuc: r1.nopLuc, revision: r1.revision, laBanHienTai: true });
    expect(r1).toMatchObject({ trungLap: false, laBanHienTai: true, revision: expect.stringMatching(/^r1-[0-9a-f]{32}$/) });
    expect((await dbBai(b)).soPhienBan).toBe(1);
  });

  it("[TVN-BT-03] nội dung mới: không baseRevision ⇒ 409 BASE_REVISION_REQUIRED; base cũ ⇒ 409 REVISION_CONFLICT; base đúng ⇒ phiên bản 2", async () => {
    const b = await baiMoi();
    const r1 = await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-03a", vanBan: "v1" }));
    const thieu = await nopBt(b, { khoaGuiLai: "khoa-bt-03b", vanBan: "v2" });
    expect(thieu.status).toBe(409);
    expect((await json(thieu)).error).toMatchObject({ code: "BASE_REVISION_REQUIRED", chiTiet: { revision: r1.revision } });
    expect(await ma(await nopBt(b, { khoaGuiLai: "khoa-bt-03c", vanBan: "v2", baseRevision: null }))).toEqual([409, "REVISION_CONFLICT"]);
    expect(await ma(await nopBt(b, { khoaGuiLai: "khoa-bt-03d", vanBan: "v2", baseRevision: "r1-00000000000000000000000000000000" }))).toEqual([409, "REVISION_CONFLICT"]);
    expect((await dbBai(b)).chu).toBe("v1");
    const r2 = await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-03e", vanBan: "v2", baseRevision: r1.revision }));
    expect(r2).toMatchObject({ trungLap: false, phienBan: 2, laBanHienTai: true });
    expect(r2.revision).not.toBe(r1.revision);
    const d = await dbBai(b);
    expect([d.chu, d.soPhienBan]).toEqual(["v2", 2]);
  });

  it("[TVN-BT-04] gửi lại khoá CŨ sau khi đã có bản mới ⇒ kết quả cũ (phiên bản 1) nhưng laBanHienTai:false + revision HIỆN HÀNH", async () => {
    const b = await baiMoi();
    const r1 = await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-04a", vanBan: "v1" }));
    const r2 = await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-04b", vanBan: "v2", baseRevision: r1.revision }));
    expect(await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-04a", vanBan: "v1" }))).toMatchObject({ trungLap: true, phienBan: 1, laBanHienTai: false, revision: r2.revision });
    expect((await dbBai(b)).chu).toBe("v2");
  });

  it("[TVN-BT-05] đua TẤT ĐỊNH hai thiết bị cùng base, nội dung khác ⇒ đúng một 200, một 409 REVISION_CONFLICT", async () => {
    const b = await baiMoi();
    const r1 = await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-05a", vanBan: "gốc" }));
    const kq = await duaSauKhoa(
      (tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`lms-nop:${b}:${S1}`}, 0))`,
      2,
      () => [nopBt(b, { khoaGuiLai: "khoa-bt-05-A", vanBan: "máy A", baseRevision: r1.revision }), nopBt(b, { khoaGuiLai: "khoa-bt-05-B", vanBan: "máy B", baseRevision: r1.revision })],
    );
    const tt = await Promise.all(kq.map(ma));
    expect(tt.map((x) => x[0]).sort()).toEqual([200, 409]);
    expect(tt.find((x) => x[0] === 409)![1]).toBe("REVISION_CONFLICT");
    const d = await dbBai(b);
    expect(d.soPhienBan).toBe(2);
    expect(d.chu).toBe(tt[0]![0] === 200 ? "máy A" : "máy B");
  });

  it("[TVN-BT-06] đua với WEB (web không giữ khoá tư vấn): web đang ghi chưa commit ⇒ app cầm base cũ phải CHỜ rồi nhận REVISION_CONFLICT, không đè bản web", async () => {
    const b = await baiMoi();
    const r1 = await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-06a", vanBan: "gốc" }));
    const khoa = { assignmentId_studentId: { assignmentId: b, studentId: S1 } };
    const [r] = await duaSauKhoa((tx) => tx.assignmentSubmission.update({ where: khoa, data: { textAnswer: "bản nộp từ WEB", submittedAt: new Date() } }), 1, () => [nopBt(b, { khoaGuiLai: "khoa-bt-06b", vanBan: "bản app", baseRevision: r1.revision })]);
    expect(await ma(r!)).toEqual([409, "REVISION_CONFLICT"]);
    const d = await dbBai(b);
    expect([d.chu, d.soPhienBan]).toEqual(["bản nộp từ WEB", 1]);
  });

  it("[TVN-BT-07] web nộp lại (không ghi lịch sử phiên bản) ⇒ revision đổi: base cũ bị chặn, gửi lại khoá app trả laBanHienTai:false", async () => {
    const b = await baiMoi();
    const r1 = await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-07a", vanBan: "app v1" }));
    await db.assignmentSubmission.update({ where: { assignmentId_studentId: { assignmentId: b, studentId: S1 } }, data: { textAnswer: "web v2", submittedAt: new Date() } });
    expect(await ma(await nopBt(b, { khoaGuiLai: "khoa-bt-07b", vanBan: "app v3", baseRevision: r1.revision }))).toEqual([409, "REVISION_CONFLICT"]);
    const lai = await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-07a", vanBan: "app v1" }));
    expect(lai).toMatchObject({ trungLap: true, laBanHienTai: false });
    expect(lai.revision).not.toBe(r1.revision);
    expect((await dbBai(b)).chu).toBe("web v2");
  });

  it("[TVN-BT-08] đua bản ĐẦU TIÊN với web: web tạo dòng bài nộp chưa commit ⇒ app không được đè (REVISION_CONFLICT)", async () => {
    const b = await baiMoi();
    const [r] = await duaSauKhoa((tx) => tx.assignmentSubmission.create({ data: { assignmentId: b, studentId: S1, textAnswer: "web nộp trước", status: "SUBMITTED", submittedAt: new Date() } }), 1, () => [nopBt(b, { khoaGuiLai: "khoa-bt-08a", vanBan: "bản app" })]);
    expect(await ma(r!)).toEqual([409, "REVISION_CONFLICT"]);
    expect((await dbBai(b)).chu).toBe("web nộp trước");
  });

  it("[TVN-BT-09] hỏi lại sau timeout (mất phản hồi): GET trạng thái trả đúng bản đang lưu + khoá đã được nhận hay chưa; gửi lại KHÔNG ghi trùng", async () => {
    const b = await baiMoi();
    expect(await ok(await trangThaiBt(b, "khoa-bt-09a"))).toMatchObject({ trangThai: "CHUA_NOP", revision: null, noiDung: null, khoa: { daGhiNhan: false, phienBan: null, laBanHienTai: false } });
    const ve = await veDaTai(b, "anh.jpg");
    await nopBt(b, { khoaGuiLai: "khoa-bt-09a", vanBan: "đã tới máy chủ", tepIds: [ve] }); // app «mất» phản hồi này
    const tt = await ok(await trangThaiBt(b, "khoa-bt-09a"));
    expect(tt).toMatchObject({ trangThai: "DA_NOP", khoa: { daGhiNhan: true, phienBan: 1, laBanHienTai: true }, noiDung: { vanBan: "đã tới máy chủ", tep: [{ tepId: ve, tenTep: "anh.jpg", kichThuoc: 100 }] } });
    expect(await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-09a", vanBan: "đã tới máy chủ", tepIds: [ve] }))).toMatchObject({ trungLap: true, revision: tt.revision });
    expect(await ok(await trangThaiBt(b, "khoa-chua-gui"))).toMatchObject({ khoa: { daGhiNhan: false } });
    expect((await ok(await trangThaiBt(b))).khoa).toBeNull();
    expect((await dbBai(b)).soPhienBan).toBe(1);
    expect(await ma(await trangThaiBt(b, "khoa-bt-09a", tB))).toEqual([404, "NOT_FOUND"]);
  });

  it("[TVN-BT-10] tệp là một phần nội dung: cùng khoá khác tập tệp / bỏ tệp ⇒ 409; cùng tập đảo thứ tự ⇒ kết quả cũ", async () => {
    const b = await baiMoi();
    const [v1, v2, v3] = [await veDaTai(b, "a.jpg"), await veDaTai(b, "b.jpg"), await veDaTai(b, "c.jpg")];
    await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-10a", vanBan: "x", tepIds: [v1, v2] }));
    expect(await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-10a", vanBan: "x", tepIds: [v2, v1, v2] }))).toMatchObject({ trungLap: true });
    for (const tepIds of [[v1], [v1, v3], [v1, v2, v3], undefined]) {
      expect(await ma(await nopBt(b, { khoaGuiLai: "khoa-bt-10a", vanBan: "x", ...(tepIds ? { tepIds } : {}) })), String(tepIds)).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
    }
    expect((await dbBai(b)).soPhienBan).toBe(1);
  });

  it("[TVN-BT-11] nộp chỉ-chữ (giữ tệp cũ) rồi gửi lại: không kèm tepIds ⇒ kết quả cũ; kèm tepIds ⇒ 409", async () => {
    const b = await baiMoi();
    const v1 = await veDaTai(b, "a.jpg");
    const r1 = await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-11a", vanBan: "x", tepIds: [v1] }));
    await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-11b", vanBan: "y", baseRevision: r1.revision }));
    expect(await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-11b", vanBan: "y" }))).toMatchObject({ trungLap: true, phienBan: 2 });
    expect(await ma(await nopBt(b, { khoaGuiLai: "khoa-bt-11b", vanBan: "y", tepIds: [v1] }))).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
  });

  it("[TVN-BT-12] phiên bản CŨ (filesJson chưa có uploadId): cùng chữ ⇒ kết quả cũ; khác chữ ⇒ 409; tệp còn tra được thì đối chiếu, không tra được ⇒ 409", async () => {
    const b = await baiMoi();
    const v1 = await veDaTai(b, "a.jpg");
    await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-12a", vanBan: "x", tepIds: [v1] }));
    const ver = (await dbBai(b)).s!.versions[0]!;
    await db.assignmentSubmissionVersion.update({ where: { id: ver.id }, data: { filesJson: (ver.filesJson as { fileId: string; tenTep: string; loaiMime: string; kichThuoc: number }[]).map((f) => ({ fileId: f.fileId, tenTep: f.tenTep, loaiMime: f.loaiMime, kichThuoc: f.kichThuoc })) } });
    expect(await ok(await nopBt(b, { khoaGuiLai: "khoa-bt-12a", vanBan: "x", tepIds: [v1] }))).toMatchObject({ trungLap: true });
    expect(await ma(await nopBt(b, { khoaGuiLai: "khoa-bt-12a", vanBan: "khác", tepIds: [v1] }))).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
    await db.assignmentSubmissionFile.deleteMany({ where: { submissionId: ver.submissionId } });
    expect(await ma(await nopBt(b, { khoaGuiLai: "khoa-bt-12a", vanBan: "x", tepIds: [v1] }))).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
  });

  it("[TVN-BT-13] 🔴 (cổng quyền của GET trạng thái) bài NHÁP / LƯU TRỮ, hoặc bài của lớp em KHÔNG ghi danh ⇒ 404 dù đã có dòng bài nộp; đối chứng dương: bài đã đăng của lớp mình đọc được", async () => {
    const coBaiNop = async (extra: Record<string, unknown>) => {
      const b = await baiMoi(extra);
      await db.assignmentSubmission.create({ data: { assignmentId: b, studentId: S1, textAnswer: "dòng đã có", status: "SUBMITTED", submittedAt: new Date() } });
      return b;
    };
    for (const extra of [{ status: "DRAFT" }, { status: "ARCHIVED" }, { classId: L2 }]) {
      const r = await trangThaiBt(await coBaiNop(extra), "khoa-bt-13a");
      expect(r.status, JSON.stringify(extra)).toBe(404);
      expect(await r.text()).not.toContain("dòng đã có");
    }
    expect(await ok(await trangThaiBt(await coBaiNop({})))).toMatchObject({ trangThai: "DA_NOP", noiDung: { vanBan: "dòng đã có" } });
  });

  // ═════════ LƯỢT THI ═════════
  type Luot = { luotId: string; phienBanDe: string; revision: string; daLuu: Record<string, unknown>; daLuuTrangThai: Record<string, { revision: string; thuTuGhi: number }>; cauHoi: { id: string; luaChon?: { id: string; noiDung: string }[] }[] };
  const ctxL = (a: string) => ({ params: Promise.resolve({ studentId: S1, attemptId: a }) as never });
  const urlL = (a: string, duoi = "") => `/api/mobile/v1/students/${S1}/learning/attempts/${a}${duoi}`;
  const batDau = async (e: string) => (await ok(await batDauRoute(req(`/api/mobile/v1/students/${S1}/learning/exams/${A(e)}/attempts`, { khoaGuiLai: `bd-${e}-000001` }, bearer(tA)), { params: Promise.resolve({ studentId: S1, examId: A(e) }) as never }))) as Luot;
  const khoiPhuc = async (a: string) => (await ok(await khoiPhucRoute(req(urlL(a), undefined, bearer(tA)), ctxL(a)))) as Luot;
  const luuCau = (l: Luot, e: string, k: "nhieu" | "luan", traLoi: unknown, thuTuGhi: number, baseRevision?: string | null) =>
    luuRoute(req(urlL(l.luotId, "/answers"), { phienBanDe: l.phienBanDe, cauHoiId: EQ(`${e}-${k}`), traLoi, thuTuGhi, ...(baseRevision === undefined ? {} : { baseRevision }) }, bearer(tA)), ctxL(l.luotId));
  const nopLuot = (l: Luot, than: Record<string, unknown> = {}) => nopLuotRoute(req(urlL(l.luotId, "/submit"), { phienBanDe: l.phienBanDe, khoaGuiLai: "nop-khoa-000001", ...than }, bearer(tA)), ctxL(l.luotId));
  const dbCau = (l: Luot, e: string, k: "nhieu" | "luan") => db.examAnswer.findUnique({ where: { attemptId_examQuestionId: { attemptId: l.luotId, examQuestionId: EQ(`${e}-${k}`) } } });
  const luan = (vanBan: string) => ({ dang: "tu_luan", vanBan });
  const idChon = (l: Luot, e: string) => l.cauHoi.find((c) => c.id === EQ(`${e}-nhieu`))!.luaChon!.map((x) => x.id);

  it("[TVN-EX-01] 🔴 cùng thuTuGhi + câu trả lời KHÁC ⇒ 409 IDEMPOTENCY_CONFLICT; DB giữ bản đầu", async () => {
    const l = await batDau("e1");
    await ok(await luuCau(l, "e1", "luan", luan("bản đầu"), 1));
    expect(await ma(await luuCau(l, "e1", "luan", luan("bản đã sửa"), 1))).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
    expect((await dbCau(l, "e1", "luan"))!.textAnswer).toBe("bản đầu");
  });

  it("[TVN-EX-02] cùng thuTuGhi + cùng câu trả lời (đảo thứ tự khoá JSON, đảo thứ tự lựa chọn) ⇒ 200 boQua, cùng revision, một dòng", async () => {
    const l = await batDau("e2");
    const [a, b] = idChon(l, "e2");
    const r1 = await ok(await luuCau(l, "e2", "nhieu", { dang: "chon_nhieu", luaChonIds: [a, b] }, 1));
    const r2 = await ok(await luuCau(l, "e2", "nhieu", { luaChonIds: [b, a], dang: "chon_nhieu" }, 1));
    expect(r1).toMatchObject({ boQua: false, thuTuGhiDaLuu: 1, revision: expect.stringMatching(/^a1-[0-9a-f]{32}$/) });
    expect(r2).toMatchObject({ boQua: true, thuTuGhiDaLuu: 1, revision: r1.revision });
    expect(await db.examAnswer.count({ where: { attemptId: l.luotId } })).toBe(1);
  });

  it("[TVN-EX-03] thuTuGhi CŨ HƠN: khác nội dung ⇒ 409 REVISION_CONFLICT (không «200 bỏ qua» giả); giống nội dung ⇒ boQua", async () => {
    const l = await batDau("e3");
    await ok(await luuCau(l, "e3", "luan", luan("mới"), 5));
    expect(await ma(await luuCau(l, "e3", "luan", luan("cũ đến muộn"), 3))).toEqual([409, "REVISION_CONFLICT"]);
    expect(await ok(await luuCau(l, "e3", "luan", luan("mới"), 3))).toMatchObject({ boQua: true, thuTuGhiDaLuu: 5 });
    expect((await dbCau(l, "e3", "luan"))!.textAnswer).toBe("mới");
  });

  it("[TVN-EX-04] đổi câu đã lưu: thiếu base ⇒ BASE_REVISION_REQUIRED; base cũ ⇒ REVISION_CONFLICT; base đúng ⇒ ghi", async () => {
    const l = await batDau("e4");
    const r1 = await ok(await luuCau(l, "e4", "luan", luan("v1"), 1));
    expect(await ma(await luuCau(l, "e4", "luan", luan("v2"), 2))).toEqual([409, "BASE_REVISION_REQUIRED"]);
    expect(await ma(await luuCau(l, "e4", "luan", luan("v2"), 2, null))).toEqual([409, "REVISION_CONFLICT"]);
    const r2 = await ok(await luuCau(l, "e4", "luan", luan("v2"), 2, r1.revision));
    expect(r2).toMatchObject({ boQua: false, thuTuGhiDaLuu: 2 });
    expect(await ma(await luuCau(l, "e4", "luan", luan("v3 máy cầm bản cũ"), 3, r1.revision))).toEqual([409, "REVISION_CONFLICT"]);
    expect((await dbCau(l, "e4", "luan"))!.textAnswer).toBe("v2");
    // hỏi lại sau timeout: GET lượt trả bản đang lưu + revision từng câu + revision cả bài
    const kp = await khoiPhuc(l.luotId);
    expect(kp.daLuuTrangThai[EQ("e4-luan")]).toEqual({ revision: r2.revision, thuTuGhi: 2 });
    expect(kp.daLuu[EQ("e4-luan")]).toEqual(luan("v2"));
    expect(kp.revision).toMatch(/^t1-[0-9a-f]{32}$/);
  });

  it("[TVN-EX-05] đua TẤT ĐỊNH hai thiết bị cùng base ⇒ một ghi, một REVISION_CONFLICT", async () => {
    const l = await batDau("e5");
    const r1 = await ok(await luuCau(l, "e5", "luan", luan("gốc"), 1));
    const kq = await duaSauKhoa((tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`thi-luot:${l.luotId}`}, 0))`, 2, () => [luuCau(l, "e5", "luan", luan("máy A"), 2, r1.revision), luuCau(l, "e5", "luan", luan("máy B"), 3, r1.revision)]);
    const tt = await Promise.all(kq.map(ma));
    expect(tt.map((x) => x[0]).sort()).toEqual([200, 409]);
    expect(tt.find((x) => x[0] === 409)![1]).toBe("REVISION_CONFLICT");
    expect((await dbCau(l, "e5", "luan"))!.textAnswer).toBe(tt[0]![0] === 200 ? "máy A" : "máy B");
  });

  it("[TVN-EX-06] đua với WEB: web đang sửa câu chưa commit ⇒ app cầm base cũ phải chờ rồi REVISION_CONFLICT; gửi lại cùng thuTuGhi sau đó không được báo đã lưu", async () => {
    const l = await batDau("e6");
    const r1 = await ok(await luuCau(l, "e6", "luan", luan("app"), 1));
    const khoa = { attemptId_examQuestionId: { attemptId: l.luotId, examQuestionId: EQ("e6-luan") } };
    const [r] = await duaSauKhoa((tx) => tx.examAnswer.update({ where: khoa, data: { textAnswer: "sửa trên WEB" } }), 1, () => [luuCau(l, "e6", "luan", luan("app v2"), 2, r1.revision)]);
    expect(await ma(r!)).toEqual([409, "REVISION_CONFLICT"]);
    expect(await ma(await luuCau(l, "e6", "luan", luan("app"), 1))).toEqual([409, "REVISION_CONFLICT"]);
    expect((await dbCau(l, "e6", "luan"))!.textAnswer).toBe("sửa trên WEB");
  });

  it("[TVN-EX-07] 🔴 nộp lượt: base cũ ⇒ REVISION_CONFLICT và KHÔNG nộp; base đúng ⇒ nộp; nộp lại cùng ⇒ kết quả cũ; payload khác ⇒ IDEMPOTENCY_CONFLICT; result trả DẤU của bản đã nộp (không nội dung)", async () => {
    const l = await batDau("e7");
    const r1 = await ok(await luuCau(l, "e7", "luan", luan("v1"), 1));
    const truoc = (await khoiPhuc(l.luotId)).revision;
    await ok(await luuCau(l, "e7", "luan", luan("v2 từ máy khác"), 2, r1.revision));
    expect(await ma(await nopLuot(l, { baseRevision: truoc }))).toEqual([409, "REVISION_CONFLICT"]);
    expect((await db.examAttempt.findUniqueOrThrow({ where: { id: l.luotId } })).status).toBe("IN_PROGRESS");
    const nay = (await khoiPhuc(l.luotId)).revision;
    const n1 = await ok(await nopLuot(l, { baseRevision: nay }));
    expect(n1).toMatchObject({ trungLap: false, revision: nay });
    expect(await ok(await nopLuot(l, { baseRevision: nay }))).toMatchObject({ trungLap: true, revision: nay, nopLuc: n1.nopLuc });
    expect(await ok(await nopLuot(l))).toMatchObject({ trungLap: true, revision: nay });
    expect(await ma(await nopLuot(l, { baseRevision: truoc }))).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
    expect(await ma(await nopLuot(l, { phienBanDe: "ban-de-khac" }))).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
    const kq = await ok(await ketQuaRoute(req(urlL(l.luotId, "/result"), undefined, bearer(tA)), ctxL(l.luotId)));
    const dongCau = await dbCau(l, "e7", "luan");
    expect(dongCau!.textAnswer).toBe("v2 từ máy khác");
    expect(kq.baiDaNop).toEqual({ revision: nay, revisionTungCau: { [EQ("e7-luan")]: revisionCau(dongCau) } });
    expect(JSON.stringify(kq)).not.toContain("v2 từ máy khác");
  });

  it("[TVN-EX-08] app cũ (không base) vẫn lưu câu MỚI và nộp được; revision cả bài không phụ thuộc cột máy chủ chấm", async () => {
    const l = await batDau("e8");
    const [a, b] = idChon(l, "e8");
    await ok(await luuCau(l, "e8", "nhieu", { dang: "chon_nhieu", luaChonIds: [a, b] }, 1));
    await ok(await luuCau(l, "e8", "luan", luan("bài luận"), 2));
    const truoc = (await khoiPhuc(l.luotId)).revision;
    const n = await ok(await nopLuot(l));
    expect(n).toMatchObject({ trungLap: false, revision: truoc }); // chấm máy ghi isCorrect/score — revision KHÔNG đổi
    expect(await ok(await nopLuot(l))).toMatchObject({ trungLap: true, revision: truoc });
  });

  it("[TVN-EX-09] đua NỘP LƯỢT với WEB: web đang sửa câu chưa commit ⇒ lượt nộp phải CHỜ rồi thấy bài đã đổi ⇒ REVISION_CONFLICT, không chấm bản cũ", async () => {
    const l = await batDau("e9");
    await ok(await luuCau(l, "e9", "luan", luan("bản app đang thấy"), 1));
    const dangThay = (await khoiPhuc(l.luotId)).revision;
    const khoa = { attemptId_examQuestionId: { attemptId: l.luotId, examQuestionId: EQ("e9-luan") } };
    const [r] = await duaSauKhoa((tx) => tx.examAnswer.update({ where: khoa, data: { textAnswer: "web sửa ngay lúc nộp" } }), 1, () => [nopLuot(l, { baseRevision: dangThay })]);
    expect(await ma(r!)).toEqual([409, "REVISION_CONFLICT"]);
    expect((await db.examAttempt.findUniqueOrThrow({ where: { id: l.luotId } })).status).toBe("IN_PROGRESS");
  });

  it("[TVN-EX-10] đua NỘP LƯỢT RỖNG (chưa có dòng câu nào, khoá câu không giữ được gì) với WEB đang nộp chưa commit ⇒ app phải CHỜ khoá dòng lượt rồi thấy «đã nộp», không chấm đè", async () => {
    const l = await batDau("e10");
    expect(await db.examAnswer.count({ where: { attemptId: l.luotId } })).toBe(0);
    const lucWeb = new Date(Date.now() - 5_000);
    const [r] = await duaSauKhoa((tx) => tx.examAttempt.update({ where: { id: l.luotId }, data: { status: "SUBMITTED", submittedAt: lucWeb } }), 1, () => [nopLuot(l)]);
    expect(await ok(r!)).toMatchObject({ trungLap: true, nopLuc: lucWeb.toISOString() });
    const sau = await db.examAttempt.findUniqueOrThrow({ where: { id: l.luotId } });
    expect([sau.status, sau.submittedAt?.toISOString()]).toEqual(["SUBMITTED", lucWeb.toISOString()]);
    expect(await db.examAnswer.count({ where: { attemptId: l.luotId } })).toBe(0);
  });

  it("[TVN-EX-11] 🔴 phụ huynh nhà KHÁC nộp `attemptId` của học viên này ⇒ 404 NGAY, không xếp hàng sau khoá dòng câu của em (sở hữu kiểm trước khi khoá)", async () => {
    const l = await batDau("e11");
    await ok(await luuCau(l, "e11", "luan", luan("bài của S1"), 1));
    const ngoai = new PrismaClient();
    try {
      await ngoai.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "ExamAnswer" WHERE "attemptId" = ${l.luotId} FOR UPDATE`;
          const goi = nopLuotRoute(req(`/api/mobile/v1/students/${S3}/learning/attempts/${l.luotId}/submit`, { phienBanDe: l.phienBanDe, khoaGuiLai: "nop-khoa-nha-khac" }, bearer(tB)), { params: Promise.resolve({ studentId: S3, attemptId: l.luotId }) as never }).then(ma);
          const treo = new Promise<string>((res) => setTimeout(() => res("TREO_SAU_KHOA"), 4_000));
          const kq = await Promise.race([goi, treo]);
          goi.catch(() => undefined);
          expect(kq).toEqual([404, "NOT_FOUND"]);
        },
        { timeout: 30_000 },
      );
    } finally {
      await ngoai.$disconnect();
    }
  });

  // ═════════ VÉ TẢI LÊN ═════════
  it("[TVN-UP-01] vé: cùng khoaGuiLai + khai khác (tên/cỡ/loại/đuôi) ⇒ 409 IDEMPOTENCY_CONFLICT, MỘT vé; khai y hệt ⇒ cùng vé", async () => {
    const b = await baiMoi();
    const xin = (o: Record<string, unknown> = {}) => veRoute(req(`/api/mobile/v1/students/${S1}/learning/uploads`, { mucDich: "bai_nop", khoaGuiLai: "ve-tvn-0001", baiTapId: b, tenTep: "bai.jpg", loaiMime: "image/jpeg", kichThuoc: 100, ...o }, bearer(tA)), { params: Promise.resolve({ studentId: S1 }) as never });
    const v1 = await ok(await xin());
    expect((await ok(await xin())).tepId).toBe(v1.tepId);
    for (const o of [{ tenTep: "khac.jpg" }, { kichThuoc: 101 }, { tenTep: "bai.png", loaiMime: "image/png" }]) expect(await ma(await xin(o)), JSON.stringify(o)).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
    expect(await db.mobileUpload.count({ where: { assignmentId: b } })).toBe(1);
  });
});
