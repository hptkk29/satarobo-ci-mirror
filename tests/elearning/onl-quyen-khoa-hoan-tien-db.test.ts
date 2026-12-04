// @vitest-environment node
/**
 * [ONL-KQH-*] MOBILE-27 — đua với CHUỖI HOÀN TIỀN THẬT: đặt đơn → tiền về (webhook) → cầu nối cấp quyền → yêu cầu hoàn → duyệt → `chiHoanOnline` (chi + thu hồi kỳ trả phí),
 * chạy đồng thời với nộp bài · cấp chứng nhận · chốt lượt quá hạn. Postgres THẬT. `chiHoanOnline` tự gọi thu hồi nên tệp này không phụ thuộc chữ ký của `thuHoiQuyenHoc`.
 */
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "../../lib/db";
import { capChungNhanTay } from "../../lib/elearning-online/chung-nhan";
import { batDauLamBai, nopBai } from "../../lib/elearning-online/danh-gia-db";
import { doiSoatLuotQuaHan, docTrangThaiLuot, luuNhap } from "../../lib/elearning-online/luot-nhap-db";
import { chiHoanOnline, duyetHoanOnline, taoYeuCauHoanOnline } from "../../lib/finance/hoan-tien-online";
import { taoDonOnline } from "../../lib/online-checkout/tao-don";
import { ingestPayosWebhook } from "../../lib/payments/payos-ingest";
import { RUN_DB_TESTS } from "../_helpers/db-gate";
import { P0, donP0, dungKhoaP0, khoaYeuCau, type KhoaP0 } from "./_onl-p0-fixture";

const GIA = 500_000;
let n = 0;
let admin = "";

async function donDonHang() {
  const oid = (await db.order.findMany({ where: { code: { startsWith: "INV-ONL-" } }, select: { id: true } })).map((o) => o.id);
  const gd = (await db.bankTransaction.findMany({ where: { providerTxnId: { contains: "KQH" } }, select: { id: true } })).map((g) => g.id);
  await db.creditBalance.deleteMany({ where: { OR: [{ orderId: { in: oid } }, { bankTransactionId: { in: gd } }] } });
  await db.paymentAllocation.deleteMany({ where: { OR: [{ paymentRequest: { orderId: { in: oid } } }, { bankTransactionId: { in: gd } }] } });
  await db.payment.deleteMany({ where: { orderId: { in: oid }, amount: { lt: 0 } } });
  await db.payment.deleteMany({ where: { orderId: { in: oid } } });
  await db.refundRequest.deleteMany({ where: { orderItem: { orderId: { in: oid } } } });
  await db.voucherRedemption.deleteMany({ where: { orderId: { in: oid } } });
  await db.orderOnlineGrant.deleteMany({ where: { orderId: { in: oid } } });
  await db.paymentRequest.deleteMany({ where: { orderId: { in: oid } } });
  await db.orderStatusHistory.deleteMany({ where: { orderId: { in: oid } } });
  await db.orderItem.deleteMany({ where: { orderId: { in: oid } } });
  await db.order.deleteMany({ where: { id: { in: oid } } });
  await db.bankTransaction.deleteMany({ where: { id: { in: gd } } });
  await db.counter.deleteMany({ where: { key: { startsWith: "invoice:ONL:" } } });
}
async function don() {
  await donDonHang();
  await donP0();
}

