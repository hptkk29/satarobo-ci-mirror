// @vitest-environment node
/**
 * [ONL-TV-*] MOBILE-11 (P0, 29/11/2026) — TOÀN VẸN BÀI NỘP khoá Online trên Postgres THẬT: nháp từng câu · nộp lượt · nộp sản phẩm.
 * Luật Owner: cùng khoá + cùng nội dung ⇒ kết quả cũ, không ghi trùng; cùng khoá + nội dung KHÁC ⇒ `IDEMPOTENCY_CONFLICT`; ghi đè nội dung đã lưu phải chứng minh
 * đã thấy bản đó (`baseRevision`). Khoá của từng đường: nháp = `requestId` · nộp lượt = `attemptId` · sản phẩm = khoá tệp (`fileKey`).
 * Ca đua TẤT ĐỊNH: một giao dịch ngoài giữ đúng hàng khoá mà lõi phải xin, đợi đủ số người xếp hàng (`pg_stat_activity`) rồi mới thả.
 */
import { PrismaClient, type Prisma } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "../../lib/db";
import { batDauLamBai, chamTay, nopBai } from "../../lib/elearning-online/danh-gia-db";
import { doiSoatLuotQuaHan, luuNhap } from "../../lib/elearning-online/luot-nhap-db";
import { chamSanPham, docSanPhamChoCham, nopSanPham, yeuCauNopLai } from "../../lib/elearning-online/san-pham-db";
import { chuoiBaiLam } from "../../lib/elearning-online/toan-ven-nop";
import type { SnapshotDe } from "../../lib/elearning-online/cham-diem";
import { RUN_DB_TESTS } from "../_helpers/db-gate";
import { T0, donP0, dungKhoaP0, khoaYeuCau, sau, type KhoaP0 } from "./_onl-p0-fixture";
import { tepHopLe } from "./_onl-13-fixture";

type Item = { questionId: string; answer: unknown; baseRevision: number };
const luu = (k: KhoaP0, att: string, now: Date, items: Item[], requestId: string) => luuNhap(db, { ...k.args(now), attemptId: att, yeuCau: { requestId, items } });
const bat = async (k: KhoaP0, now: Date = T0) => {
  const r = await batDauLamBai(db, k.args(now));
  if (!r.ok) throw new Error(r.thongBao);
  return r.luot.attemptId;
};
const nop = (k: KhoaP0, att: string, now: Date, traLoi: Record<string, unknown>, baseRevision?: number) => nopBai(db, { ...k.args(now), attemptId: att, traLoi, ...(baseRevision === undefined ? {} : { baseRevision }) });
const luot = (att: string) => db.onlAttempt.findUniqueOrThrow({ where: { id: att } });
const nhapCua = async (att: string) => Object.fromEntries((await db.onlAttemptDraft.findMany({ where: { attemptId: att } })).map((d) => [d.questionId, d.answerJson]));

