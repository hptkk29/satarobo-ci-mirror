import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * [MEG] MOBILE-25 — DÂY NỐI của «một engine chấm», chạy trong `test:unit` (CI gương) với DB GIẢ ghi lại từng lời gọi theo thứ tự.
 * Bộ Postgres thật (`tests/mobile-api/mot-engine-cham.spec.ts`) KHÔNG nằm trong CI gương: không có tệp này thì gỡ một cổng vẫn xanh trên CI.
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
        if (m === "$transaction") return (fn: (tx: unknown) => unknown) => Promise.resolve(fn(db));
        if (m === "$queryRaw" || m === "$executeRaw") return sql;
        if (m === "then") return undefined;
        if (!models.has(m)) models.set(m, new Proxy({}, { get: (_x, h: string) => (arg: unknown) => goi(`${m}.${h}`, arg) }));
        return models.get(m);
      },
    },
  );
  return { nhatKy, thamSo, traVe, db, lamMoi: [] as string[], suKien: [] as unknown[], quyenChamLop: { co: true } };
});

vi.mock("@/lib/db", () => ({ db: M.db }));
vi.mock("@/lib/portal/db", () => ({ portalDb: () => M.db, portalTx: (fn: (tx: unknown) => unknown) => Promise.resolve(fn(M.db)) }));
vi.mock("@/lib/portal/session", () => ({ requireActiveStudent: async () => ({ studentId: "hs1", ctx: { parentUserId: "ph1", children: [{ id: "hs1" }] } }) }));
vi.mock("@/lib/portal/muc-tam-an", () => ({ LOI_MUC_DANG_AN: "an", mucBaiTapBaiThiDangHien: () => true }));
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => void M.lamMoi.push(p), revalidateTag: () => undefined, unstable_cache: (f: unknown) => f }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: () => undefined, notFound: () => undefined }));
vi.mock("@/lib/lms/exam-access", () => ({ markHomeworkAfterAttempt: async (_tx: unknown, o: { graded: boolean }) => void M.nhatKy.push(`baiVeNha:${o.graded}`), studentCanAccessExam: async () => true }));
vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "ad1", role: "SUPER_ADMIN" } }) }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({ isSuperAdmin: true, isHoLevel: true, assignedClassIds: new Set(["c1"]) }) }));
vi.mock("@/lib/auth/check-permission", () => ({ checkPermission: async (k: string) => (k === "exams:edit" ? true : M.quyenChamLop.co), assertPermission: async () => undefined }));
vi.mock("@/lib/db-scope", () => ({ scopedDb: () => M.db, passesScope: () => true, getModelVisibleCenterIds: () => "ALL", actorGiangDay: (a: unknown) => a, withMakeupException: () => M.db }));
vi.mock("@/app/(admin)/admin/sessions/[id]/_actions", () => ({ canManageSessionClass: async () => M.quyenChamLop.co }));
vi.mock("@/lib/events/publish", () => ({ publishEvent: async (...a: unknown[]) => void M.suKien.push(a) }));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: async () => undefined }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true, remaining: 1, resetAt: Date.now() + 1000 }) }));
vi.mock("@/lib/mobile-api/dich-vu/hoc-tap", () => ({ batNeuTat: () => undefined, lopCuaHocVien: async () => ["c1"], dieuKienDe: async () => ({ status: "PUBLISHED", OR: [] }), duocXemDiem: async () => true, kyUrlTepMacDinh: async (u: string) => (u.startsWith("private:exam-img/") ? `https://ky.test/anh/${u.slice(17)}` : null) }));
vi.mock("@/lib/mobile-api/kho-tep-rieng", () => ({ layKhoTepRieng: () => ({ kyGet: async (khoa: string, ttl: number, ten?: string) => { M.nhatKy.push(`ky:${khoa}:${ttl}`); return `https://ky.test/tep/${ten}`; } }) }));

import { gradeAttempt, layCauChoCham, manualGradeAnswer, removeQuestionFromExam } from "@/app/(admin)/admin/exams/_actions";
import { saveAnswer, startAttempt, submitAttempt } from "@/app/(portal)/portal/bai-thi/actions";
import { chotLuotTrongTx } from "@/lib/lms/chot-luot";
import { chotLuotThiHetHan } from "@/lib/lms/chot-luot-het-han";
import { cauChoWeb } from "@/lib/lms/de-cho-web";
import { cotGhim, type AnhChupDe } from "@/lib/lms/de-ghim";
import { batDauLuot, nopLuot } from "@/lib/mobile-api/dich-vu/bai-thi-luot";
import type { MaHocVienDaKiem } from "@/lib/mobile-api/so-huu";
import { revisionTungCau } from "@/lib/mobile-api/toan-ven-bai-nop";

const HS = "hs1" as MaHocVienDaKiem;
const GHI = /^[a-zA-Z]+\.(create|createMany|update|updateMany|upsert|delete|deleteMany)$/;
const phepGhi = () => M.nhatKy.filter((x) => GHI.test(x));
const viTri = (re: RegExp) => M.nhatKy.findIndex((x) => re.test(x));
const doi = (o: Record<string, unknown>) => Object.entries(o).forEach(([k, v]) => M.traVe.set(k, v));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const argCua = (ten: string) => M.thamSo.filter((x) => x.ten === ten).map((x) => x.arg as any);
const xoaNhatKy = () => { M.nhatKy.length = 0; M.thamSo.length = 0; M.lamMoi.length = 0; M.suKien.length = 0; };

beforeEach(() => {
  xoaNhatKy();
  M.traVe.clear();
  M.quyenChamLop.co = true;
  process.env.PORTAL_BAI_TAP_BAI_THI_ENABLED = "true";
  process.env.MOBILE_API_ENABLED = "true";
  if ((process.env.NEXTAUTH_SECRET ?? "").length < 32) process.env.NEXTAUTH_SECRET = "ci-build-only-secret-do-not-use-in-prod-32chars";
});

