import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * [TVN-W] MOBILE-11 — DÂY NỐI của các cổng toàn vẹn, chạy trong `test:unit` (CI gương) với DB GIẢ ghi lại từng lời gọi theo thứ tự.
 * Bộ chạy Postgres thật (`tests/mobile-api/toan-ven-bai-nop.spec.ts`, `online-san-pham.spec.ts`) KHÔNG nằm trong CI gương: không có tệp này thì gỡ lời gọi cổng khỏi dịch vụ
 * vẫn xanh trên CI dù hàm thuần còn nguyên. Mỗi ca khẳng định cả mã lỗi LẪN «không phép ghi nào chạy», hoặc thứ tự khoá → đọc.
 */
const M = vi.hoisted(() => {
  const nhatKy: string[] = [];
  const traVe = new Map<string, unknown>();
  const goi = (ten: string, arg: unknown) => {
    nhatKy.push(ten);
    const v = traVe.get(ten);
    return Promise.resolve().then(() => (typeof v === "function" ? (v as (a: unknown) => unknown)(arg) : v));
  };
  const sql = (s: TemplateStringsArray) => {
    nhatKy.push(`sql:${s.join("?")}`);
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
  return { nhatKy, traVe, db, nopBai: vi.fn(), nopSanPham: vi.fn(), luuNhap: vi.fn(), ketQua: vi.fn(), docTrangThai: vi.fn(), kho: { dau: vi.fn(), xoa: vi.fn(async () => undefined), docByteDau: vi.fn(), kyPut: vi.fn(async () => ({ url: "u", headers: {} })) } };
});

vi.mock("@/lib/db", () => ({ db: M.db }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true, remaining: 1, resetAt: Date.now() + 1000 }) }));
vi.mock("@/lib/portal/muc-tam-an", () => ({ mucBaiTapBaiThiDangHien: () => true }));
vi.mock("@/lib/lms/exam-access", () => ({ markHomeworkAfterAttempt: async () => undefined, studentCanAccessExam: async () => true }));
vi.mock("./kho-tep-rieng", async (goc) => ({ ...(await goc<typeof import("./kho-tep-rieng")>()), layKhoTepRieng: () => M.kho }));
vi.mock("./dich-vu/hoc-tap", () => ({ batNeuTat: () => undefined }));
vi.mock("@/lib/flags", async (goc) => ({ ...(await goc<typeof import("@/lib/flags")>()), isElearningOnlineEnabled: () => true }));
vi.mock("@/lib/elearning-online/danh-gia-db", async (goc) => ({ ...(await goc<typeof import("@/lib/elearning-online/danh-gia-db")>()), nopBai: M.nopBai, docKetQuaCacLuot: M.ketQua }));
vi.mock("@/lib/elearning-online/luot-nhap-db", async (goc) => ({ ...(await goc<typeof import("@/lib/elearning-online/luot-nhap-db")>()), luuNhap: M.luuNhap, docTrangThaiLuot: M.docTrangThai }));
vi.mock("@/lib/elearning-online/gian-doan-db", async (goc) => ({ ...(await goc<typeof import("@/lib/elearning-online/gian-doan-db")>()), docLuotConLai: async () => ({ daDung: 1, luotThayTheDangCho: 0 }) }));
vi.mock("@/lib/elearning-online/san-pham-db", () => ({ nopSanPham: M.nopSanPham, lamSachTraLoiSanPham: vi.fn(), sanPhamKhongHieuLuc: vi.fn(), diemSanPhamCuaLuot: vi.fn() }));
vi.mock("@/lib/elearning-online/hoc-tap", async (goc) => ({ ...(await goc<typeof import("@/lib/elearning-online/hoc-tap")>()), kiemTraTruyCapChoPhuHuynh: async () => ({ ok: true }) }));

import { luuTraLoi, nopLuot } from "./dich-vu/bai-thi-luot";
import { nopBaiTap, trangThaiBaiNop } from "./dich-vu/hoc-tap-nop";
import { docLuotOnline, ketQuaCacLuotOnline, luuNhapTheoCauLoi, nopBaiOnline } from "./dich-vu/online-hoc";
import { chuoiBaiLam } from "@/lib/elearning-online/toan-ven-nop";
import { dangKyBaiNopSanPham } from "./dich-vu/online-san-pham";
import { xinVe } from "./dich-vu/tai-len";
import { khoaDoiTuong } from "./kho-tep-rieng";
import type { MaHocVienDaKiem } from "./so-huu";
import { revisionBaiNop, revisionLuot } from "./toan-ven-bai-nop";