/** Học viên MUA khoá qua đơn thật; trả bộ đối số làm bài + hàm CHI yêu cầu hoàn ĐÃ DUYỆT. */
async function muaQuaDonVaDuyetHoan(k: KhoaP0) {
  const i = ++n;
  const ph = await db.user.create({ data: { name: `${P0}ph-kqh-${i}`, email: `ci-onlp0-kqh-${Date.now()}-${i}@example.test`, phone: `09${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`, role: "PARENT", phoneVerifiedAt: new Date() }, select: { id: true } });
  const hs = (await db.student.create({ data: { name: `${P0}hv-kqh-${i}`, parentUserId: ph.id }, select: { id: true } })).id;
  const d = await taoDonOnline(db, { parentUserId: ph.id, now: new Date(), gioHang: [{ courseId: k.courseId, studentId: hs }] });
  if (!d.ok) throw new Error(`${d.ma}: ${d.thongBao}`);
  const phieu = await db.paymentRequest.findFirstOrThrow({ where: { orderId: d.orderId }, select: { matchKey: true } });
  const w = await ingestPayosWebhook({ reference: `KQH-${Date.now()}-${i}`, description: `${phieu.matchKey} HOC PHI ONLINE`, amount: GIA, transactionDateTime: "2026-11-30 12:00:00", accountNumber: "9999000000001" }, "SEPAY");
  expect(w.status).toBe("MATCHED");
  const q = await db.onlEntitlement.findUniqueOrThrow({ where: { studentId_courseId: { studentId: hs, courseId: k.courseId } } });
  await db.payment.updateMany({ where: { orderId: d.orderId, amount: { gt: 0 } }, data: { accountantStatus: "CONFIRMED" } });
  const itemId = (await db.orderItem.findFirstOrThrow({ where: { orderId: d.orderId }, select: { id: true } })).id;
  const y = await taoYeuCauHoanOnline(db, { orderId: d.orderId, orderItemId: itemId, lyDo: "Phụ huynh đổi ý, xin hoàn toàn bộ", nguon: { kenh: "STAFF", staffId: "kqh-nv-tao", staffName: "NV tạo" }, choPhepPhuHuynh: false, now: new Date() });
  if (!y.ok) throw new Error(`${y.ma}: ${y.thongBao}`);
  const du = await duyetHoanOnline(db, { id: y.yeuCau.id, approverId: admin, approverName: "Duyệt", soTienDuyet: GIA, now: new Date() });
  if (!du.ok) throw new Error(`${du.ma}: ${du.thongBao}`);
  const args = (now: Date = new Date()) => ({ parentUserId: ph.id, studentId: hs, courseId: k.courseId, lessonStableId: k.lessonStableId, now });
  const chi = () => chiHoanOnline(db, { id: y.yeuCau.id, actorId: admin, actorName: "Chi", method: "BANK_TRANSFER", paidDate: new Date(), maGiaoDichHoan: `FT-KQH-${i}`, now: new Date() });
  return { entitlementId: q.id, studentId: hs, args, chi };
}
type Mua = Awaited<ReturnType<typeof muaQuaDonVaDuyetHoan>>;

async function lamDo(k: KhoaP0, m: Mua) {
  const b = await batDauLamBai(db, m.args());
  if (!b.ok) throw new Error(`${b.ma}`);
  const att = b.luot.attemptId;
  const r = await luuNhap(db, { ...m.args(), attemptId: att, yeuCau: { requestId: khoaYeuCau("kqh"), items: [{ questionId: k.q.ngan!, answer: "Hà Nội", baseRevision: 0 }] } });
  expect(r).toMatchObject({ ok: true });
  return att;
}
const traLoi = (k: KhoaP0) => ({ [k.q.chonMot!]: "a", [k.q.dungSai!]: true, [k.q.ngan!]: "Hà Nội", [k.q.nhapSo!]: 5 });
const nopCua = (k: KhoaP0, m: Mua, att: string) => () => nopBai(db, { ...m.args(), attemptId: att, traLoi: traLoi(k), baseRevision: 1 });