// ───────── đề dùng chung ─────────
const lc = (dung: number[]) => [1, 2, 3].map((n) => ({ id: `c${n}`, order: n, text: `LC ${n}`, isCorrect: dung.includes(n) }));
const q = (id: string, type: string, points: number, o: Record<string, unknown> = {}) => ({ id, type, text: "Robot có ___ bánh", imageUrl: null, correctAnswer: null as string | null, meta: null as unknown, choices: [] as ReturnType<typeof lc>, points, ...o });
const DE = [
  q("mot", "MULTIPLE_CHOICE", 2, { choices: lc([1]) }),
  q("ngan", "SHORT_ANSWER", 1, { correctAnswer: "robot di" }),
  q("khuyet", "FILL_BLANK", 2, { meta: { answers: ["bốn"] } }),
  q("ghep", "MATCHING", 2, { meta: { pairs: [{ left: "a", right: "1" }, { left: "b", right: "2" }] } }),
  q("luan", "ESSAY", 3),
];
const EXAM = { id: "e1", title: "Đề", durationMinutes: 30, totalPoints: 10, passingScore: 2, shuffleQuestions: false, shuffleChoices: false, showResultAfterSubmit: true, maxAttempts: 1, closeAt: null };
const hangSong = (ds = DE) => ds.map((c) => ({ id: c.id, points: c.points, question: { type: c.type, text: c.text, imageUrl: null, correctAnswer: c.correctAnswer, meta: c.meta, choices: c.choices } }));
const anhChup = (cau: unknown[] = DE, o: Record<string, unknown> = {}): AnhChupDe => ({ v: 1, tieuDe: "Đề", thoiLuongPhut: 30, tongDiem: 10, diemDat: 2, xaoCau: false, xaoLuaChon: false, hienKetQua: true, soLuotToiDa: 1, cau: cau as AnhChupDe["cau"], ...o });
const GIO = new Date("2026-11-30T01:00:00Z");
/** Mặc định là dòng do WEB lưu (`answerData` trống, có giờ trả lời). */
const hang = (cauId: string, o: Record<string, unknown> = {}) => ({ id: `a-${cauId}`, examQuestionId: cauId, answerData: null as unknown, selectedChoiceIds: [] as string[], textAnswer: null as string | null, answeredAt: GIO as Date | null, ...o });
/** Dòng do ỨNG DỤNG lưu cho câu chọn một. */
const hangAppMot = () => hang("mot", { answerData: { dang: "chon_mot", luaChonId: "c1" }, selectedChoiceIds: ["c1"] });
/** Bộ câu trả lời của WEB: đúng · lệch khoảng trắng (khớp sau chuẩn hoá) · chữ ở câu cấu trúc · (ghép cặp, tự luận bỏ trống). */
const TRA_LOI = [hang("mot", { selectedChoiceIds: ["c1"] }), hang("ngan", { textAnswer: "robot  di" }), hang("khuyet", { textAnswer: "bốn" })];

const SAU = () => new Date(Date.now() + 3_600_000);
const TRUOC = () => new Date(Date.now() - 60_000);
const luot = (o: Record<string, unknown> = {}) => ({ id: "l1", examId: "e1", studentId: "hs1", status: "IN_PROGRESS", startedAt: new Date(Date.now() - 60_000), submittedAt: null, deadlineAt: SAU(), contentSnapshot: anhChup(), contentHash: "h", seed: "hat", exam: EXAM, answers: TRA_LOI, ...o });
const nen = (o: Record<string, unknown> = {}, song: unknown = hangSong()) => doi({ "examAttempt.findUnique": { id: "l1", studentId: "hs1" }, "examAttempt.findFirst": luot(o), "examAttempt.count": 1, "examQuestion.findMany": song });

const nopWeb = (daThay?: Record<string, string>, t?: { giuTrang?: boolean; chiKhiHetGio?: boolean }) => submitAttempt("l1", daThay ?? revisionTungCau(TRA_LOI), t);
const nopApp = (o: Record<string, unknown> = {}) => nopLuot(HS, "l1", "ph1", { phienBanDe: "h", khoaGuiLai: "khoa-meg-001", ...o } as never, new Date());

/** Mọi thứ engine ghi: điểm từng câu (theo mã câu) + trạng thái lượt (bỏ mốc giờ). */
const dauRa = () => {
  const cauSua = argCua("examAnswer.update").map((a) => [a.where.id.slice(2), a.data]);
  const cauTao = argCua("examAnswer.create").map((a) => [a.data.examQuestionId, { isCorrect: a.data.isCorrect, score: a.data.score }]);
  const d = argCua("examAttempt.update").map((a) => { const x = { ...a.data }; delete x.submittedAt; delete x.gradedAt; return x; });
  return { cau: Object.fromEntries([...cauSua, ...cauTao].sort(([a], [b]) => String(a).localeCompare(String(b)))), luot: d, baiVeNha: M.nhatKy.filter((x) => x.startsWith("baiVeNha")) };
};
const CHO = { isCorrect: null, score: null };
const MONG = { cau: { ghep: CHO, khuyet: CHO, luan: CHO, mot: { isCorrect: true, score: 2 }, ngan: { isCorrect: true, score: 1 } }, luot: [{ status: "SUBMITTED" }], baiVeNha: ["baiVeNha:false"] };