const HS = "hs1" as MaHocVienDaKiem;
const now = new Date("2026-11-29T05:00:00Z");
const GHI = /\.(create|createMany|update|updateMany|upsert|delete|deleteMany)$/;
const phepGhi = () => M.nhatKy.filter((x) => GHI.test(x));
const loi = async (p: Promise<unknown>) => p.then(() => "KHONG_NEM", (e: { code?: string; status?: number }) => `${e.status} ${e.code}`);
const viTri = (re: RegExp) => M.nhatKy.findIndex((x) => re.test(x));
const dat = (o: Record<string, unknown>) => Object.entries(o).forEach(([k, v]) => M.traVe.set(k, v));

beforeEach(() => {
  M.nhatKy.length = 0;
  M.traVe.clear();
  M.nopBai.mockReset();
  M.nopSanPham.mockReset();
  M.luuNhap.mockReset();
  M.docTrangThai.mockReset();
  M.nopBai.mockReset();
  M.ketQua.mockReset();
  M.kho.dau.mockReset();
  M.kho.xoa.mockClear();
});

const BAI = { id: "bn1", status: "SUBMITTED", textAnswer: "bản đang lưu", submittedAt: now, files: [], answers: [] };
const nenBaiTap = (cu: unknown) =>
  dat({
    "assignment.findUnique": { id: "a1", classId: "l1", status: "PUBLISHED", dueAt: null, lateUntil: null, allowText: true, allowFile: true, requireVideo: false },
    "enrollment.findFirst": { id: "e" },
    "assignmentSubmission.findUnique": cu,
  });
const nopBt = (than: Record<string, unknown>) => nopBaiTap(HS, "a1", "ph", { khoaGuiLai: "khoa-00001", ...than } as never, now);

describe("[TVN-W] bài tập", () => {
  it("[TVN-W-01] 🔴 cùng khoá + bài đã sửa ⇒ 409 IDEMPOTENCY_CONFLICT, không ghi gì", async () => {
    nenBaiTap(BAI);
    dat({ "assignmentSubmissionVersion.findUnique": { versionNo: 1, status: "SUBMITTED", submittedAt: now, textAnswer: "bản đang lưu", filesJson: [] } });
    expect(await loi(nopBt({ vanBan: "bản đã sửa" }))).toBe("409 IDEMPOTENCY_CONFLICT");
    expect(phepGhi()).toEqual([]);
  });

  it("[TVN-W-02] 🔴 đè bài đang lưu thiếu / sai baseRevision ⇒ 409, không ghi gì", async () => {
    nenBaiTap(BAI);
    expect(await loi(nopBt({ vanBan: "mới" }))).toBe("409 BASE_REVISION_REQUIRED");
    expect(await loi(nopBt({ vanBan: "mới", baseRevision: "r1-cu" }))).toBe("409 REVISION_CONFLICT");
    expect(phepGhi()).toEqual([]);
  });

  it("[TVN-W-03] 🔴 khoá DÒNG bài nộp (web không xin khoá tư vấn) trước khi đọc bản đem so", async () => {
    nenBaiTap(BAI);
    await loi(nopBt({ vanBan: "mới" }));
    const khoa = viTri(/^sql:SELECT "id" FROM "AssignmentSubmission" .* FOR UPDATE$/);
    expect(khoa).toBeGreaterThan(-1);
    expect(khoa).toBeLessThan(viTri(/^assignmentSubmission\.findUnique$/));
  });

  it("[TVN-W-04] 🔴 bản đầu tiên dùng create (không upsert); đụng khoá duy nhất ⇒ REVISION_CONFLICT thay vì đè", async () => {
    nenBaiTap(null);
    dat({ "assignmentSubmission.create": () => { throw Object.assign(new Error("trung"), { code: "P2002" }); } });
    expect(await loi(nopBt({ vanBan: "bản app" }))).toBe("409 REVISION_CONFLICT");
    expect(phepGhi()).toEqual(["assignmentSubmission.create"]);
  });

  it("[TVN-W-05] base đúng ⇒ đi tới phép ghi (đối chứng dương: cổng không chặn nhầm)", async () => {
    nenBaiTap(BAI);
    dat({ "assignmentSubmission.update": { id: "bn1" }, "assignmentSubmissionVersion.aggregate": { _max: { versionNo: 1 } } });
    const r = await nopBt({ vanBan: "mới", baseRevision: revisionBaiNop(BAI as never) });
    expect(r).toMatchObject({ trungLap: false, phienBan: 2 });
    expect(phepGhi()).toEqual(["assignmentSubmission.update", "assignmentSubmissionVersion.create"]);
  });
});