async function soDangCho(c: PrismaClient) {
  const [r] = await c.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
  return r?.n ?? 0;
}
/** Giữ khoá dòng quyền; phóng từng việc (việc sau chỉ phóng khi việc trước đã xếp hàng hoặc đã xong); thả. */
async function xepSauKhoaQuyen(entitlementId: string, viec: (() => Promise<unknown>)[]) {
  const ngoai = new PrismaClient();
  let tha!: () => void;
  const choTha = new Promise<void>((r) => (tha = r));
  let daKhoa!: () => void;
  const choKhoa = new Promise<void>((r) => (daKhoa = r));
  const giu = ngoai.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "OnlEntitlement" WHERE "id" = ${entitlementId} FOR UPDATE`;
    daKhoa();
    await choTha;
  }, { timeout: 60_000, maxWait: 10_000 });
  const ds: Promise<unknown>[] = [];
  try {
    await Promise.race([choKhoa, giu]);
    for (const v of viec) {
      const truoc = await soDangCho(ngoai);
      let xong = false;
      ds.push(v().catch((e: unknown) => ({ NEM: String((e as Error)?.message ?? e).replace(/\s+/g, " ").slice(-300) })).finally(() => (xong = true)));
      let ok = false;
      for (let i = 0; i < 400 && !ok; i++) {
        ok = xong || (await soDangCho(ngoai)) > truoc;
        if (!ok) await new Promise((r) => setTimeout(r, 20));
      }
      if (!ok) throw new Error("lời gọi không xếp hàng và cũng không xong");
    }
  } finally {
    tha();
    await giu;
    await ngoai.$disconnect();
  }
  return Promise.all(ds);
}

describe.skipIf(!RUN_DB_TESTS)("[ONL-KQH] chuỗi hoàn tiền THẬT × nộp bài · chứng nhận · chốt quá hạn (Postgres thật)", () => {
  const cu = process.env.ELEARNING_ONLINE_ENABLED;
  let k: KhoaP0;
  beforeAll(async () => {
    process.env.ELEARNING_ONLINE_ENABLED = "true";
    await don();
  }, 120_000);
  beforeEach(async () => {
    await don();
    admin = (await db.user.create({ data: { name: `${P0}admin-kqh`, email: `ci-onlp0-kqh-admin-${Date.now()}-${++n}@example.test`, role: "SUPER_ADMIN" }, select: { id: true } })).id;
    k = await dungKhoaP0({ timeLimitMin: 120, passPercent: 0 });
    await db.onlCourse.update({ where: { id: k.courseId }, data: { listPrice: GIA, salePrice: GIA } });
  }, 120_000);
  afterAll(async () => {
    if (cu === undefined) delete process.env.ELEARNING_ONLINE_ENABLED;
    else process.env.ELEARNING_ONLINE_ENABLED = cu;
    await don();
  }, 120_000);

  const hoanXong = { ok: true, quyen: { daThuHoi: true, canXuLyTay: false } };

  it("[ONL-KQH-01] 🔴 chi hoàn xếp trước, NỘP BÀI chen sau cổng ⇒ nộp bị từ chối, không chứng nhận, nháp còn", async () => {
    const m = await muaQuaDonVaDuyetHoan(k);
    const att = await lamDo(k, m);
    const [rChi, rNop] = await xepSauKhoaQuyen(m.entitlementId, [m.chi, nopCua(k, m, att)]);
    expect(rChi).toMatchObject(hoanXong);
    expect(rNop).toMatchObject({ ok: false, ma: "DA_THU_HOI" });
    expect(await db.onlAttempt.findUniqueOrThrow({ where: { id: att } })).toMatchObject({ status: "IN_PROGRESS" });
    expect(await db.onlAttemptDraft.count({ where: { attemptId: att } })).toBe(1);
    expect(await db.onlCertificate.count({ where: { entitlementId: m.entitlementId } })).toBe(0);
  });

  it("[ONL-KQH-02] nộp bài xếp TRƯỚC chi hoàn ⇒ bài, điểm, chứng nhận (hợp lệ trước thu hồi) còn nguyên sau hoàn", async () => {
    const m = await muaQuaDonVaDuyetHoan(k);
    const att = await lamDo(k, m);
    const [rNop, rChi] = await xepSauKhoaQuyen(m.entitlementId, [nopCua(k, m, att), m.chi]);
    expect(rNop).toMatchObject({ ok: true, trangThai: "GRADED", vuaCapChungNhan: true });
    expect(rChi).toMatchObject(hoanXong);
    expect(await db.onlAttempt.findUniqueOrThrow({ where: { id: att } })).toMatchObject({ status: "GRADED", scorePercent: 100 });
    expect(await db.onlCertificate.count({ where: { entitlementId: m.entitlementId, status: "ISSUED" } })).toBe(1);
  });

  it("[ONL-KQH-03] 🔴 chi hoàn × CẤP CHỨNG NHẬN TAY ⇒ từ chối, không có giấy", async () => {
    const m = await muaQuaDonVaDuyetHoan(k);
    const [rChi, rTay] = await xepSauKhoaQuyen(m.entitlementId, [m.chi, () => capChungNhanTay(db, { courseId: k.courseId, studentId: m.studentId, actorUserId: admin, reason: "Hoàn thành ngoài hệ thống", now: new Date() })]);
    expect(rChi).toMatchObject(hoanXong);
    expect(rTay).toMatchObject({ ok: false, ma: "QUYEN_DA_THU_HOI" });
    expect(await db.onlCertificate.count({ where: { entitlementId: m.entitlementId } })).toBe(0);
  });

  it("[ONL-KQH-04] 🔴 chi hoàn × TỰ CHỐT QUÁ HẠN (worker + đọc lượt): không lỗi, không chứng nhận, nháp còn; lượt chốt từ nháp theo luật EX-02", async () => {
    const m = await muaQuaDonVaDuyetHoan(k);
    const att = await lamDo(k, m);
    const quaHan = new Date(Date.now() + 3 * 3600_000);
    const [rChi, rW, rDoc] = await xepSauKhoaQuyen(m.entitlementId, [m.chi, () => doiSoatLuotQuaHan(db, { now: quaHan }), () => docTrangThaiLuot(db, { ...m.args(), attemptId: att })]);
    expect(rChi).toMatchObject(hoanXong);
    expect(rW).toMatchObject({ loi: [] });
    expect(rDoc).toMatchObject({ ok: false, ma: "DA_THU_HOI" });
    expect(await doiSoatLuotQuaHan(db, { now: quaHan })).toMatchObject({ loi: [] });
    expect(await db.onlAttempt.findUniqueOrThrow({ where: { id: att } })).toMatchObject({ status: "GRADED", finalizeReason: "DEADLINE_AUTO" });
    expect(await db.onlAttemptDraft.count({ where: { attemptId: att } })).toBe(1);
    expect(await db.onlCertificate.count({ where: { entitlementId: m.entitlementId } })).toBe(0);
  });

  it("[ONL-KQH-05] VÒNG thả tự do (không xếp hàng): chi hoàn × nộp × 2 worker × đọc lượt, 10 vòng — 0 lỗi; «nộp ok» ⇔ có bài chốt SUBMIT + giấy, «bị từ chối» ⇔ không ghi gì", async () => {
    const sai: string[] = [];
    let soOk = 0;
    for (let v = 0; v < 10; v++) {
      await donDonHang();
      const m = await muaQuaDonVaDuyetHoan(k);
      const att = await lamDo(k, m);
      const tre = <T>(ms: number, f: () => Promise<T>) => new Promise((r) => setTimeout(r, ms)).then(f);
      const rs = await Promise.allSettled([
        tre(v % 2 === 0 ? 120 : 0, m.chi),
        tre(v % 2 === 0 ? 0 : 150, nopCua(k, m, att)),
        doiSoatLuotQuaHan(db, { now: new Date() }),
        docTrangThaiLuot(db, { ...m.args(), attemptId: att }),
        doiSoatLuotQuaHan(db, { now: new Date() }),
      ] as const);
      for (const r of rs) {
        if (r.status !== "rejected") continue;
        const m = String((r.reason as Error).message).replace(/\s+/g, " ");
        // hết giờ giao dịch trên máy chậm không phải vòng chờ; deadlock và mọi lỗi khác thì đỏ
        if (/40P01|deadlock|P2034|write conflict/i.test(m) || !/P2028|P2024|Transaction API error|Unable to start a transaction|expired transaction|Timed out fetching a new connection/i.test(m)) sai.push(`v${v}: ${m.slice(-300)}`);
      }
      const wLoi = [rs[2], rs[4]].flatMap((r) => (r.status === "fulfilled" ? (r.value as { loi: { thongBao: string }[] }).loi : []));
      for (const x of wLoi) if (/40P01|deadlock|P2034|write conflict/i.test(x.thongBao)) sai.push(`v${v} worker: 40P01`);
      expect(rs[0]).toMatchObject({ status: "fulfilled", value: hoanXong });
      const nopR = rs[1].status === "fulfilled" ? (rs[1].value as { ok: boolean; ma?: string }) : null;
      const soCn = await db.onlCertificate.count({ where: { entitlementId: m.entitlementId } });
      const a = await db.onlAttempt.findUniqueOrThrow({ where: { id: att } });
      if (nopR?.ok) {
        soOk++;
        if (!(a.status === "GRADED" && a.finalizeReason === "SUBMIT" && soCn === 1)) sai.push(`v${v}: nộp ok nhưng ${a.status}/${a.finalizeReason}/cn=${soCn}`);
      } else if (nopR && !(nopR.ma === "DA_THU_HOI" && a.status === "IN_PROGRESS" && soCn === 0)) sai.push(`v${v}: nộp ${nopR.ma} nhưng ${a.status}/cn=${soCn}`);
    }
    console.log(`[ONL-KQH-05] nộp được ${soOk}/10 vòng`);
    expect(sai).toEqual([]);
  }, 300_000);
});