describe("[MEG] một engine cho mọi kênh", () => {
  it("[MEG-01] 🔴 CÙNG dòng đang lưu ⇒ web, ứng dụng và tác vụ hết giờ ghi Y HỆT nhau; chờ giáo viên THEO TỪNG CÂU (câu khác vẫn có điểm), lượt không có tổng/đạt; trả lời ngắn khớp sau chuẩn hoá = đúng", async () => {
    nen();
    expect(await nopWeb()).toMatchObject({ ok: true, graded: false });
    expect(dauRa()).toEqual(MONG);
    xoaNhatKy();
    expect(await nopApp()).toMatchObject({ trangThai: "CHO_CHAM" });
    expect(dauRa()).toEqual(MONG);
    xoaNhatKy();
    nen({ deadlineAt: new Date(Date.now() - 3_600_000) });
    doi({ "examAttempt.findMany": [{ id: "l1", studentId: "hs1" }] });
    expect(await chotLuotThiHetHan(new Date(), { choPhepGhi: true })).toMatchObject({ daChot: 1, loi: [] });
    expect(dauRa()).toEqual(MONG);
  });

  /** Ba đường chốt trên CÙNG dòng đang lưu. */
  const baDuong = async (answers: ReturnType<typeof hang>[]) => {
    const kq: unknown[] = [];
    for (const duong of ["web", "app", "cron"] as const) {
      xoaNhatKy();
      nen({ answers, deadlineAt: duong === "cron" ? new Date(Date.now() - 3_600_000) : SAU() });
      if (duong === "web") await nopWeb(revisionTungCau(answers));
      else if (duong === "app") await nopApp();
      else {
        doi({ "examAttempt.findMany": [{ id: "l1", studentId: "hs1" }] });
        await chotLuotThiHetHan(new Date(), { choPhepGhi: true });
      }
      kq.push(dauRa().cau);
      expect(argCua("examAttempt.findFirst")[0].select.answers.select.answeredAt, duong).toBe(true);
    }
    return kq;
  };

  it("[MEG-26] 🔴 MOBILE-32: câu cấu trúc bỏ trống LUÔN chờ (không còn bằng chứng tính cho cả lượt) — ứng dụng đã lưu một câu, hoặc web gõ rồi xoá: CẢ BA đường y hệt; dạng ai cũng trả lời được vẫn 0", async () => {
    const SAI = { isCorrect: false, score: 0 };
    const chiApp = await baDuong([hangAppMot()]);
    for (const c of chiApp) expect(c).toMatchObject({ khuyet: CHO, ghep: CHO, luan: CHO, mot: { isCorrect: true, score: 2 }, ngan: SAI });
    const webXoa = await baDuong([hangAppMot(), hang("khuyet")]);
    for (const c of webXoa) expect(c).toMatchObject({ khuyet: CHO, ghep: CHO, luan: CHO, ngan: SAI });
    expect([new Set(chiApp.map((x) => JSON.stringify(x))).size, new Set(webXoa.map((x) => JSON.stringify(x))).size]).toEqual([1, 1]);
  });

  it("[MEG-02] chấm máy hết ⇒ GRADED, tổng + đạt theo ngưỡng của BẢN GHIM (không theo đề đang sống)", async () => {
    const de = [DE[0]!];
    nen({ contentSnapshot: anhChup(de, { diemDat: 2 }), answers: [TRA_LOI[0]!], exam: { ...EXAM, passingScore: 9 } }, hangSong(de));
    await nopWeb(revisionTungCau([TRA_LOI[0]!]));
    expect(dauRa().luot).toEqual([{ status: "GRADED", totalScore: 2, passed: true }]);
  });

  it("[MEG-03] 🔴 BẤT BIẾN: lượt đã nộp (đọc dưới khoá) ⇒ cả ba đường không ghi một dòng nào; hàm chốt tự ném", async () => {
    for (const status of ["SUBMITTED", "GRADED", "REVIEWED"]) {
      xoaNhatKy();
      nen({ status, submittedAt: new Date(), deadlineAt: TRUOC() });
      doi({ "examAttempt.findMany": [{ id: "l1", studentId: "hs1" }] });
      await nopWeb();
      await nopWeb({ mot: "a1-khac" });
      await nopApp();
      expect(await chotLuotThiHetHan(new Date(Date.now() + 3_600_000), { choPhepGhi: true })).toMatchObject({ daChot: 0, daBoQua: 1 });
      expect(phepGhi(), status).toEqual([]);
    }
    await expect(chotLuotTrongTx(M.db as never, luot({ status: "GRADED" }) as never, { nopLuc: new Date(), now: new Date() })).rejects.toThrow(/không chấm lại/);
    expect(phepGhi()).toEqual([]);
  });

  it("[MEG-04] lượt dở CHƯA ghim (tạo trước bản này) ⇒ chấm theo đề hiện hành và GHIM LẠI đúng đề đó", async () => {
    nen({ contentSnapshot: null, contentHash: null, seed: null, deadlineAt: null, startedAt: new Date(Date.now() - 60_000) });
    await nopWeb();
    const d = argCua("examAttempt.update")[0].data;
    expect([d.contentSnapshot.cau.map((c: { id: string }) => c.id), typeof d.contentHash, typeof d.seed, d.deadlineAt instanceof Date]).toEqual([DE.map((c) => c.id), "string", "string", true]);
  });

  it("[MEG-05] câu đã bị GỠ khỏi đề sau khi bắt đầu ⇒ không tạo dòng (khoá ngoại), vẫn nộp được", async () => {
    nen({}, hangSong(DE.filter((c) => c.id !== "luan")));
    expect((await nopWeb()).ok).toBe(true);
    expect(argCua("examAnswer.create").map((a) => a.data.examQuestionId)).toEqual(["ghep"]);
  });

  it("[MEG-06] có câu trả lời NGOÀI bản đề của lượt ⇒ không tự chấm GRADED, dòng đó không bị đụng", async () => {
    const de = [DE[0]!];
    nen({ contentSnapshot: anhChup(de), answers: [TRA_LOI[0]!, hang("them", { textAnswer: "x" })] }, hangSong(de));
    await nopWeb(revisionTungCau([TRA_LOI[0]!, hang("them", { textAnswer: "x" })]));
    expect([dauRa().luot, argCua("examAnswer.update").map((a) => a.where.id)]).toEqual([[{ status: "SUBMITTED" }], ["a-mot"]]);
  });

  it("[MEG-07] 🔴 đề SỬA sau khi bắt đầu ⇒ chấm theo BẢN GHIM của lượt: trả lời theo đáp án mới là SAI, theo đáp án cũ là ĐÚNG — qua đường nộp thật", async () => {
    const cu = [q("ngan", "SHORT_ANSWER", 1, { correctAnswer: "cu" })];
    const moi = [q("ngan", "SHORT_ANSWER", 1, { correctAnswer: "moi" })];
    for (const [nhap, mong] of [["moi", { isCorrect: false, score: 0 }], ["cu", { isCorrect: true, score: 1 }]] as const) {
      xoaNhatKy();
      nen({ contentSnapshot: anhChup(cu), answers: [hang("ngan", { textAnswer: nhap })] }, hangSong(moi));
      await nopApp();
      expect(dauRa(), nhap).toMatchObject({ cau: { ngan: mong }, luot: [{ status: "GRADED", totalScore: mong.score }] });
    }
  });
});