/** Giữ khoá dòng quyền học bằng một kết nối RIÊNG, chạy `viec()` (các lời gọi sẽ xếp hàng), đợi đủ `soNguoiCho` rồi mới thả. */
async function duaSauKhoaQuyen<T>(entitlementId: string, soNguoiCho: number, viec: () => Promise<T>[]): Promise<T[]> {
  const ngoai = new PrismaClient();
  let tha!: () => void;
  const choTha = new Promise<void>((r) => (tha = r));
  let daKhoa!: () => void;
  const choKhoa = new Promise<void>((r) => (daKhoa = r));
  const giu = ngoai.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "OnlEntitlement" WHERE "id" = ${entitlementId} FOR UPDATE`;
      daKhoa();
      await choTha;
    },
    { timeout: 30_000, maxWait: 10_000 },
  );
  try {
    await choKhoa;
    const ds = viec();
    await doiSoNguoiChoKhoa(ngoai, soNguoiCho);
    tha();
    await giu;
    return await Promise.all(ds);
  } finally {
    tha();
    await giu.catch(() => undefined);
    await ngoai.$disconnect();
  }
}

async function doiSoNguoiChoKhoa(c: PrismaClient, n: number) {
  for (let i = 0; i < 400; i++) {
    const [r] = await c.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if ((r?.n ?? 0) >= n) return;
    await new Promise((res) => setTimeout(res, 25));
  }
  throw new Error(`không thấy đủ ${n} lời gọi xếp hàng sau khoá`);
}

describe.skipIf(!RUN_DB_TESTS)("[ONL-TV] toàn vẹn bài nộp Online (Postgres thật)", () => {
  beforeAll(donP0, 120_000);
  beforeEach(donP0, 120_000);
  afterAll(donP0, 120_000);

  // ── NHÁP THEO CÂU (khoá = requestId) ──
  it("[ONL-TV-01] 🔴 nháp: cùng requestId + đáp án ĐÃ SỬA ⇒ IDEMPOTENCY_CONFLICT, nháp trong DB không đổi, không thêm dòng sổ thao tác", async () => {
    const k = await dungKhoaP0();
    const att = await bat(k);
    const rid = khoaYeuCau("tv");
    expect(await luu(k, att, sau(5), [{ questionId: k.q.ngan!, answer: "bản một", baseRevision: 0 }], rid)).toMatchObject({ ok: true, replayed: false });
    expect(await luu(k, att, sau(8), [{ questionId: k.q.ngan!, answer: "bản đã sửa", baseRevision: 0 }], rid)).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
    expect(await nhapCua(att)).toEqual({ [k.q.ngan!]: "bản một" });
    expect(await db.onlAttemptDraftOp.count({ where: { attemptId: att } })).toBe(1);
    // đối chứng: đổi câu hỏi / đổi baseRevision / thêm câu dưới cùng requestId cũng là payload khác
    expect(await luu(k, att, sau(9), [{ questionId: k.q.nhapSo!, answer: "5", baseRevision: 0 }], rid)).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
    expect(await luu(k, att, sau(9), [{ questionId: k.q.ngan!, answer: "bản một", baseRevision: 1 }], rid)).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
    expect(await luu(k, att, sau(9), [{ questionId: k.q.ngan!, answer: "bản một", baseRevision: 0 }, { questionId: k.q.dungSai!, answer: true, baseRevision: 0 }], rid)).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
  });

  it("[ONL-TV-02] nháp: cùng requestId + cùng payload (đảo thứ tự câu, 5 ↔ \"5\" ở câu số) ⇒ trả kết quả cũ, không ghi lần hai", async () => {
    const k = await dungKhoaP0();
    const att = await bat(k);
    const rid = khoaYeuCau("tv");
    const items: Item[] = [{ questionId: k.q.ngan!, answer: "Hà Nội", baseRevision: 0 }, { questionId: k.q.nhapSo!, answer: 5, baseRevision: 0 }];
    await luu(k, att, sau(5), items, rid);
    const lai = await luu(k, att, sau(8), [{ questionId: k.q.nhapSo!, answer: "5", baseRevision: 0 }, items[0]!], rid);
    expect(lai).toMatchObject({ ok: true, replayed: true, draftRevision: 1, draftRevisionHienTai: 1, cauDaBiThayThe: [] });
    expect(await db.onlAttemptDraft.count({ where: { attemptId: att } })).toBe(2);
    expect((await luot(att)).draftRevision).toBe(1);
  });

  it("[ONL-TV-03] 🔴 nháp: gửi lại requestId CŨ sau khi thiết bị khác đã lưu bản mới ⇒ vẫn là kết quả cũ NHƯNG chỉ rõ câu đã bị thay + draftRevision hiện hành", async () => {
    const k = await dungKhoaP0();
    const att = await bat(k);
    const rid = khoaYeuCau("tv");
    await luu(k, att, sau(5), [{ questionId: k.q.ngan!, answer: "máy A", baseRevision: 0 }], rid);
    expect(await luu(k, att, sau(7), [{ questionId: k.q.ngan!, answer: "máy B", baseRevision: 1 }], khoaYeuCau("tv"))).toMatchObject({ ok: true, items: [{ ketQua: "SAVED", revision: 2 }] });
    expect(await luu(k, att, sau(9), [{ questionId: k.q.ngan!, answer: "máy A", baseRevision: 0 }], rid)).toMatchObject({ ok: true, replayed: true, draftRevision: 1, draftRevisionHienTai: 2, cauDaBiThayThe: [k.q.ngan!] });
    expect(await nhapCua(att)).toEqual({ [k.q.ngan!]: "máy B" });
  });

  it("[ONL-TV-04] sổ thao tác CŨ (chưa có dấu nội dung): còn đối chiếu được ⇒ cùng nội dung phát lại, khác nội dung ⇒ conflict; không đối chiếu được ⇒ conflict (đóng)", async () => {
    const k = await dungKhoaP0();
    const att = await bat(k);
    const rid = khoaYeuCau("tv");
    await luu(k, att, sau(5), [{ questionId: k.q.ngan!, answer: "cũ", baseRevision: 0 }], rid);
    const boDau = async () => {
      const op = await db.onlAttemptDraftOp.findUniqueOrThrow({ where: { attemptId_requestId: { attemptId: att, requestId: rid } } });
      const { dauYeuCau: _bo, ...con } = op.resultJson as Record<string, unknown>;
      void _bo;
      await db.onlAttemptDraftOp.update({ where: { id: op.id }, data: { resultJson: con as Prisma.InputJsonValue } });
    };
    await boDau();
    expect(await luu(k, att, sau(8), [{ questionId: k.q.ngan!, answer: "cũ", baseRevision: 0 }], rid)).toMatchObject({ ok: true, replayed: true });
    expect(await luu(k, att, sau(8), [{ questionId: k.q.ngan!, answer: "khác", baseRevision: 0 }], rid)).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
    await luu(k, att, sau(10), [{ questionId: k.q.ngan!, answer: "mới hơn", baseRevision: 1 }], khoaYeuCau("tv"));
    expect(await luu(k, att, sau(12), [{ questionId: k.q.ngan!, answer: "cũ", baseRevision: 0 }], rid)).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
  });

  // ── NỘP LƯỢT (khoá = attemptId) ──
  it("[ONL-TV-05] 🔴 nộp lượt: nộp lại với đáp án KHÁC ⇒ IDEMPOTENCY_CONFLICT, bài đã lưu không đổi; nộp lại cùng đáp án (đảo thứ tự khoá, thêm ô rỗng) ⇒ kết quả cũ", async () => {
    const k = await dungKhoaP0();
    const att = await bat(k);
    const bai = { [k.q.chonMot!]: "a", [k.q.ngan!]: "Hà Nội" };
    expect(await nop(k, att, sau(20), bai)).toMatchObject({ ok: true, daNopTruocDo: false });
    expect(await nop(k, att, sau(25), { ...bai, [k.q.ngan!]: "Huế" })).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
    expect(await nop(k, att, sau(25), { [k.q.chonMot!]: "a" })).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
    expect(await nop(k, att, sau(26), {})).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
    expect(await nop(k, att, sau(27), { [k.q.ngan!]: "Hà Nội", [k.q.dungSai!]: null, [k.q.nhapSo!]: "", [k.q.chonMot!]: "a" })).toMatchObject({ ok: true, daNopTruocDo: true });
    expect((await luot(att)).answersJson).toEqual(bai);
  });

  it("[ONL-TV-06] 🔴 nộp đè lên nháp: nội dung KHÁC nháp đã lưu mà không có baseRevision ⇒ BASE_REVISION_REQUIRED; base cũ ⇒ REVISION_CONFLICT; lượt vẫn đang làm, nháp còn nguyên", async () => {
    const k = await dungKhoaP0();
    const att = await bat(k);
    await luu(k, att, sau(5), [{ questionId: k.q.ngan!, answer: "máy A", baseRevision: 0 }], khoaYeuCau("tv")); // draftRevision 1
    await luu(k, att, sau(7), [{ questionId: k.q.ngan!, answer: "máy B mới hơn", baseRevision: 1 }], khoaYeuCau("tv")); // draftRevision 2
    const baiMayA = { [k.q.ngan!]: "máy A", [k.q.chonMot!]: "a" };
    expect(await nop(k, att, sau(20), baiMayA)).toMatchObject({ ok: false, ma: "BASE_REVISION_REQUIRED" });
    expect(await nop(k, att, sau(20), baiMayA, 1)).toMatchObject({ ok: false, ma: "REVISION_CONFLICT" });
    expect(await nop(k, att, sau(20), { [k.q.chonMot!]: "a" })).toMatchObject({ ok: false, ma: "BASE_REVISION_REQUIRED" }); // BỎ câu đã lưu cũng là ghi đè
    expect((await luot(att)).status).toBe("IN_PROGRESS");
    expect(await nhapCua(att)).toEqual({ [k.q.ngan!]: "máy B mới hơn" });
    // đã đọc đúng bản mới nhất ⇒ được quyền đổi
    expect(await nop(k, att, sau(25), baiMayA, 2)).toMatchObject({ ok: true, daNopTruocDo: false });
    expect((await luot(att)).answersJson).toEqual(baiMayA);
  });

  it("[ONL-TV-06b] nộp KHỚP nháp (hoặc chỉ thêm câu chưa có nháp) không cần baseRevision, kể cả base cũ", async () => {
    const k = await dungKhoaP0();
    const att = await bat(k);
    await luu(k, att, sau(5), [{ questionId: k.q.ngan!, answer: "Hà Nội", baseRevision: 0 }, { questionId: k.q.nhapSo!, answer: 5, baseRevision: 0 }], khoaYeuCau("tv"));
    expect(await nop(k, att, sau(20), { [k.q.ngan!]: "Hà Nội", [k.q.nhapSo!]: "5", [k.q.dungSai!]: true }, 0)).toMatchObject({ ok: true, daNopTruocDo: false });
  });

  it("[ONL-TV-07] 🔴 quá hạn, máy chủ đã chốt từ nháp: bài gửi muộn KHÁC bản được chấm ⇒ IDEMPOTENCY_CONFLICT (không báo «đã nộp» cho bản không được chấm); việc chốt VẪN được lưu", async () => {
    const k = await dungKhoaP0();
    const att = await bat(k);
    await luu(k, att, sau(30), [{ questionId: k.q.ngan!, answer: "bản nháp", baseRevision: 0 }], khoaYeuCau("tv"));
    const muon = await nop(k, att, sau(600), { [k.q.ngan!]: "bản sửa sau khi mất mạng" }, 1);
    expect(muon).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT", chiTiet: { lyDoChot: "DEADLINE_AUTO" } });
    const l = await luot(att);
    expect([l.status === "IN_PROGRESS", l.finalizeReason, l.answersJson]).toEqual([false, "DEADLINE_AUTO", { [k.q.ngan!]: "bản nháp" }]);
    expect(await nop(k, att, sau(610), { [k.q.ngan!]: "bản nháp" })).toMatchObject({ ok: true, daNopTruocDo: true });
  });

  it("[ONL-TV-08] đua TẤT ĐỊNH: hai thiết bị nộp hai bản khác nhau cùng lúc ⇒ đúng một bản thắng, bản kia IDEMPOTENCY_CONFLICT (không ai được báo thành công giả)", async () => {
    const k = await dungKhoaP0();
    const att = await bat(k);
    const kq = await duaSauKhoaQuyen(k.entitlementId, 2, () => [nop(k, att, sau(20), { [k.q.ngan!]: "A" }), nop(k, att, sau(20), { [k.q.ngan!]: "B" })]);
    const thang = kq.filter((r) => r.ok);
    expect(thang).toHaveLength(1);
    expect(kq.filter((r) => !r.ok)).toMatchObject([{ ma: "IDEMPOTENCY_CONFLICT" }]);
    const luu_ = (await luot(att)).answersJson as Record<string, string>;
    expect(luu_[k.q.ngan!]).toBe(kq[0]!.ok ? "A" : "B");
  });

  // ── SẢN PHẨM (khoá = fileKey) ──
  const dungSp = async () => {
    const k = await dungKhoaP0({ sanPham: true });
    const att = await bat(k);
    const tep = (ten: string) => tepHopLe(k.courseId, k.studentId, ten);
    const gui = (file: object, baseRevision?: string | null) => nopSanPham(db, { ...k.args(sau(30)), attemptId: att, questionId: k.q.sanPham!, file: file as never, ...(baseRevision === undefined ? {} : { baseRevision }) });
    const dong = () => db.onlSubmission.findMany({ where: { attemptId: att }, orderBy: { createdAt: "asc" }, select: { id: true, fileKey: true, status: true, fileName: true } });
    return { k, att, tep, gui, dong };
  };

  it("[ONL-TV-09] 🔴 sản phẩm: cùng khoá tệp + khai KHÁC ⇒ IDEMPOTENCY_CONFLICT; cùng khoá + cùng khai ⇒ đúng bài cũ, MỘT dòng", async () => {
    const { tep, gui, dong } = await dungSp();
    const f = tep("lan-1.mp4");
    const r1 = await gui(f);
    if (!r1.ok) throw new Error(r1.thongBao);
    expect(await gui(f)).toMatchObject({ ok: true, submissionId: r1.submissionId, daDangKyTruocDo: true, conHieuLuc: true });
    expect(await gui({ ...f, name: "ten-khac.mp4" })).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
    expect(await gui({ ...f, durationSec: 31 })).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
    expect(await dong()).toHaveLength(1);
  });

  it("[ONL-TV-10] 🔴 sản phẩm: thay bản đang hiệu lực phải có baseRevision đúng; thiết bị cầm bản cũ không đè được", async () => {
    const { tep, gui, dong } = await dungSp();
    const r1 = await gui(tep("lan-1.mp4"), null);
    if (!r1.ok) throw new Error(r1.thongBao);
    expect(await gui(tep("lan-2.mp4"))).toMatchObject({ ok: false, ma: "BASE_REVISION_REQUIRED" });
    expect(await gui(tep("lan-2.mp4"), null)).toMatchObject({ ok: false, ma: "REVISION_CONFLICT" });
    const r2 = await gui(tep("lan-2.mp4"), r1.submissionId);
    if (!r2.ok) throw new Error(r2.thongBao);
    expect(await gui(tep("lan-3.mp4"), r1.submissionId)).toMatchObject({ ok: false, ma: "REVISION_CONFLICT" });
    expect((await dong()).map((d) => d.status)).toEqual(["SUPERSEDED", "SUBMITTED"]);
  });

  it("[ONL-TV-11] 🔴 sản phẩm: gửi lại khoá CŨ đã bị thay (mất phản hồi rồi thử lại) KHÔNG sống dậy đè bản mới", async () => {
    const { tep, gui, dong } = await dungSp();
    const f1 = tep("lan-1.mp4");
    const r1 = await gui(f1);
    if (!r1.ok) throw new Error(r1.thongBao);
    const r2 = await gui(tep("lan-2.mp4"), r1.submissionId);
    if (!r2.ok) throw new Error(r2.thongBao);
    expect(await gui(f1)).toMatchObject({ ok: true, submissionId: r1.submissionId, daDangKyTruocDo: true, conHieuLuc: false, banHienTai: r2.submissionId });
    expect((await dong()).map((d) => [d.id, d.status])).toEqual([[r1.submissionId, "SUPERSEDED"], [r2.submissionId, "SUBMITTED"]]);
  });

  it("[ONL-TV-12] đua TẤT ĐỊNH: hai lượt đăng ký CÙNG khoá tệp cùng lúc ⇒ đúng MỘT dòng, hai bên nhận cùng mã bài", async () => {
    const { k, tep, gui, dong } = await dungSp();
    const f = tep("dua.mp4");
    const kq = await duaSauKhoaQuyen(k.entitlementId, 2, () => [gui(f), gui(f)]);
    expect(kq.map((r) => r.ok)).toEqual([true, true]);
    const ids = kq.map((r) => (r.ok ? r.submissionId : ""));
    expect(ids[0]).toBe(ids[1]);
    expect(await dong()).toHaveLength(1);
  });

  it("[ONL-TV-13] đua TẤT ĐỊNH: hai thiết bị thay cùng một bản bằng hai tệp khác nhau ⇒ một thắng, một REVISION_CONFLICT", async () => {
    const { k, tep, gui, dong } = await dungSp();
    const r1 = await gui(tep("goc.mp4"));
    if (!r1.ok) throw new Error(r1.thongBao);
    const kq = await duaSauKhoaQuyen(k.entitlementId, 2, () => [gui(tep("may-a.mp4"), r1.submissionId), gui(tep("may-b.mp4"), r1.submissionId)]);
    expect(kq.filter((r) => r.ok)).toHaveLength(1);
    expect(kq.filter((r) => !r.ok)).toMatchObject([{ ma: "REVISION_CONFLICT" }]);
    expect((await dong()).filter((d) => d.status === "SUBMITTED")).toHaveLength(1);
    expect(await dong()).toHaveLength(2);
  });

  // ── MOBILE-14 · P1-1: SẢN PHẨM KHÔNG CÒN HIỆU LỰC — không được «thành công» rồi bỏ âm thầm ──
  /** Máy A đăng ký S1 + lưu nháp (draftRevision 1, kèm một câu thường); máy B thay bằng S2 (đúng base) nhưng CHƯA lưu nháp. */
  const dungSpBiThay = async () => {
    const d = await dungSp();
    const sp = d.k.q.sanPham!;
    const r1 = await d.gui(d.tep("may-a.mp4"), null);
    if (!r1.ok) throw new Error(r1.thongBao);
    expect(await luu(d.k, d.att, sau(40), [{ questionId: sp, answer: r1.submissionId, baseRevision: 0 }, { questionId: d.k.q.ngan!, answer: "Hà Nội", baseRevision: 0 }], khoaYeuCau("tv"))).toMatchObject({ ok: true, draftRevision: 1, items: [{ ketQua: "SAVED" }, { ketQua: "SAVED" }] });
    const r2 = await d.gui(d.tep("may-b.mp4"), r1.submissionId);
    if (!r2.ok) throw new Error(r2.thongBao);
    return { ...d, sp, s1: r1.submissionId, s2: r2.submissionId };
  };
  /** Mọi thứ «đã ghi» của lượt — dùng để khẳng định một lời từ chối không đổi dòng nào. */
  const anhChupDb = async (att: string) => ({
    luot: await db.onlAttempt.findUniqueOrThrow({ where: { id: att }, select: { status: true, answersJson: true, draftRevision: true, finalizedAt: true, finalizeReason: true, submittedAt: true, earnedPoints: true } }),
    nhap: await db.onlAttemptDraft.findMany({ where: { attemptId: att }, orderBy: { questionId: "asc" }, select: { questionId: true, answerJson: true, revision: true, finalizedAt: true } }),
    sanPham: await db.onlSubmission.findMany({ where: { attemptId: att }, orderBy: { createdAt: "asc" }, select: { id: true, status: true } }),
    tienDo: await db.onlLessonProgress.count(),
    chungNhan: await db.onlCertificate.count(),
  });

  it("[ONL-TV-14] 🔴 (P1-1) nộp mang mã sản phẩm ĐÃ BỊ THAY ⇒ REVISION_CONFLICT + banHienTai, không chốt, không đổi dòng nào; gửi lại y hệt cho cùng kết quả; nộp bản hiện hành thì ĐƯỢC (không khoá học viên)", async () => {
    const { k, att, sp, s1, s2 } = await dungSpBiThay();
    const bai = { [sp]: s1, [k.q.ngan!]: "Hà Nội" };
    const truoc = await anhChupDb(att);
    const mong = { ok: false, ma: "REVISION_CONFLICT", chiTiet: { draftRevision: 1, cauHoiIds: [sp], banHienTai: { [sp]: s2 } } };
    expect(await nop(k, att, sau(60), bai, 1)).toMatchObject(mong);
    expect(await nop(k, att, sau(70), bai, 1)).toMatchObject(mong); // gửi lại y hệt
    expect(await nop(k, att, sau(75), bai)).toMatchObject(mong); // app cũ (không base) cũng phải thấy cùng lý do, không phải «thành công»
    expect(await anhChupDb(att)).toEqual(truoc);
    expect(truoc.luot.status).toBe("IN_PROGRESS");
    // đường thoát: nộp bản đang hiệu lực; câu đó khác nháp ⇒ cần đúng draftRevision đã nhận trong chiTiet
    const dung = { [sp]: s2, [k.q.ngan!]: "Hà Nội" };
    expect(await nop(k, att, sau(80), dung, 1)).toMatchObject({ ok: true, daNopTruocDo: false, trangThai: "SUBMITTED" });
    expect((await luot(att)).answersJson).toEqual(dung);
    expect(await nop(k, att, sau(90), dung, 1)).toMatchObject({ ok: true, daNopTruocDo: true });
    expect(await nop(k, att, sau(95), bai, 1)).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" }); // bản cũ sau khi đã chốt: không bao giờ thành 200
  });

  it("[ONL-TV-15] 🔴 (P1-1) mã của NGƯỜI KHÁC / mã bịa / giá trị không phải chuỗi ⇒ từ chối y như nhau, `banHienTai` chỉ là bản của CHÍNH em (hoặc null); ô sản phẩm để trống vẫn nộp được", async () => {
    const { k, att, tep, gui } = await dungSp();
    const sp = k.q.sanPham!;
    const khac = await k.themHocVien("khac");
    const bd = await batDauLamBai(db, khac.args(T0));
    if (!bd.ok) throw new Error(bd.thongBao);
    const cuaKhac = await nopSanPham(db, { ...khac.args(sau(20)), attemptId: bd.luot.attemptId, questionId: sp, file: tepHopLe(k.courseId, khac.studentId, "cua-nguoi-khac.mp4") as never });
    if (!cuaKhac.ok) throw new Error(cuaKhac.thongBao);
    const la = [cuaKhac.submissionId, "khong-co-that", 123, { a: 1 }, ["x"]];
    for (const v of la) expect(await nop(k, att, sau(30), { [sp]: v }), JSON.stringify(v)).toMatchObject({ ok: false, ma: "REVISION_CONFLICT", chiTiet: { banHienTai: { [sp]: null } } });
    const cuaEm = await gui(tep("cua-em.mp4"), null);
    if (!cuaEm.ok) throw new Error(cuaEm.thongBao);
    const r = await nop(k, att, sau(40), { [sp]: cuaKhac.submissionId });
    expect(r).toMatchObject({ ok: false, ma: "REVISION_CONFLICT", chiTiet: { banHienTai: { [sp]: cuaEm.submissionId } } });
    expect((await luot(att)).status).toBe("IN_PROGRESS");
    expect(await nop(k, att, sau(50), { [sp]: "", [k.q.ngan!]: "Hà Nội" })).toMatchObject({ ok: true, daNopTruocDo: false });
    expect((await luot(att)).answersJson).toEqual({ [k.q.ngan!]: "Hà Nội" });
    // sau khi chốt: mã lạ KHÔNG được coi như «không gửi» để trả 200
    expect(await nop(k, att, sau(60), { [sp]: "khong-co-that", [k.q.ngan!]: "Hà Nội" })).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
    expect(await nop(k, att, sau(61), { [sp]: null, [k.q.ngan!]: "Hà Nội" })).toMatchObject({ ok: true, daNopTruocDo: true });
  });

  it("[ONL-TV-16] 🔴 (P1-1) quá hạn / chốt TỰ ĐỘNG với nháp giữ bản đã bị thay: không báo «đã nộp» cho bản cũ, lượt vẫn chốt và bản hiệu lực VẪN chấm được (không khoá học viên)", async () => {
    const { k, att, sp, s1, s2 } = await dungSpBiThay();
    const muon = await nop(k, att, sau(600), { [sp]: s1, [k.q.ngan!]: "Hà Nội" }, 1); // nộp muộn kích hoạt chốt
    expect(muon).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT", chiTiet: { lyDoChot: "DEADLINE_AUTO" } });
    const l = await luot(att);
    expect([l.status, l.finalizeReason, l.answersJson]).toEqual(["SUBMITTED", "DEADLINE_AUTO", { [k.q.ngan!]: "Hà Nội" }]);
    expect(await nop(k, att, sau(610), { [sp]: s1, [k.q.ngan!]: "Hà Nội" }, 1)).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" }); // gửi lại y hệt
    expect(await nop(k, att, sau(620), { [k.q.ngan!]: "Hà Nội" })).toMatchObject({ ok: true, daNopTruocDo: true }); // đúng thứ máy chủ đã chốt
    expect(await chamSanPham(db, { submissionId: s2, graderUserId: "g", diemTrucTiep: 4, now: sau(700) })).toMatchObject({ ok: true, points: 4 });
    expect(await chamTay(db, { attemptId: att, diem: {}, graderUserId: "g", now: sau(710) })).toMatchObject({ ok: true });
    expect((await luot(att)).manualJson).toMatchObject({ diem: { [sp]: 4 } });
  });

  it("[ONL-TV-17] (P1-1) worker đối soát: nháp CHỈ có bản đã bị thay ⇒ vẫn chốt CHỜ CHẤM (không thành hết hạn trắng), không ghi mã cũ vào bài", async () => {
    const { k, att, tep, gui } = await dungSp();
    const sp = k.q.sanPham!;
    const r1 = await gui(tep("a.mp4"), null);
    if (!r1.ok) throw new Error(r1.thongBao);
    await luu(k, att, sau(40), [{ questionId: sp, answer: r1.submissionId, baseRevision: 0 }], khoaYeuCau("tv"));
    const r2 = await gui(tep("b.mp4"), r1.submissionId);
    if (!r2.ok) throw new Error(r2.thongBao);
    expect(await doiSoatLuotQuaHan(db, { now: sau(600) })).toMatchObject({ daChot: 1, loi: [] });
    const l = await luot(att);
    expect([l.status, l.finalizeReason, l.answersJson]).toEqual(["SUBMITTED", "DEADLINE_AUTO", {}]);
    expect(await chamSanPham(db, { submissionId: r2.submissionId, graderUserId: "g", diemTrucTiep: 3, now: sau(700) })).toMatchObject({ ok: true });
  });

  // ── P2-4: CHUỖI THAY THẾ SAU KHI ĐÃ CHỐT (hợp đồng §5) ──
  const yeuCau = async (submissionId: string) => expect(await yeuCauNopLai(db, { submissionId, graderUserId: "g", lyDo: "Video không thấy cả sa bàn, quay lại" })).toMatchObject({ ok: true });

  it("[ONL-TV-18] (P2-4) sau khi NGƯỜI CHẤM yêu cầu nộp lại: gửi lại bài nộp GỐC (mã cũ hơn trong chuỗi, qua một hay nhiều vòng) vẫn là cùng bài", async () => {
    const { k, att, tep, gui } = await dungSp();
    const sp = k.q.sanPham!;
    const r1 = await gui(tep("v1.mp4"), null);
    if (!r1.ok) throw new Error(r1.thongBao);
    expect(await nop(k, att, sau(40), { [sp]: r1.submissionId })).toMatchObject({ ok: true });
    let hienTai = r1.submissionId;
    const daQua = [hienTai];
    for (const ten of ["v2.mp4", "v3.mp4"]) {
      await yeuCau(hienTai);
      const r = await gui(tep(ten), hienTai);
      if (!r.ok) throw new Error(r.thongBao);
      hienTai = r.submissionId;
      daQua.push(hienTai);
      expect((await luot(att)).answersJson).toEqual({ [sp]: hienTai });
      for (const [i, ma] of daQua.entries()) expect(await nop(k, att, sau(50), { [sp]: ma }), `${ten}: bản thứ ${i + 1}`).toMatchObject({ ok: true, daNopTruocDo: true });
    }
    expect((await luot(att)).answersJson).toEqual({ [sp]: hienTai }); // gửi lại không đổi bài
  });

  it("[ONL-TV-19] 🔴 (P2-4) bản bị thay TRƯỚC khi chốt chưa từng là bài nộp: máy khác chốt bản mới rồi thì gửi bản đó KHÔNG BAO GIỜ 200 — kể cả sau một vòng người chấm yêu cầu nộp lại", async () => {
    const { k, att, tep, gui } = await dungSp();
    const sp = k.q.sanPham!;
    const r0 = await gui(tep("v0.mp4"), null);
    if (!r0.ok) throw new Error(r0.thongBao);
    const r1 = await gui(tep("v1.mp4"), r0.submissionId); // máy B thay trong lúc ĐANG LÀM
    if (!r1.ok) throw new Error(r1.thongBao);
    const cuaA = { [sp]: r0.submissionId };
    expect(await nop(k, att, sau(45), { [sp]: r1.submissionId })).toMatchObject({ ok: true }); // máy B chốt
    expect(await nop(k, att, sau(50), cuaA)).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" }); // máy A gửi bản chưa từng được chốt
    await yeuCau(r1.submissionId);
    const r2 = await gui(tep("v2.mp4"), r1.submissionId);
    if (!r2.ok) throw new Error(r2.thongBao);
    expect(await nop(k, att, sau(60), { [sp]: r1.submissionId })).toMatchObject({ ok: true, daNopTruocDo: true });
    expect(await nop(k, att, sau(60), cuaA)).toMatchObject({ ok: false, ma: "IDEMPOTENCY_CONFLICT" });
  });

  // ── MOBILE-17: ĐƯỜNG CHẤM (web quản trị) phải đứng trên LƯỢT ĐÃ NỘP, như `chamSanPham` ──
  it("[ONL-TV-24] 🔴 lượt CÒN LÀM: bài sản phẩm không vào danh sách chờ chấm và không yêu cầu nộp lại được; nộp lượt rồi thì được (vẫn ghi người yêu cầu)", async () => {
    const { k, att, tep, gui } = await dungSp();
    const sp = k.q.sanPham!;
    const r1 = await gui(tep("dang-lam.mp4"), null);
    if (!r1.ok) throw new Error(r1.thongBao);
    const cho = async () => (await docSanPhamChoCham(db, k.courseId)).map((s) => s.id);
    const dong = () => db.onlSubmission.findUniqueOrThrow({ where: { id: r1.submissionId }, select: { status: true, gradedByUserId: true, feedback: true } });
    expect(await cho()).toEqual([]);
    expect(await yeuCauNopLai(db, { submissionId: r1.submissionId, graderUserId: "g", lyDo: "Video không thấy cả sa bàn, quay lại" })).toMatchObject({ ok: false, ma: "SAN_PHAM_KHONG_CHAM_DUOC" });
    expect(await dong()).toEqual({ status: "SUBMITTED", gradedByUserId: null, feedback: null });
    expect(await nop(k, att, sau(40), { [sp]: r1.submissionId })).toMatchObject({ ok: true });
    expect(await cho()).toEqual([r1.submissionId]);
    await yeuCau(r1.submissionId);
    // `laBaiDaChot` nhận ra «bản từng nộp bị thay vì người chấm yêu cầu» nhờ `gradedByUserId` — không được bỏ.
    expect(await dong()).toMatchObject({ status: "RESUBMIT_REQUESTED", gradedByUserId: "g" });
  });

  // ── P1-1 Ở ĐƯỜNG LƯU NHÁP: không báo «SAVED» cho mã sẽ bị bỏ lúc chốt ──
  it("[ONL-TV-20] 🔴 (P1-1) nháp mang mã sản phẩm không còn hiệu lực (đã bị thay · của người khác · bịa) ⇒ câu đó CONFLICT + banHienTai, KHÔNG ghi; câu khác cùng yêu cầu vẫn lưu; gửi lại y hệt cho cùng kết quả", async () => {
    const { k, att, sp, s1, s2 } = await dungSpBiThay(); // nháp đang giữ S1 (revision 1), bản hiệu lực là S2
    const rid = khoaYeuCau("tv");
    const items: Item[] = [{ questionId: sp, answer: s1, baseRevision: 1 }, { questionId: k.q.ngan!, answer: "Huế", baseRevision: 1 }];
    const mong = { ok: true, draftRevision: 2, items: [{ questionId: sp, ketQua: "CONFLICT", serverRevision: 1, serverAnswer: s1, banHienTai: s2 }, { questionId: k.q.ngan!, ketQua: "SAVED", revision: 2 }] };
    expect(await luu(k, att, sau(50), items, rid)).toMatchObject({ ...mong, replayed: false }); // gửi ĐÚNG giá trị đang nằm trong nháp cũng không được báo SAVED
    expect(await luu(k, att, sau(52), items, rid)).toMatchObject({ ...mong, replayed: true });
    for (const v of ["khong-co-that", "cmxxxxxxxxxxxxxxxxxxxxxxx"]) expect(await luu(k, att, sau(55), [{ questionId: sp, answer: v, baseRevision: 1 }], khoaYeuCau("tv"))).toMatchObject({ ok: true, draftRevision: 2, items: [{ ketQua: "CONFLICT", banHienTai: s2 }] });
    expect((await nhapCua(att))[sp]).toBe(s1);
    // đường thoát: lưu bản hiệu lực rồi nộp đúng bộ nháp
    expect(await luu(k, att, sau(60), [{ questionId: sp, answer: s2, baseRevision: 1 }], khoaYeuCau("tv"))).toMatchObject({ ok: true, draftRevision: 3, items: [{ ketQua: "SAVED", revision: 2 }] });
    expect(await nop(k, att, sau(70), { [sp]: s2, [k.q.ngan!]: "Huế" }, 3)).toMatchObject({ ok: true, daNopTruocDo: false });
  });

  it("[ONL-TV-21] 🔴 (P1-1) phát lại yêu cầu nháp từng SAVED sau khi bài sản phẩm đã bị thay ⇒ câu đó nằm trong `cauDaBiThayThe` (revision nháp không đổi nhưng đáp án đó sẽ không được chấm)", async () => {
    const { k, att, tep, gui } = await dungSp();
    const sp = k.q.sanPham!;
    const r1 = await gui(tep("a.mp4"), null);
    if (!r1.ok) throw new Error(r1.thongBao);
    const rid = khoaYeuCau("tv");
    const items: Item[] = [{ questionId: sp, answer: r1.submissionId, baseRevision: 0 }, { questionId: k.q.ngan!, answer: "Hà Nội", baseRevision: 0 }];
    await luu(k, att, sau(40), items, rid);
    expect(await luu(k, att, sau(41), items, rid)).toMatchObject({ ok: true, replayed: true, cauDaBiThayThe: [] }); // đối chứng: còn hiệu lực
    await gui(tep("b.mp4"), r1.submissionId);
    expect(await luu(k, att, sau(45), items, rid)).toMatchObject({ ok: true, replayed: true, cauDaBiThayThe: [sp] });
  });

  // ── P2-2: dấu phải mô tả bộ nháp / bài đọc TRONG giao dịch của chính lượt đó ──
  /** `db` mà NGAY SAU khi giao dịch của lời gọi commit (trước khi nó trả về) thì một thiết bị khác ghi tiếp. */
  const xenSauCommit = (viec: () => Promise<unknown>) =>
    new Proxy(db, {
      get: (t, p) =>
        p === "$transaction"
          ? async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
              const r = await t.$transaction(fn);
              await viec();
              return r;
            }
          : Reflect.get(t, p),
    }) as typeof db;
  const snapCua = async (att: string) => (await luot(att)).snapshotJson as unknown as SnapshotDe;

  it("[ONL-TV-22] 🔴 (P2-2) lưu nháp trả bộ nháp đọc TRONG giao dịch (cả lượt ghi lẫn lượt phát lại): máy khác ghi ngay sau commit không lẫn vào", async () => {
    const k = await dungKhoaP0();
    const att = await bat(k);
    await luu(k, att, sau(3), [{ questionId: k.q.dungSai!, answer: true, baseRevision: 0 }], khoaYeuCau("tv"));
    const yeuCauA = { requestId: khoaYeuCau("tv"), items: [{ questionId: k.q.ngan!, answer: "máy A", baseRevision: 0 }] };
    let rev = 1;
    const bChen = () => {
      const lan = rev++;
      return luu(k, att, sau(6), [{ questionId: k.q.ngan!, answer: `máy B ${lan}`, baseRevision: lan }], khoaYeuCau("tv"));
    };
    const snap = await snapCua(att);
    const ghi = await luuNhap(xenSauCommit(bChen), { ...k.args(sau(5)), attemptId: att, yeuCau: yeuCauA });
    expect(ghi).toMatchObject({ ok: true, replayed: false, chuoiNhapDangLuu: chuoiBaiLam(snap, { [k.q.dungSai!]: true, [k.q.ngan!]: "máy A" }) });
    const lai = await luuNhap(xenSauCommit(bChen), { ...k.args(sau(8)), attemptId: att, yeuCau: yeuCauA });
    expect(lai).toMatchObject({ ok: true, replayed: true, chuoiNhapDangLuu: chuoiBaiLam(snap, { [k.q.dungSai!]: true, [k.q.ngan!]: "máy B 1" }) });
  });

  it("[ONL-TV-23] 🔴 (P2-2) nộp trả chuỗi của đúng bài mà phản hồi nói tới (đọc trong giao dịch): người chấm đổi bài ngay sau commit không lẫn vào", async () => {
    const { k, att, tep, gui } = await dungSp();
    const sp = k.q.sanPham!;
    const r1 = await gui(tep("v1.mp4"), null);
    if (!r1.ok) throw new Error(r1.thongBao);
    const doiSauCommit = async () => {
      await yeuCau(r1.submissionId);
      expect(await gui(tep("v2.mp4"), r1.submissionId)).toMatchObject({ ok: true });
    };
    const r = await nopBai(xenSauCommit(doiSauCommit), { ...k.args(sau(40)), attemptId: att, traLoi: { [sp]: r1.submissionId } });
    expect(r).toMatchObject({ ok: true, chuoiBaiDaChot: chuoiBaiLam(await snapCua(att), { [sp]: r1.submissionId }) });
    expect((await luot(att)).answersJson).not.toEqual({ [sp]: r1.submissionId }); // đối chứng: bài trong DB đã đổi sau đó
  });
});