describe("[TVN-W] đọc trạng thái bài tập — cổng quyền", () => {
  /** Ghi danh giả khớp `where` NHƯ DB: chỉ đúng (học viên, lớp của bài) mới thấy. */
  const ghiDanh = (hocVien: string, lop: string) => (a: { where: { studentId: string; classId: string } }) => (a.where.studentId === hocVien && a.where.classId === lop ? { id: "e" } : null);
  const doc = () => trangThaiBaiNop(HS, "a1", "khoa-00001");
  const docBai = () => M.nhatKy.filter((x) => x.startsWith("assignmentSubmission"));

  it("[TVN-W-15] 🔴 bài NHÁP / LƯU TRỮ / không tồn tại, hoặc học viên không còn ghi danh lớp của bài ⇒ 404, KHÔNG đọc bài nộp; đối chứng dương: bài đã đăng + đang ghi danh đọc được", async () => {
    for (const status of ["DRAFT", "ARCHIVED"]) {
      nenBaiTap(BAI);
      dat({ "assignment.findUnique": { id: "a1", classId: "l1", status } });
      expect(await loi(doc()), status).toBe("404 NOT_FOUND");
    }
    nenBaiTap(BAI);
    dat({ "assignment.findUnique": null });
    expect(await loi(doc())).toBe("404 NOT_FOUND");
    for (const [hv, lop] of [["hs1", "lop-khac"], ["hs-khac", "l1"]] as const) {
      nenBaiTap(BAI);
      dat({ "enrollment.findFirst": ghiDanh(hv, lop) });
      expect(await loi(doc()), `${hv}/${lop}`).toBe("404 NOT_FOUND");
    }
    expect(docBai()).toEqual([]);
    nenBaiTap(BAI);
    dat({ "enrollment.findFirst": ghiDanh("hs1", "l1") });
    expect(await doc()).toMatchObject({ trangThai: "DA_NOP", noiDung: { vanBan: "bản đang lưu" } });
    expect(docBai().length).toBeGreaterThan(0);
  });
});

const CAU = { id: "cau1", type: "ESSAY", text: "Đề", imageUrl: null, correctAnswer: null, meta: null, choices: [], points: 4 };
const LUOT = { id: "l1", examId: "e1", status: "IN_PROGRESS", submittedAt: null, deadlineAt: new Date(now.getTime() + 600_000), contentHash: "h1", seed: "s", contentSnapshot: { v: 1, diemDat: 1, cau: [CAU] } };
const hang = { id: "ans1", examQuestionId: "cau1", answerData: { dang: "tu_luan", vanBan: "bản đang lưu" }, selectedChoiceIds: [], textAnswer: "bản đang lưu", answerSeq: 2 };
const luu = (than: Record<string, unknown>) => luuTraLoi(HS, "l1", "ph", { phienBanDe: "h1", cauHoiId: "cau1", ...than } as never, now);