describe("[MEG] hết giờ + xung đột", () => {
  const LECH = { mot: "a1-ban-cu" };

  it("[MEG-08] 🔴 web: CÒN giờ + màn lệch bản máy chủ ⇒ từ chối, không ghi. HẾT giờ ⇒ chốt bản máy chủ, nêu câu khác, KHÔNG làm mới trang", async () => {
    nen();
    expect(await nopWeb(LECH)).toMatchObject({ ok: false, ma: "REVISION_CONFLICT" });
    expect(phepGhi()).toEqual([]);
    nen({ deadlineAt: TRUOC() });
    const r = await nopWeb(LECH);
    expect(r).toMatchObject({ ok: true, late: true });
    expect((r as { cauKhacBanDaChot?: string[] }).cauKhacBanDaChot?.sort()).toEqual(["khuyet", "mot", "ngan"]);
    expect([dauRa().cau, M.lamMoi]).toEqual([MONG.cau, []]);
    // tab cũ không gửi gì, hết giờ ⇒ cũng chốt
    xoaNhatKy();
    expect(await submitAttempt("l1")).toMatchObject({ ok: true, late: true });
  });

  it("[MEG-09] 🔴 web `chiKhiHetGio`: máy chủ CÒN giờ ⇒ CHUA_HET_GIO, không ghi (kể cả khi màn khớp); máy chủ hết giờ ⇒ chốt", async () => {
    nen();
    expect(await nopWeb(undefined, { giuTrang: true, chiKhiHetGio: true })).toMatchObject({ ok: false, ma: "CHUA_HET_GIO" });
    expect(phepGhi()).toEqual([]);
    nen({ deadlineAt: TRUOC() });
    expect((await nopWeb(undefined, { giuTrang: true, chiKhiHetGio: true })).ok).toBe(true);
    expect(phepGhi().length).toBeGreaterThan(0);
  });

  it("[MEG-10] 🔴 app: CÒN giờ + base cũ ⇒ 409, không ghi. HẾT giờ ⇒ chốt bản máy chủ + `khacBanDaThay`", async () => {
    nen();
    await expect(nopApp({ baseRevision: "t1-cu" })).rejects.toMatchObject({ code: "REVISION_CONFLICT" });
    expect(phepGhi()).toEqual([]);
    nen({ deadlineAt: TRUOC() });
    expect(await nopApp({ baseRevision: "t1-cu" })).toMatchObject({ tre: true, khacBanDaThay: true, trungLap: false });
    expect(dauRa().cau).toEqual(MONG.cau);
  });

  it("[MEG-11] 🔴 hạn lưu câu theo `deadlineAt` MÁY CHỦ giữ (đề sửa thời lượng sau đó không đổi hạn của lượt)", async () => {
    nen({ deadlineAt: TRUOC(), exam: { id: "e1", durationMinutes: 600, closeAt: null } });
    doi({ "examAnswer.findUnique": null, "examQuestion.findUnique": { id: "luan", examId: "e1", points: 3, question: { type: "ESSAY", text: "x", correctAnswer: null, meta: null, choices: [] } } });
    expect(await saveAnswer({ attemptId: "l1", examQuestionId: "luan", textAnswer: "muộn", baseRevision: null })).toMatchObject({ ok: false, ma: "HET_GIO" });
    expect(phepGhi()).toEqual([]);
  });
});