describe("[TVN-W] lượt thi", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 32 ? process.env.AUTH_SECRET : "ci-build-only-secret-do-not-use-in-prod-32chars";
  });

  it("[TVN-W-06] 🔴 lưu câu: cùng số khác nội dung / số cũ / đè thiếu base ⇒ 409, không ghi gì; khoá dòng trước khi đọc", async () => {
    dat({ "examAttempt.findFirst": LUOT, "examAnswer.findUnique": hang });
    expect(await loi(luu({ traLoi: { dang: "tu_luan", vanBan: "khác" }, thuTuGhi: 2 }))).toBe("409 IDEMPOTENCY_CONFLICT");
    expect(await loi(luu({ traLoi: { dang: "tu_luan", vanBan: "khác" }, thuTuGhi: 1 }))).toBe("409 REVISION_CONFLICT");
    expect(await loi(luu({ traLoi: { dang: "tu_luan", vanBan: "khác" }, thuTuGhi: 3 }))).toBe("409 BASE_REVISION_REQUIRED");
    expect(phepGhi()).toEqual([]);
    const khoa = viTri(/^sql:SELECT "id" FROM "ExamAnswer" .* FOR UPDATE$/);
    expect(khoa).toBeGreaterThan(-1);
    expect(khoa).toBeLessThan(viTri(/^examAnswer\.findUnique$/));
  });

  it("[TVN-W-07] gửi lại đúng nội dung SAU khi lượt đã nộp ⇒ kết quả cũ (boQua), không ghi", async () => {
    dat({ "examAttempt.findFirst": { ...LUOT, status: "SUBMITTED" }, "examAnswer.findUnique": hang });
    expect(await luu({ traLoi: { vanBan: "bản đang lưu", dang: "tu_luan" }, thuTuGhi: 2 })).toMatchObject({ boQua: true, thuTuGhiDaLuu: 2 });
    expect(phepGhi()).toEqual([]);
  });

  const nop = (than: Record<string, unknown> = {}) => nopLuot(HS, "l1", "ph", { phienBanDe: "h1", khoaGuiLai: "nop-000001", ...than } as never, now);

  it("[TVN-W-08] 🔴 nộp lượt: base cũ ⇒ REVISION_CONFLICT, không chấm; kiểm sở hữu → khoá câu → khoá lượt (đúng thứ tự bảng của web, tránh khoá chết) rồi mới ĐỌC LẠI dưới khoá", async () => {
    dat({ "examAttempt.count": 1, "examAttempt.findFirst": { ...LUOT, answers: [hang] } });
    expect(await loi(nop({ baseRevision: "t1-cu" }))).toBe("409 REVISION_CONFLICT");
    expect(phepGhi()).toEqual([]);
    const soHuu = viTri(/^examAttempt\.count$/);
    const cau = viTri(/^sql:SELECT "id" FROM "ExamAnswer" .* FOR UPDATE$/);
    const luot = viTri(/^sql:SELECT "id" FROM "ExamAttempt" .* FOR UPDATE$/);
    expect(soHuu).toBeGreaterThan(-1);
    expect(cau).toBeGreaterThan(soHuu);
    expect(luot).toBeGreaterThan(cau);
    expect(viTri(/^examAttempt\.findFirst$/)).toBeGreaterThan(luot);
  });

  it("[TVN-W-18] 🔴 nộp lượt: khoá nhiều dòng câu theo THỨ TỰ ỔN ĐỊNH (`ORDER BY \"id\"` trước `FOR UPDATE`)", async () => {
    dat({ "examAttempt.count": 1, "examAttempt.findFirst": { ...LUOT, answers: [hang] } });
    await loi(nop({ baseRevision: "t1-cu" }));
    expect(viTri(/^sql:SELECT "id" FROM "ExamAnswer" WHERE "attemptId" = \? ORDER BY "id" FOR UPDATE$/)).toBeGreaterThan(-1);
  });

  it("[TVN-W-19] 🔴 nộp lượt KHÔNG PHẢI của mình ⇒ 404 mà chưa khoá một dòng nào", async () => {
    // Sổ lượt giả khớp `where` NHƯ DB: lượt `l1` là của học viên khác.
    const tra = (a: { where: { id: string; studentId: string } }) => (a.where.id === "l1" && a.where.studentId === "hs-khac" ? 1 : 0);
    dat({ "examAttempt.count": tra, "examAttempt.findFirst": null });
    expect(await loi(nop())).toBe("404 NOT_FOUND");
    expect(M.nhatKy.filter((x) => x.includes("FOR UPDATE"))).toEqual([]);
    expect(phepGhi()).toEqual([]);
  });

  it("[TVN-W-09] 🔴 nộp lần hai với bản khác bản đã chấm / đề khác ⇒ IDEMPOTENCY_CONFLICT; đúng bản ⇒ kết quả cũ", async () => {
    dat({ "examAttempt.count": 1, "examAttempt.findFirst": { ...LUOT, status: "GRADED", submittedAt: now, answers: [hang] } });
    expect(await loi(nop({ baseRevision: "t1-cu" }))).toBe("409 IDEMPOTENCY_CONFLICT");
    expect(await loi(nop({ phienBanDe: "de-khac" }))).toBe("409 IDEMPOTENCY_CONFLICT");
    expect(await nop({ baseRevision: revisionLuot([hang]) })).toMatchObject({ trungLap: true, revision: revisionLuot([hang]) });
    expect(phepGhi()).toEqual([]);
  });
});

describe("[TVN-W] vé tải lên", () => {
  it("[TVN-W-10] 🔴 cùng khoaGuiLai đổi ĐUÔI tệp ⇒ tra vé theo phần khoá không đuôi, 409, không cấp vé thứ hai", async () => {
    // Sổ vé giả khớp `where.storageKey` NHƯ DB: chuỗi = bằng đúng, `{startsWith}` = tiền tố. Tra bằng khoá có đuôi thì KHÔNG thấy vé đuôi khác (và sẽ cấp vé thứ hai).
    const khoaCu = khoaDoiTuong({ parentUserId: "ph", studentId: HS, khoaGuiLai: "ve-0000001", mucDich: "bai_nop", phamVi: "a1", duoi: ".jpg" });
    const veCu = { id: "ve1", studentId: HS, parentUserId: "ph", status: "ISSUED", storageKey: khoaCu, fileName: "bai.jpg", declaredMime: "image/jpeg", declaredSize: 100, expiresAt: new Date(now.getTime() + 60_000) };
    const tra = (a: { where: { storageKey: string | { startsWith: string } } }) => {
      const k = a.where.storageKey;
      return (typeof k === "string" ? khoaCu === k : khoaCu.startsWith(k.startsWith)) ? veCu : null;
    };
    dat({
      "enrollment.findMany": [{ classId: "l1" }],
      "assignment.findFirst": { id: "a1", status: "PUBLISHED", dueAt: null, lateUntil: null, allowFile: true },
      "mobileUpload.findFirst": tra,
      "mobileUpload.findUnique": tra,
      "mobileUpload.count": 0,
      "mobileUpload.create": { ...veCu, id: "ve2" },
    });
    const xin = (tenTep: string, loaiMime: string) => xinVe(HS, "ph", { mucDich: "bai_nop", khoaGuiLai: "ve-0000001", baiTapId: "a1", tenTep, loaiMime, kichThuoc: 100 }, now);
    expect(await loi(xin("bai.png", "image/png"))).toBe("409 IDEMPOTENCY_CONFLICT");
    expect(await loi(xin("khac.jpg", "image/jpeg"))).toBe("409 IDEMPOTENCY_CONFLICT");
    expect(phepGhi()).toEqual([]);
    expect(await xin("bai.jpg", "image/jpeg")).toMatchObject({ tepId: "ve1" });
  });
});

const NGUOI = { userId: "ph", hocSinhId: "hs1" } as never;
const THAM = { parentUserId: "ph", studentId: "hs1", courseId: "c", lessonStableId: "l", attemptId: "at", now };
const YEU_CAU = { requestId: "rq-000001", items: [{ questionId: "so", answer: 5, baseRevision: 0 }] };
const TRAN = { toiDaYeuCauMoiPhut: 90, cuaSoGiay: 60, toiDaCauMoiYeuCau: 50 };
const daLuuNhap = (chuoiNhapDangLuu: string) => ({ ok: true, replayed: false, trangThai: "IN_PROGRESS", serverNow: now.toISOString(), hetGioLuc: null, giayConLai: null, draftRevision: 1, draftRevisionHienTai: 1, cauDaBiThayThe: [], items: [{ questionId: "so", ketQua: "SAVED", revision: 1, savedAt: now.toISOString() }], chuoiNhapDangLuu });
const daNop = (chuoiBaiDaChot: string) => ({ ok: true, daNopTruocDo: false, trangThai: "GRADED", ketQua: {}, vuaCapChungNhan: false, chungNhan: null, chuoiBaiDaChot });