describe("[MEG] tác vụ chốt hết giờ", () => {
  it("[MEG-12] 🔴 mặc định CHỈ BÁO CÁO: đếm, không đọc danh sách, không khoá, không ghi", async () => {
    doi({ "examAttempt.count": (a: { where: { deadlineAt: unknown } }) => (a.where.deadlineAt === null ? 3 : 5) });
    expect(await chotLuotThiHetHan(new Date(), { choPhepGhi: false })).toEqual({ cheDo: "CHI_BAO_CAO", quaHan: 5, daChot: 0, daBoQua: 0, chuaGhimHan: 3, loi: [] });
    expect(M.nhatKy).toEqual(["examAttempt.count", "examAttempt.count"]);
  });

  it("[MEG-13] route cron: không đặt env ⇒ chỉ báo cáo; thiếu khoá cron ⇒ 401 trước mọi việc", async () => {
    const { GET } = await import("@/app/api/cron/lms-chot-luot-thi/route");
    const cu = { s: process.env.CRON_SECRET, g: process.env.LMS_CHOT_LUOT_THI_GHI };
    process.env.CRON_SECRET = "bi-mat-cron-test-meg";
    delete process.env.LMS_CHOT_LUOT_THI_GHI;
    try {
      doi({ "examAttempt.count": 0 });
      expect((await GET(new Request("http://x/api/cron/lms-chot-luot-thi") as never)).status).toBe(401);
      expect(M.nhatKy).toEqual([]);
      const r = await GET(new Request("http://x/api/cron/lms-chot-luot-thi", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }) as never);
      expect((await r.json()).data.cheDo).toBe("CHI_BAO_CAO");
    } finally {
      process.env.CRON_SECRET = cu.s;
      if (cu.g !== undefined) process.env.LMS_CHOT_LUOT_THI_GHI = cu.g;
    }
  });

  it("[MEG-14] 🔴 ghi: nộp lúc = HẠN; lọc đúng lượt quá hạn quá biên; đọc lại DƯỚI khoá (hạn vừa được gia hạn ⇒ bỏ qua); báo cáo không mang mã học viên", async () => {
    const han = new Date(Date.now() - 3_600_000);
    nen({ deadlineAt: han });
    doi({ "examAttempt.findMany": [{ id: "l1", studentId: "hs1" }] });
    const now = new Date();
    const r = await chotLuotThiHetHan(now, { choPhepGhi: true });
    expect(JSON.stringify(r)).not.toContain("hs1");
    expect(argCua("examAttempt.findMany")[0].where).toEqual({ status: "IN_PROGRESS", deadlineAt: { lt: new Date(now.getTime() - 5 * 60_000) } });
    expect(argCua("examAttempt.update")[0].data.submittedAt).toEqual(han);
    const khoa = [viTri(/pg_advisory_xact_lock.*thi-luot:l1/), viTri(/"ExamAnswer".*ORDER BY "id" FOR UPDATE/), viTri(/"ExamAttempt".*FOR UPDATE/), viTri(/^examAttempt\.findFirst$/), viTri(/^examAttempt\.update$/)];
    expect(khoa.every((v, i) => v >= 0 && (i === 0 || v > khoa[i - 1]!)), String(khoa)).toBe(true);
    xoaNhatKy();
    nen({ deadlineAt: SAU() }); // dưới khoá: hạn đã được dời ra sau
    expect(await chotLuotThiHetHan(now, { choPhepGhi: true })).toMatchObject({ daChot: 0, daBoQua: 1 });
    expect(phepGhi()).toEqual([]);
  });
});