describe("[TVN-W] adapter Online", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 32 ? process.env.AUTH_SECRET : "ci-build-only-secret-do-not-use-in-prod-32chars";
  });

  it("[TVN-W-14] 🔴 dấu bài làm: dấu nhận lúc LƯU NHÁP = `dauBaiNop` của dòng lượt đã chốt cùng bài (đường còn mở khi cổng bài đóng); bài khác / lượt khác ⇒ dấu khác; chưa chốt ⇒ null; không lộ nội dung", async () => {
    const snapshotJson = { cau: [{ id: "so", type: "NUMERIC", options: [] }, { id: "chu", type: "SHORT_TEXT", options: [] }] };
    dat({ "onlAttempt.findFirst": { snapshotJson }, "onlAttemptDraft.findMany": [{ questionId: "chu", answerJson: "Hà Nội" }, { questionId: "so", answerJson: 5 }] });
    M.luuNhap.mockResolvedValue(daLuuNhap(chuoiBaiLam(snapshotJson as never, { chu: "Hà Nội", so: 5 })));
    const luu = await luuNhapTheoCauLoi(THAM, YEU_CAU, TRAN);
    expect(luu.dauBaiNhap).toMatch(/^b1-[0-9a-f]{32}$/);
    const dong = (o: Record<string, unknown>) => ({ id: "at", number: 1, assessmentId: "d", entitlementId: "q", finalizeReason: "SUBMIT", status: "GRADED", snapshotJson, answersJson: { so: "5", chu: "Hà Nội" }, interruption: null, ...o });
    M.ketQua.mockResolvedValue({ ok: true, luot: [{ soLuot: 1, trangThai: "GRADED", nopLuc: now, ketQua: { scorePercent: 100 } }] });
    const dauKetQua = async (o: Record<string, unknown> = {}) => {
      dat({ "onlAttempt.findMany": [dong(o)] });
      return (await ketQuaCacLuotOnline(HS, NGUOI, "c", "l", now)).muc[0]!;
    };
    const m = await dauKetQua();
    expect(m.dauBaiNop).toBe(luu.dauBaiNhap);
    expect(JSON.stringify(m)).not.toContain("Hà Nội");
    expect((await dauKetQua({ answersJson: { so: "5", chu: "Huế" } })).dauBaiNop).not.toBe(luu.dauBaiNhap);
    expect((await dauKetQua({ id: "at-khac" })).dauBaiNop).not.toBe(luu.dauBaiNhap);
    expect((await dauKetQua({ status: "IN_PROGRESS" })).dauBaiNop).toBeNull();
    // BĂM CÓ KHOÁ: cùng bài, khoá máy chủ khác ⇒ dấu khác (người chỉ thấy dấu không thử ngược được tổ hợp đáp án)
    const cu = process.env.AUTH_SECRET;
    const cuNext = process.env.NEXTAUTH_SECRET;
    process.env.AUTH_SECRET = process.env.NEXTAUTH_SECRET = "mot-khoa-khac-chi-dung-trong-kiem-thu-0123456789";
    try {
      expect((await dauKetQua()).dauBaiNop).not.toBe(luu.dauBaiNhap);
    } finally {
      process.env.AUTH_SECRET = cu;
      if (cuNext === undefined) delete process.env.NEXTAUTH_SECRET;
      else process.env.NEXTAUTH_SECRET = cuNext;
    }
  });

  it("[TVN-W-16] 🔴 thiếu / yếu khoá ký ⇒ ném TRƯỚC mọi phép ghi: không gọi lõi, không chạm DB (lưu nháp · nộp lượt · đọc `draft` — đọc này có thể chốt lười); `status` không cần khoá", async () => {
    const cu = { a: process.env.AUTH_SECRET, n: process.env.NEXTAUTH_SECRET };
    const dsKhoa: (string | undefined)[] = [undefined, "ngan-hon-32-ky-tu"];
    try {
      for (const khoa of dsKhoa) {
        delete process.env.NEXTAUTH_SECRET;
        if (khoa === undefined) delete process.env.AUTH_SECRET;
        else process.env.AUTH_SECRET = khoa;
        // lõi giả SẼ ghi được — nếu adapter gọi tới thì phép ghi coi như đã commit trước khi lỗi ký
        M.nopBai.mockResolvedValue(daNop("{}"));
        M.luuNhap.mockResolvedValue(daLuuNhap("{}"));
        M.docTrangThai.mockResolvedValue({ ok: false, ma: "LUOT_KHONG_TON_TAI", thongBao: "x" });
        dat({ "onlAttempt.findFirst": { snapshotJson: { cau: [{ id: "so", type: "NUMERIC", options: [] }] } } });
        const viec: [string, () => Promise<unknown>][] = [
          ["nộp lượt", () => nopBaiOnline(HS, NGUOI, "c", "l", "at", { traLoi: {} }, now)],
          ["lưu nháp", () => luuNhapTheoCauLoi(THAM, YEU_CAU, TRAN)],
          ["lưu nháp không câu nào hợp lệ", () => luuNhapTheoCauLoi(THAM, { requestId: "rq-000002", items: [{ questionId: "la", answer: 1, baseRevision: 0 }] }, TRAN)],
          ["đọc draft", () => docLuotOnline(THAM, "day-du")],
        ];
        for (const [ten, f] of viec) await expect(f(), ten).rejects.toThrow(/signing secret/);
        expect([M.nopBai.mock.calls.length, M.luuNhap.mock.calls.length, M.docTrangThai.mock.calls.length]).toEqual([0, 0, 0]);
        expect(M.nhatKy).toEqual([]);
      }
      await expect(docLuotOnline(THAM, "trang-thai")).rejects.toMatchObject({ code: "LUOT_KHONG_TON_TAI" });
      expect(M.docTrangThai).toHaveBeenCalledTimes(1);
    } finally {
      process.env.AUTH_SECRET = cu.a;
      if (cu.a === undefined) delete process.env.AUTH_SECRET;
      if (cu.n === undefined) delete process.env.NEXTAUTH_SECRET;
      else process.env.NEXTAUTH_SECRET = cu.n;
    }
  });

  it("[TVN-W-17] 🔴 dấu chỉ băm bộ nháp / bài mà LÕI đọc trong giao dịch: adapter không đọc lại sau commit (DB lúc này đã là bản của máy khác)", async () => {
    const snapshotJson = { cau: [{ id: "so", type: "NUMERIC", options: [] }] };
    const chuoi = (so: number) => chuoiBaiLam(snapshotJson as never, { so });
    // DB «sau commit» đã mang bản của máy khác (9)
    dat({ "onlAttempt.findFirst": { snapshotJson }, "onlAttemptDraft.findMany": [{ questionId: "so", answerJson: 9 }], "onlAttempt.findUnique": { snapshotJson, answersJson: { so: 9 } } });
    const dauCua = async (so: number) => {
      M.ketQua.mockResolvedValue({ ok: true, luot: [{ soLuot: 1, trangThai: "GRADED", nopLuc: now, ketQua: {} }] });
      dat({ "onlAttempt.findMany": [{ id: "at", number: 1, assessmentId: "d", entitlementId: "q", finalizeReason: "SUBMIT", status: "GRADED", snapshotJson, answersJson: { so }, interruption: null }] });
      return (await ketQuaCacLuotOnline(HS, NGUOI, "c", "l", now)).muc[0]!.dauBaiNop!;
    };
    const [dau5, dau9] = [await dauCua(5), await dauCua(9)];
    expect(dau5).not.toBe(dau9);
    M.nhatKy.length = 0;

    M.luuNhap.mockResolvedValue(daLuuNhap(chuoi(5)));
    expect((await luuNhapTheoCauLoi(THAM, YEU_CAU, TRAN)).dauBaiNhap).toBe(dau5);
    M.nopBai.mockResolvedValue(daNop(chuoi(5)));
    expect((await nopBaiOnline(HS, NGUOI, "c", "l", "at", { traLoi: { so: 5 } }, now)).dauBaiNop).toBe(dau5);
    expect(M.nhatKy.filter((x) => x === "onlAttemptDraft.findMany" || x === "onlAttempt.findUnique")).toEqual([]);
    // không câu nào hợp lệ ⇒ không gọi lõi ghi; dấu lấy từ bộ nháp lõi đọc trong giao dịch đọc
    M.docTrangThai.mockResolvedValue({ ok: true, luot: { trangThai: "IN_PROGRESS", serverNow: now.toISOString(), hetGioLuc: null, giayConLai: null, draftRevision: 1, nhap: [{ questionId: "so", dapAn: 5 }] } });
    expect((await luuNhapTheoCauLoi(THAM, { requestId: "rq-000003", items: [{ questionId: "la", answer: 1, baseRevision: 0 }] }, TRAN)).dauBaiNhap).toBe(dau5);
    expect(M.nhatKy.filter((x) => x === "onlAttemptDraft.findMany")).toEqual([]);
  });

  it("[TVN-W-11] 🔴 nộp lượt: baseRevision của app đi tới lõi; lỗi toàn vẹn của lõi ra 409 đúng mã", async () => {
    M.nopBai.mockResolvedValue({ ok: false, ma: "REVISION_CONFLICT", thongBao: "x", chiTiet: { draftRevision: 4 } });
    await expect(nopBaiOnline(HS, NGUOI, "c", "l", "at", { traLoi: {}, baseRevision: 3 }, now)).rejects.toMatchObject({ status: 409, code: "REVISION_CONFLICT", chiTiet: { draftRevision: 4 } });
    expect(M.nopBai.mock.calls[0]![1]).toMatchObject({ baseRevision: 3 });
  });

  const luotSp = { id: "at", status: "SUBMITTED", studentId: "hs1", lessonStableId: "l", dueAt: null, entitlement: { courseId: "c" }, snapshotJson: { cau: [{ id: "q", type: "PRODUCT", cauHinh: { accept: ["VIDEO"], maxMb: 50 } }] } };
  const KEY = "online/sp/c/hs1/at-q-1.mp4";
  const dk = (o: Record<string, unknown> = {}) => dangKyBaiNopSanPham(HS, NGUOI, "c", "l", "at", { questionId: "q", key: KEY, name: "a.mp4", mime: "video/mp4", ...o } as never, now);
  const baiSp = { id: "sp1", status: "SUBMITTED", fileName: "a.mp4", mimeType: "video/mp4", durationSec: null, sizeBytes: 64 };

  it("[TVN-W-12] 🔴 sản phẩm: gửi lại đúng khoá SAU khi lượt đã nộp ⇒ bài cũ (không DA_NOP); khai khác hoặc tệp trong kho bị tải đè ⇒ 409, KHÔNG xoá tệp", async () => {
    dat({ "onlAttempt.findUnique": luotSp, "onlSubmission.findFirst": baiSp });
    M.kho.dau.mockResolvedValue({ size: 64, contentType: "video/mp4" });
    expect(await dk()).toMatchObject({ submissionId: "sp1", daDangKyTruocDo: true, conHieuLuc: true });
    expect(await loi(dk({ name: "b.mp4" }))).toBe("409 IDEMPOTENCY_CONFLICT");
    M.kho.dau.mockResolvedValue({ size: 999, contentType: "video/mp4" });
    expect(await loi(dk())).toBe("409 IDEMPOTENCY_CONFLICT");
    expect(M.kho.xoa).not.toHaveBeenCalled();
    expect(M.nopSanPham).not.toHaveBeenCalled();
  });

  it("[TVN-W-13] 🔴 sản phẩm: khoá mới chuyển baseRevision xuống lõi; tệp sai loại chỉ bị xoá khi chưa bài nào trỏ vào khoá", async () => {
    dat({ "onlAttempt.findUnique": { ...luotSp, status: "IN_PROGRESS" }, "onlSubmission.findFirst": null, "onlSubmission.count": 1 });
    M.kho.dau.mockResolvedValue({ size: 64, contentType: "video/mp4" });
    M.kho.docByteDau.mockResolvedValue(Uint8Array.from([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70]));
    M.nopSanPham.mockResolvedValue({ ok: false, ma: "REVISION_CONFLICT", thongBao: "x", chiTiet: { banHienTai: "sp9" } });
    await expect(dk({ baseRevision: "sp0" })).rejects.toMatchObject({ status: 409, code: "REVISION_CONFLICT", chiTiet: { banHienTai: "sp9" } });
    expect(M.nopSanPham.mock.calls[0]![1]).toMatchObject({ baseRevision: "sp0" });
    M.kho.dau.mockResolvedValue({ size: 64, contentType: "image/png" });
    expect(await loi(dk())).toBe("422 TEP_KHONG_HOP_LE");
    expect(M.kho.xoa).not.toHaveBeenCalled(); // một lượt song song vừa ghi bài từ chính khoá này
    dat({ "onlSubmission.count": 0 });
    await loi(dk());
    expect(M.kho.xoa).toHaveBeenCalledWith(KEY);
  });
});