describe("[MEG] bắt đầu · tự lưu · vẽ ô · mở lại trên ứng dụng", () => {
  it("[MEG-15] web bắt đầu lượt ⇒ GHIM đề + hạt + hạn chót (cùng bản ghim với ứng dụng)", async () => {
    doi({ "exam.findUnique": { ...EXAM, classId: "c1", status: "PUBLISHED", openAt: null, _count: { examQuestions: 5 } }, "examQuestion.findMany": hangSong(), "examAttempt.findFirst": null, "examAttempt.count": 0, "examAttempt.create": { id: "moi" } });
    expect(await startAttempt("e1")).toMatchObject({ ok: true });
    const d = argCua("examAttempt.create")[0].data;
    const mong = cotGhim(anhChup(), d.startedAt, null, d.seed);
    expect([d.contentSnapshot, d.contentHash, d.deadlineAt]).toEqual([mong.contentSnapshot, mong.contentHash, mong.deadlineAt]);
    expect(d.seed).toMatch(/^[0-9a-f]{32}$/);
  });

  const cauSong = (c: (typeof DE)[number]) => ({ id: c.id, examId: "e1", points: c.points, question: { type: c.type, text: c.text, correctAnswer: c.correctAnswer, meta: c.meta, choices: c.choices } });
  const luuMot = (selectedChoiceIds: string[]) => saveAnswer({ attemptId: "l1", examQuestionId: "mot", selectedChoiceIds, baseRevision: null });

  it("[MEG-16] 🔴 tự lưu: câu một đáp án nhận HAI lựa chọn ⇒ từ chối; id lạ ⇒ từ chối; kiểm theo BẢN GHIM (đề sống đã đổi id không làm hỏng lượt)", async () => {
    nen({ exam: { id: "e1", durationMinutes: 30, closeAt: null } });
    doi({ "examAnswer.findUnique": null, "examQuestion.findUnique": cauSong({ ...DE[0]!, choices: [{ id: "moi", order: 1, text: "m", isCorrect: true }] }), "examAnswer.create": hang("mot", { selectedChoiceIds: ["c1"] }) });
    expect((await luuMot(["c1", "c2"])).ok).toBe(false);
    expect((await luuMot(["khong-co"])).ok).toBe(false);
    expect((await luuMot(["moi"])).ok).toBe(false);
    expect(phepGhi()).toEqual([]);
    expect((await luuMot(["c1"])).ok).toBe(true);
  });

  it("[MEG-17] ô một / nhiều đáp án = ĐÚNG phép chuẩn hoá của ứng dụng và máy chấm; dữ liệu gửi xuống KHÔNG có đáp án", () => {
    const ca = [q("a", "MULTIPLE_CHOICE", 1, { choices: lc([1]) }), q("b", "MULTIPLE_CHOICE", 1, { choices: lc([1, 2]) }), q("c", "MULTIPLE_CHOICE", 1, { choices: lc([1]), meta: { ui: "multiple" } }), q("d", "TRUE_FALSE", 1, { choices: lc([1]).slice(0, 2) })];
    expect(ca.map((c) => cauChoWeb(c).chonMot)).toEqual([true, false, false, true]);
    const gui = JSON.stringify(ca.map(cauChoWeb));
    for (const k of ["isCorrect", "correctAnswer", "meta", "answers"]) expect(gui).not.toContain(k);
    // Hai trang: đề, hạn, kiểu xáo đều lấy BẢN GHIM trước (bằng chứng hành vi: kịch bản HTTP `http-mot-engine-mob25`, H-M25-2/5).
    for (const [p, luotDb, han] of [
      ["app/(portal)/portal/bai-thi/[examId]/page.tsx", "attempt", "deadlineMs"],
      ["app/(portal)/portal/hoc-sinh/(hoc-sinh)/bai-thi/[examId]/page.tsx", "dangLam", "han"],
    ] as const) {
      const s = readFileSync(resolve(process.cwd(), p), "utf8");
      expect(s, p).toContain(`const anh = docAnhChupDe(${luotDb}.contentSnapshot);`);
      expect(s, p).toContain("const de: CauHoiGoc[] = anh ? anh.cau : exam.examQuestions.map(");
      expect(s, p).toContain(`const ${han} = hanHieuLuc(${luotDb}, exam).getTime();`);
      expect(s, p).toContain("const xaoLuaChon = anh ? anh.xaoLuaChon : exam.shuffleChoices;");
      expect([s.split("de.map((goc) => {").length - 1, s.split("cauChoWeb(goc)").length - 1], p).toEqual([1, 1]);
    }
  });

  const CODE = q("ma", "CODE", 4, { correctAnswer: "print(1)" });
  const appBatDau = () => batDauLuot(HS, "e1", "ph1", { khoaGuiLai: "khoa-meg-bd-1" }, new Date(), async () => null);
  const deApp = () => doi({ "exam.findFirst": { ...EXAM, id: "e1", classId: "c1", openAt: null }, "examQuestion.findMany": hangSong([DE[0]!, CODE]), "examAttempt.count": 0 });

  it("[MEG-18] 🔴 lượt ĐÃ CÓ (bắt đầu trên web) có câu ứng dụng không hỗ trợ ⇒ mở được, câu đó nêu ở `cauKhongHoTro` (không biến mất như bỏ trống); LƯỢT MỚI vẫn bị từ chối, không tạo", async () => {
    deApp();
    doi({ "examAttempt.findFirst": { id: "l1", startKey: "khoa-da-co", examId: "e1", attemptNo: 1, status: "IN_PROGRESS", startedAt: new Date(), deadlineAt: SAU(), contentSnapshot: anhChup([DE[0]!, CODE]), contentHash: "h", seed: "hat", answers: [] } });
    const l = await appBatDau();
    expect([l.cauHoi.map((c) => c.id), l.cauKhongHoTro]).toEqual([["mot"], [{ cauHoiId: "ma", diem: 4 }]]);
    expect(phepGhi()).toEqual([]);
    deApp();
    doi({ "examAttempt.findFirst": null });
    await expect(appBatDau()).rejects.toMatchObject({ code: "DE_CHUA_HO_TRO" });
    expect(phepGhi()).toEqual([]);
  });

  it("[MEG-25] 🔴 ứng dụng mở tiếp lượt ghim từ WEB (chưa mang khoá) ⇒ lượt NHẬN khoá của lệnh này (gửi lại sau khi nộp không đẻ lượt mới); khoá đã thuộc lượt khác ⇒ không ghi", async () => {
    const tuWeb = { id: "l1", startKey: null, examId: "e1", attemptNo: 1, status: "IN_PROGRESS", startedAt: new Date(), deadlineAt: SAU(), contentSnapshot: anhChup([DE[0]!]), contentHash: "h", seed: "hat", answers: [] };
    deApp();
    doi({ "examAttempt.findFirst": tuWeb });
    await appBatDau();
    expect(argCua("examAttempt.update")).toEqual([{ where: { id: "l1" }, data: { startKey: "khoa-meg-bd-1" } }]);
    xoaNhatKy();
    deApp();
    doi({ "examAttempt.findFirst": tuWeb, "examAttempt.count": 1 });
    await appBatDau();
    expect(phepGhi()).toEqual([]);
  });
});

describe("[MEG] chốt điểm của người chấm", () => {
  const diem = (cauId: string, isCorrect: boolean | null, score: number | null, graderNote: string | null = null) => ({ ...hang(cauId, { textAnswer: "bài" }), isCorrect, score, graderNote });
  const deCham = (o: Record<string, unknown> = {}) => {
    const l = { id: "l1", examId: "e1", studentId: "hs1", status: "SUBMITTED", totalScore: null, passed: null, contentSnapshot: anhChup([DE[0]!, DE[4]!], { diemDat: 4 }), seed: "hat", exam: { passingScore: 9 }, answers: [diem("mot", true, 2), diem("luan", null, null)], ...o };
    doi({ "examAttempt.findUnique": (a: { select: { answers?: unknown } }) => (a.select.answers ? l : { id: "l1", studentId: "hs1", status: l.status, exam: { id: "e1", class: { teacherId: "ad1", assistantId: null, centerId: "cs1" } } }), "examQuestion.findMany": hangSong([DE[0]!, DE[4]!]), "user.findUnique": { employeeId: "nv1" } });
  };
  const loiCua = (r: { ok: boolean; error?: string }) => (r.ok ? "" : r.error);

  it("[MEG-19] 🔴 còn câu chờ mà thiếu điểm người chấm ⇒ từ chối, KHÔNG ghi, KHÔNG tự cho 0, không báo «đã chấm»", async () => {
    deCham();
    expect(loiCua(await gradeAttempt("l1"))).toContain("chờ giáo viên chấm");
    expect([phepGhi(), M.suKien]).toEqual([[], []]);
  });

  it("[MEG-20] đủ điểm ⇒ chỉ ghi CÂU CHỜ, tổng cộng từ điểm đã lưu, đạt theo ngưỡng bản ghim; khoá lượt trước khi đọc", async () => {
    deCham();
    expect((await gradeAttempt("l1", [{ examQuestionId: "luan", diem: 2.5, ghiChu: "tốt" }])).ok).toBe(true);
    expect(argCua("examAnswer.update").map((a) => [a.where.id, a.data])).toEqual([["a-luan", { score: 2.5, isCorrect: false, graderNote: "tốt" }]]);
    expect(argCua("examAttempt.update")[0].data).toMatchObject({ status: "GRADED", totalScore: 4.5, passed: true });
    expect(M.suKien).toHaveLength(1);
    const t = [viTri(/pg_advisory_xact_lock.*thi-luot:l1/), viTri(/"ExamAttempt".*FOR UPDATE/), viTri(/^examAnswer\.update$/)];
    expect(t.every((v, i) => v >= 0 && (i === 0 || v > t[i - 1]!)), String(t)).toBe(true);
  });

  it.each([
    ["sửa điểm câu máy đã chấm", [{ examQuestionId: "mot", diem: 0 }, { examQuestionId: "luan", diem: 1 }]],
    ["điểm vượt trần câu", [{ examQuestionId: "luan", diem: 3.5 }]],
    ["một câu hai lần", [{ examQuestionId: "luan", diem: 1 }, { examQuestionId: "luan", diem: 2 }]],
    ["điểm âm", [{ examQuestionId: "luan", diem: -1 }]],
  ])("[MEG-21] 🔴 %s ⇒ từ chối, không ghi", async (_t, d) => {
    deCham();
    expect((await gradeAttempt("l1", d)).ok).toBe(false);
    expect(phepGhi()).toEqual([]);
  });

  it("[MEG-22] 🔴 lượt ĐÃ CHẤM: bấm lại KHÔNG chấm lại trên đề sống, tổng số thực cũ (0.7999999999999999) không bị đổi; chỉ cộng lại khi điểm một câu đã được người chấm sửa", async () => {
    deCham({ status: "GRADED", totalScore: 0.7999999999999999, passed: false, answers: [diem("mot", true, 0.7), diem("luan", true, 0.1)] });
    expect((await gradeAttempt("l1")).ok).toBe(true);
    expect([phepGhi(), M.suKien]).toEqual([[], []]);
    expect((await gradeAttempt("l1", [{ examQuestionId: "luan", diem: 3 }])).ok).toBe(false);
    expect(phepGhi()).toEqual([]);
    deCham({ status: "GRADED", totalScore: 2, passed: false, answers: [diem("mot", true, 2), diem("luan", true, 3)] });
    expect((await gradeAttempt("l1")).ok).toBe(true);
    expect([phepGhi(), argCua("examAttempt.update")[0].data.totalScore]).toEqual([["examAttempt.update"], 5]);
  });

  it("[MEG-23] không có quyền chấm lớp này / lượt đang làm ⇒ từ chối trước khi khoá", async () => {
    deCham();
    M.quyenChamLop.co = false;
    expect((await gradeAttempt("l1")).ok).toBe(false);
    M.quyenChamLop.co = true;
    deCham({ status: "IN_PROGRESS" });
    expect((await gradeAttempt("l1")).ok).toBe(false);
    expect([M.nhatKy.filter((x) => x.startsWith("sql:")), phepGhi()]).toEqual([[], []]);
  });

  it("[MEG-27] 🔴 câu CÒN CHỜ đã bị gỡ khỏi đề, không có dòng ⇒ KHÔNG chốt (không lặng lẽ cho 0), màn chấm báo lỗi; câu trả lời ngắn (dạng ai cũng làm được) bỏ trống bị gỡ thì vẫn chốt được; câu cấu trúc bỏ trống bị gỡ thì KHÔNG (MOBILE-32)", async () => {
    const DE3 = [DE[0]!, DE[2]!, DE[4]!];
    const goBo = (o: Record<string, unknown>, conLai: string[], de = DE3) => {
      deCham({ contentSnapshot: anhChup(de, { diemDat: 4 }), ...o });
      doi({ "examQuestion.findMany": hangSong(de.filter((c) => conLai.includes(c.id))) });
    };
    // Câu điền khuyết (bỏ trống, lượt chỉ web) đã bị gỡ.
    goBo({ answers: [diem("mot", true, 2), diem("luan", null, null)] }, ["mot", "luan"]);
    expect(loiCua(await gradeAttempt("l1", [{ examQuestionId: "luan", diem: 1 }]))).toContain("đã bị gỡ khỏi đề");
    expect(loiCua(await layCauChoCham("l1"))).toContain("đã bị gỡ khỏi đề");
    expect([phepGhi(), M.suKien]).toEqual([[], []]);
    // MOBILE-32: lượt có ứng dụng lưu một câu cũng KHÔNG xác nhận được bỏ trống câu cấu trúc ⇒ vẫn không chốt.
    xoaNhatKy();
    const luanApp = { ...diem("luan", null, null), answerData: { dang: "tu_luan", vanBan: "bài" } };
    goBo({ answers: [{ ...hangAppMot(), isCorrect: true, score: 2, graderNote: null }, luanApp] }, ["mot", "luan"]);
    expect(loiCua(await gradeAttempt("l1", [{ examQuestionId: "luan", diem: 1 }]))).toContain("đã bị gỡ khỏi đề");
    expect(phepGhi()).toEqual([]);
    // Câu trả lời ngắn bỏ trống (dạng ai cũng trả lời được = 0 điểm xác nhận) bị gỡ thì vẫn chốt được.
    xoaNhatKy();
    goBo({ answers: [{ ...hangAppMot(), isCorrect: true, score: 2, graderNote: null }, luanApp] }, ["mot", "luan"], [DE[0]!, DE[1]!, DE[4]!]);
    expect((await gradeAttempt("l1", [{ examQuestionId: "luan", diem: 1 }])).ok).toBe(true);
    expect(argCua("examAttempt.update")[0].data).toMatchObject({ status: "GRADED", totalScore: 3 });
  });

  it("[MEG-28] 🔴 gỡ câu khỏi đề: còn lượt đang làm / chờ chấm đã ghim câu đó ⇒ từ chối trước mọi phép ghi; lượt không ghim câu đó thì gỡ được", async () => {
    const nenGo = (mo: unknown[]) => {
      xoaNhatKy();
      doi({ "examQuestion.findUnique": { examId: "e1", order: 5 }, "exam.findUnique": { class: { centerId: "cs1" } }, "examAttempt.findMany": mo, "examQuestion.findMany": [] });
    };
    nenGo([{ contentSnapshot: anhChup([DE[0]!, DE[2]!]) }]);
    expect(loiCua(await removeQuestionFromExam("khuyet"))).toContain("còn 1 lượt thi đang làm hoặc chờ chấm");
    expect(phepGhi()).toEqual([]);
    expect(argCua("examAttempt.findMany")[0].where).toEqual({ examId: "e1", status: { in: ["IN_PROGRESS", "SUBMITTED"] } });
    nenGo([{ contentSnapshot: anhChup([DE[0]!]) }, { contentSnapshot: null }]);
    expect((await removeQuestionFromExam("khuyet")).ok).toBe(true);
    expect(phepGhi()).toEqual(["examQuestion.delete"]);
  });

  it("[MEG-29] 🔴 hộp chấm: tệp học viên nộp mở bằng URL ký NGẮN HẠN, chỉ sau cổng quyền chấm; chỉ vé đúng học viên + lượt + câu; không lộ khoá kho; câu cấu trúc đọc bằng chữ + đáp án của lượt", async () => {
    const video = q("phim", "VIDEO", 3);
    const hinh = q("hinh", "HOTSPOT", 1, { meta: { image: { url: "private:exam-img/a.png", w: 4, h: 3 }, regions: [{ shape: "rect", x: 0.1, y: 0.1, w: 0.2, h: 0.2 }] } });
    const de = [video, hinh, DE[2]!];
    const nenCham = () => {
      deCham({ contentSnapshot: anhChup(de), answers: [{ ...hang("phim", { answerData: { dang: "nop_san_pham", tepIds: ["ve1", "ve-cau-khac"] } }), isCorrect: null, score: null, graderNote: null }, diem("khuyet", null, null)] });
      doi({ "examQuestion.findMany": hangSong(de), "mobileUpload.findMany": [{ id: "ve1", examQuestionId: "phim", fileName: "san-pham.mp4", storageKey: "mobile/bi-mat-1" }, { id: "ve-cau-khac", examQuestionId: "hinh", fileName: "cau-khac.mp4", storageKey: "mobile/bi-mat-2" }] });
    };
    nenCham();
    M.quyenChamLop.co = false;
    expect((await layCauChoCham("l1")).ok).toBe(false);
    expect(M.nhatKy.filter((x) => x.startsWith("ky:") || x.startsWith("mobileUpload"))).toEqual([]);
    M.quyenChamLop.co = true;
    nenCham();
    const r = await layCauChoCham("l1");
    if (!r.ok) throw new Error(r.error);
    expect(r.data!.map((c) => [c.examQuestionId, c.lienKet])).toEqual([
      ["phim", [{ nhan: "Tệp học viên nộp: san-pham.mp4", url: "https://ky.test/tep/san-pham.mp4" }]],
      ["hinh", [{ nhan: "Ảnh của câu chọn trên hình", url: "https://ky.test/anh/a.png" }]],
      ["khuyet", []],
    ]);
    expect(r.data!.map((c) => [c.traLoi, c.dapAn])).toEqual([["Tệp đã nộp trên ứng dụng: san-pham.mp4, (không rõ tên)", null], ["(không có câu trả lời)", "Vùng 1: chữ nhật, góc trên trái (10%; 10%), rộng 20%, cao 20%"], ["bài", "Chỗ trống 1: bốn"]]);
    expect(M.nhatKy.filter((x) => x.startsWith("ky:"))).toEqual(["ky:mobile/bi-mat-1:300"]);
    expect(JSON.stringify(r)).not.toMatch(/bi-mat|storageKey|private:exam-img/);
    expect(argCua("mobileUpload.findMany")[0].where).toEqual({ id: { in: ["ve1", "ve-cau-khac"] }, studentId: "hs1", attemptId: "l1", purpose: "EXAM_ANSWER", status: { in: ["UPLOADED", "ATTACHED"] } });
  });

  it("[MEG-24] chấm tay MỘT câu cho 0 điểm không kèm kết luận ⇒ câu HẾT chờ (`isCorrect:false`), không bị đọc lại là «chưa chấm»", async () => {
    doi({ "examAnswer.findUnique": { examQuestion: { points: 4 }, attemptId: "l1", attempt: { status: "SUBMITTED", exam: { class: { teacherId: "ad1", assistantId: null, centerId: "cs1" } } } } });
    expect((await manualGradeAnswer({ examAnswerId: "x", isCorrect: null, score: 0 })).ok).toBe(true);
    expect(argCua("examAnswer.update")[0].data).toMatchObject({ isCorrect: false, score: 0 });
  });

});
