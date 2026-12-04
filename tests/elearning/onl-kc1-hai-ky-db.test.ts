// @vitest-environment node
/**
 * [KC1-DB-*] KC-1 «B2 mở rộng» (Owner 29/11/2026) — HAI KỲ quyền (miễn phí · trả phí) qua NƠI GỌI THẬT trên Postgres: tự nhận · tạo đơn · webhook ngân hàng · cầu nối cấp quyền ·
 * hoàn tiền (yêu cầu → duyệt → chi) · action quản trị qua `runAction` · huỷ đơn hết thời hạn giữ · lớp Mobile của tự nhận.
 *
 * AN TOÀN DB: dọn bằng `donBangOnl` (cổng theo TÊN database) + xoá theo tiền tố `CI_KC1_` / `ci-kc1-` / đơn `INV-ONL-` / giao dịch `KC1…`. KHÔNG `session_replication_role`.
 * Đặt ở `tests/elearning` vì CI gương chạy thư mục này (`test:elearning-db`).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "../../lib/db";
import type { Actor } from "../../lib/auth/actor";
import { runAction, type ActionConfig } from "../../lib/actions/factory";
import { ROLE_SEED } from "../../prisma/seed-roles";
import { cauHinhCapQuyen, cauHinhThuHoiQuyen } from "../../lib/elearning-online/actions";
import { docBaoCaoKhoa } from "../../lib/elearning-online/bao-cao";
import { caiDatKhoiDauChoBanNhap } from "../../lib/elearning-online/cai-dat-hoc-tap";
import { docHaiKy } from "../../lib/elearning-online/hai-ky";
import { docKhoaOnlineCuaHocVien, kiemTraTruyCapChoPhuHuynh } from "../../lib/elearning-online/hoc-tap";
import { tuNhanKhoaMienPhi } from "../../lib/elearning-online/hoc-thu-tien-do";
import { docHocVienTrongKhoa } from "../../lib/elearning-online/hoc-vien-khoa";
import { doiTrangThaiBan, taoKhoa } from "../../lib/elearning-online/khoa-hoc";
import { themBai, themChuong } from "../../lib/elearning-online/noi-dung";
import { luuCaiDat, phatHanh, xemTruocPhatHanh } from "../../lib/elearning-online/phien-ban";
import { capQuyenHoc, khoaTuVanQuyen, thuHoiQuyenHoc } from "../../lib/elearning-online/quyen-hoc-db";
import { tinhHanMoi } from "../../lib/elearning-online/thoi-han";
import { hichCapQuyenHocChoDon } from "../../lib/entitlements/hich";
import { sumRecorded } from "../../lib/finance/ghi-nhan";
import { khoaDonTrongTx } from "../../lib/finance/ghi-tien-don";
import { chiHoanOnline, duyetHoanOnline, taoYeuCauHoanOnline } from "../../lib/finance/hoan-tien-online";
import { khoaTuNhan } from "../../lib/mobile-api/free-mode-hop-dong";
import { trangThaiFreeMode, tuNhanKhoaMienPhiMobile } from "../../lib/mobile-api/dich-vu/free-mode";
import { traCuuKhoaOnline } from "../../lib/mobile-api/dich-vu/online-hoc";
import { capQuyenOnlineChoDon, docHangDoiCapQuyenOnline, doiSoatCapQuyenOnline, khoaIdempotencyCapOnline } from "../../lib/online-checkout/cap-quyen-sau-thanh-toan";
import { huyDonOnlineQuaHan, quetDonOnlineQuaHan } from "../../lib/online-checkout/don-cho-qua-han";
import { docKhoaMuaDuocChoCon, huyDonOnlineChuaThanhToan } from "../../lib/online-checkout/phu-huynh";
import { taoDonOnline, xemTruocDonOnline } from "../../lib/online-checkout/tao-don";
import { ingestPayosWebhook } from "../../lib/payments/payos-ingest";
import { setGlobalSetting } from "../../lib/settings/service";
import { docDonGiuCho } from "../../lib/online-checkout/don-cho-chan-tu-nhan";
import { RUN_DB_TESTS } from "../_helpers/db-gate";
import { donBangOnl } from "./_onl-don";

const P = "CI_KC1_";
/** Mốc đóng băng cho các ca ghim NGÀY (giờ VN 12:00 ngày 20/11/2026). */
const NOW = new Date(Date.UTC(2026, 10, 20, 5, 0, 0));
const NGAY = 86_400_000;
const utc = (nam: number, thang: number, ngay: number) => new Date(Date.UTC(nam, thang - 1, ngay, 5, 0, 0));
const cong = (soThang: number, tu: Date) => tinhHanMoi({ ky: { loai: "THANG", soThang }, now: tu }).hetHan!;
/**
 * Mốc TƯƠNG ĐỐI theo đồng hồ thật — BẮT BUỘC cho mọi ca đi qua đường tự đọc `new Date()` (webhook, `chiHoanOnline`, handler action).
 * Dùng ngày cứng ở đó là bom hẹn giờ: kỳ 6 tháng dựng từ 2026 sẽ hết hạn và ca đỏ dù mã không đổi (QA-10).
 */
const truocDay = (soNgay: number) => new Date(Date.now() - soNgay * NGAY);
let n = 0;
let admin = "";

async function don() {
  await donBangOnl(db);
  const oid = (await db.order.findMany({ where: { code: { startsWith: "INV-ONL-" } }, select: { id: true } })).map((o) => o.id);
  const gd = (await db.bankTransaction.findMany({ where: { providerTxnId: { contains: "KC1" } }, select: { id: true } })).map((g) => g.id);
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
  await db.student.deleteMany({ where: { name: { startsWith: P } } });
  await db.user.deleteMany({ where: { email: { startsWith: "ci-kc1-" } } });
  await db.counter.deleteMany({ where: { key: { startsWith: "invoice:ONL:" } } });
}

const datThamSo = async (key: string, value: unknown) => {
  const r = await setGlobalSetting({ isSuperAdmin: true } as never, { key, value, reason: "kiểm thử KC-1", actorName: "test" });
  if (!r.ok) throw new Error(`đặt tham số ${key}: ${JSON.stringify(r.error)}`);
};
const datThoiHanGiu = (gio: number) => datThamSo("onlineOrder.pendingHoldHours", gio);

async function phuHuynh() {
  const i = ++n;
  return db.user.create({
    data: { name: `${P}ph-${i}`, email: `ci-kc1-${Date.now()}-${i}@example.test`, phone: `09${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`, role: "PARENT", phoneVerifiedAt: NOW },
    select: { id: true },
  });
}
async function con(parentUserId: string) {
  return (await db.student.create({ data: { name: `${P}hv-${++n}-${Math.random().toString(36).slice(2, 6)}`, parentUserId }, select: { id: true } })).id;
}
async function gia() {
  const ph = await phuHuynh();
  return { ph: ph.id, hs: await con(ph.id) };
}

/** Khoá đã phát hành + đang bán. `tuNhan` ⇒ công bố đăng ký miễn phí. `thang: null` = trọn đời. Giá bán 500.000, giá gia hạn 200.000 khi bật gia hạn. */
async function dungKhoa(o: { thang?: number | null; giaHan?: boolean; tuNhan?: boolean; toiDaKhoaMienPhi?: number | null } = {}) {
  const thang = o.thang === undefined ? 6 : o.thang;
  const t = await taoKhoa(db, { code: `CI-KC1-${Date.now().toString(36).toUpperCase()}-${++n}`, name: `${P}Khoá ${n}`, listPrice: 500_000, salePrice: 500_000, validityMonths: thang, renewalEnabled: o.giaHan === true, ...(o.giaHan ? { renewalPrice: 200_000 } : {}) }, null);
  if (!t.ok) throw new Error(t.thongBao);
  const ch = await themChuong(db, { versionId: t.draftVersionId, title: "C1" });
  if (!ch.ok) throw new Error("chuong");
  const b = await themBai(db, { versionId: t.draftVersionId, chapterId: ch.chapterId, kind: "READ", title: "B1", contentJson: { body: "nội dung" } });
  if (!b.ok) throw new Error(b.thongBao);
  const l = await luuCaiDat(db, { versionId: t.draftVersionId, caiDat: { ...caiDatKhoiDauChoBanNhap(), hocThu: { dangKyMienPhi: o.tuNhan !== false, gioiHanSoBai: null, hanNgay: null, toiDaKhoaMienPhi: o.toiDaKhoaMienPhi ?? null } } });
  if (!l.ok) throw new Error(l.thongBao);
  const xt = await xemTruocPhatHanh(db, t.courseId, null);
  if (!xt.ok) throw new Error(xt.thongBao);
  const ph = await phatHanh(db, { courseId: t.courseId, dauVet: xt.xemTruoc.dauVet, xacNhan: "PHAT HANH" }, null, NOW);
  if (!ph.ok) throw new Error(ph.thongBao);
  await doiTrangThaiBan(db, { courseId: t.courseId, saleStatus: "ON_SALE" });
  const slug = (await db.onlCourse.findUniqueOrThrow({ where: { id: t.courseId }, select: { slug: true } })).slug;
  return { courseId: t.courseId, slug, lesson: b.stableId };
}

const tuNhan = (hs: string, courseId: string, now: Date) => tuNhanKhoaMienPhi(db, { studentId: hs, courseId, duDieuKien: true, idempotencyKey: khoaTuNhan(hs, courseId), now, kiemDonCho: docDonGiuCho });
const capTay = (hs: string, courseId: string, now: Date, loai: "CAP_MIEN_PHI" | "GIA_HAN" = "CAP_MIEN_PHI") => capQuyenHoc(db, { studentId: hs, courseId, loai, now, idempotencyKey: `ci-kc1-tay-${++n}-${Date.now()}`, actorUserId: admin });
const mua = (hs: string, courseId: string, now: Date) => capQuyenHoc(db, { studentId: hs, courseId, loai: "MUA", now, idempotencyKey: `ci-kc1-mua-${++n}-${Date.now()}`, orderId: `gia-lap-${n}`, daKiemCongBanLucDatDon: now });

async function datDon(ph: string, hs: string, courseId: string, now: Date = NOW) {
  const r = await taoDonOnline(db, { parentUserId: ph, now, gioHang: [{ courseId, studentId: hs }] });
  if (!r.ok) throw new Error(`${r.ma}: ${r.thongBao}`);
  const itemId = (await db.orderItem.findFirstOrThrow({ where: { orderId: r.orderId }, select: { id: true } })).id;
  return { ...r, itemId };
}
const veTien = async (orderId: string, soTien: number, ma = `KC1-${Date.now()}-${++n}`) => {
  const phieu = await db.paymentRequest.findFirstOrThrow({ where: { orderId }, select: { matchKey: true } });
  const goi = () => ingestPayosWebhook({ reference: ma, description: `${phieu.matchKey} HOC PHI ONLINE`, amount: soTien, transactionDateTime: "2026-11-20 12:00:00", accountNumber: "9999000000001" }, "SEPAY");
  return { goi, ma };
};
/** Tiền vào sổ thu + cầu nối cấp quyền tại một mốc ĐÓNG BĂNG (cùng hàm mà webhook hích). */
async function thuVaCap(orderId: string, soTien: number, now: Date) {
  await db.payment.create({ data: { orderId, amount: soTien, method: "BANK_TRANSFER", paidDate: now } });
  return capQuyenOnlineChoDon(db, orderId, now);
}
const dongQuyen = (hs: string, courseId: string) => db.onlEntitlement.findUnique({ where: { studentId_courseId: { studentId: hs, courseId } } });
async function ky(hs: string, courseId: string) {
  const r = (await dongQuyen(hs, courseId))!;
  const h = docHaiKy(r);
  return { r, ...h };
}
const suKien = (hs: string, courseId: string) => db.onlEntitlementEvent.findMany({ where: { entitlement: { studentId: hs, courseId } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
const trangThaiGrant = async (orderId: string) => (await db.orderOnlineGrant.findFirstOrThrow({ where: { orderId }, select: { status: true, lastErrorCode: true } }));
const conHoc = async (ph: string, hs: string, k: { courseId: string; lesson: string }, now: Date) => kiemTraTruyCapChoPhuHuynh(db, { parentUserId: ph, studentId: hs, courseId: k.courseId, lessonStableId: k.lesson, now });

/** Hoàn HẾT một dòng đơn qua đúng chuỗi thật: kế toán xác nhận khoản thu → yêu cầu → duyệt → chi. */
async function hoanHet(orderId: string, itemId: string, soTien: number) {
  await db.payment.updateMany({ where: { orderId, amount: { gt: 0 } }, data: { accountantStatus: "CONFIRMED" } });
  const y = await taoYeuCauHoanOnline(db, { orderId, orderItemId: itemId, lyDo: "Phụ huynh đổi ý, xin hoàn toàn bộ", nguon: { kenh: "STAFF", staffId: "kc1-nv-tao", staffName: "NV tạo" }, choPhepPhuHuynh: false, now: new Date() });
  if (!y.ok) throw new Error(`${y.ma}: ${y.thongBao}`);
  const d = await duyetHoanOnline(db, { id: y.yeuCau.id, approverId: admin, approverName: "Duyệt", soTienDuyet: soTien, now: new Date() });
  if (!d.ok) throw new Error(`${d.ma}: ${d.thongBao}`);
  const c = await chiHoanOnline(db, { id: y.yeuCau.id, actorId: admin, actorName: "Chi", method: "BANK_TRANSFER", paidDate: new Date(), maGiaoDichHoan: `FT-KC1-${++n}`, now: new Date() });
  if (!c.ok) throw new Error(`${c.ma}: ${c.thongBao}`);
  return { ...c, yeuCauId: y.yeuCau.id };
}

function actorCua(code: string): Actor {
  const role = ROLE_SEED.find((r) => r.code === code);
  if (!role) throw new Error(`Thiếu vai ${code}`);
  return { userId: admin, isSuperAdmin: code === "SUPER_ADMIN", isHoLevel: true, orgRoles: [], permissions: role.perms.map((p) => ({ action: p.action, scopeType: p.scopeType, centerScope: "ALL" })), permissionGrants: [], roleIds: [], groupIds: [], visibleCenterIds: [], visibleOrgUnitIds: [], grantsAllow: new Set<string>(), assignedClassIds: new Set<string>() } as unknown as Actor;
}
const chay = <I, T>(cfg: ActionConfig<I, T>, code: string, input: unknown, lyDo = "Kiểm thử KC-1 thu hồi quyền") => runAction(cfg, actorCua(code), input, { actorName: "Người thử KC1", reason: lyDo });

/** Số phiên đang CHỜ một khoá tư vấn — để dựng thứ tự chen TẤT ĐỊNH. */
const soDangCho = async () => Number((await db.$queryRaw<{ c: bigint }[]>`select count(*) as c from pg_locks where locktype = 'advisory' and not granted`)[0]!.c);
async function doiCoNguoiCho(soNguoi: number) {
  for (let i = 0; i < 200; i++) {
    if ((await soDangCho()) >= soNguoi) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return false;
}
/** Giữ khoá cặp trong một giao dịch ngoài, chạy `trongKhiGiu`, rồi nhả. */
async function giuKhoaCap(hs: string, courseId: string, trongKhiGiu: () => Promise<void>) {
  await db.$transaction(
    async (tx) => {
      await khoaTuVanQuyen(tx, hs, courseId);
      await trongKhiGiu();
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}
const amPool = () => Promise.all(Array.from({ length: 6 }, () => db.$queryRaw`SELECT pg_sleep(0.05)::text AS x`));

describe.skipIf(!RUN_DB_TESTS)("[KC1-DB] hai kỳ quyền miễn phí / trả phí (Postgres thật)", () => {
  const cu = process.env.ELEARNING_ONLINE_ENABLED;
  beforeAll(async () => {
    await don();
    admin = (await db.user.create({ data: { name: `${P}admin`, email: `ci-kc1-admin-${Date.now()}@example.test`, role: "SUPER_ADMIN" }, select: { id: true } })).id;
    process.env.ELEARNING_ONLINE_ENABLED = "true";
    await datThamSo("freemode.selfClaim.enabled", true);
    await datThoiHanGiu(0);
  }, 120_000);
  afterAll(async () => {
    await datThoiHanGiu(0);
    await datThamSo("freemode.selfClaim.enabled", false);
    if (cu === undefined) delete process.env.ELEARNING_ONLINE_ENABLED;
    else process.env.ELEARNING_ONLINE_ENABLED = cu;
    await don();
  }, 120_000);

  // ───────────── Thứ tự giữa hai nguồn ─────────────

  it.each([false, true])("[KC1-DB-01] 🔴 FREE → PAID (khoá cho gia hạn = %s): giá MUA MỚI = giá bán; tiền về ⇒ kỳ trả phí tính TỪ LÚC KÍCH HOẠT, không cộng hạn miễn phí; kỳ miễn phí giữ nguyên; không bao giờ REJECTED", async (choGiaHan) => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6, giaHan: choGiaHan });
    const t0 = utc(2026, 9, 5);
    expect((await tuNhan(hs, k.courseId, t0)).ok).toBe(true);
    const hanMienPhi = cong(6, t0);

    const xt = await xemTruocDonOnline(db, { parentUserId: ph, now: NOW, gioHang: [{ courseId: k.courseId, studentId: hs }] });
    expect(xt).toMatchObject({ ok: true, tongTien: 500_000 });
    if (!xt.ok) return;
    expect(xt.dong[0]).toMatchObject({ loaiMua: "MUA", donGia: 500_000, hetHanTraPhiMoi: cong(6, NOW).toISOString(), hetHanMoi: cong(6, NOW).toISOString(), quyenMienPhi: { hetHanLuc: hanMienPhi.toISOString() } });
    expect((await docKhoaMuaDuocChoCon(db, { parentUserId: ph, studentId: hs, now: NOW }))!.find((x) => x.courseId === k.courseId)).toMatchObject({ trangThai: "MUA_DUOC", gia: 500_000 });

    const d = await datDon(ph, hs, k.courseId);
    expect(d.dong[0]).toMatchObject({ loaiMua: "MUA", thanhTien: 500_000 });
    const kq = await thuVaCap(d.orderId, 500_000, NOW);
    expect(kq.dong.map((x) => x.ketQua)).toEqual(["DA_CAP"]);
    expect(await trangThaiGrant(d.orderId)).toEqual({ status: "GRANTED", lastErrorCode: null });

    const s = await ky(hs, k.courseId);
    expect(s.doiCu).toBe(false);
    expect(s.traPhi).toEqual({ batDau: NOW, hetHan: cong(6, NOW), anchorDay: 20, thuHoiLuc: null });
    expect(s.mienPhi).toEqual({ batDau: t0, hetHan: hanMienPhi, anchorDay: 5, thuHoiLuc: null });
    expect(s.r).toMatchObject({ status: "ACTIVE", source: "PURCHASE", expiresAt: cong(6, NOW), anchorDay: 20, startsAt: t0 });
    expect((await suKien(hs, k.courseId)).map((e) => [e.kind, e.source, e.orderId])).toEqual([["GRANTED", "FREE_GRANT", null], ["GRANTED", "PURCHASE", d.orderId]]);
    // một người vừa nhận miễn phí vừa mua KHÔNG bị đếm thành hai «quyền mới»
    const bc = (await docBaoCaoKhoa(db, k.courseId, NOW))!;
    expect(bc.quyenMoiTheoThang.reduce((a, b) => a + b.so, 0)).toBe(1);
    expect(bc.theoNguon).toEqual({ muaKhoa: 1, capMienPhi: 1 });
    const loc = async (nguon: "PURCHASE" | "FREE_GRANT") => (await docHocVienTrongKhoa(db, { courseId: k.courseId, nguon }, { now: NOW, xemPii: false })).nhom.flatMap((g) => g.hocVien);
    expect((await loc("PURCHASE"))[0]).toMatchObject({ studentId: hs, nguonNhan: "Mua khoá · Cấp miễn phí", coKyTraPhi: true, coKyMienPhi: true });
    expect((await loc("FREE_GRANT")).map((x) => x.studentId)).toEqual([hs]);
  });

  it("[KC1-DB-02] 🔴 PAID → FREE: còn quyền trả phí thì KHÔNG nhận thêm miễn phí — không sự kiện mới, hạn không đổi; quyền trả phí đã hết hạn cũng không tự nhận lại", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    const d = await datDon(ph, hs, k.courseId);
    await thuVaCap(d.orderId, 500_000, NOW);
    const truoc = await dongQuyen(hs, k.courseId);
    expect(await tuNhan(hs, k.courseId, new Date(NOW.getTime() + NGAY))).toEqual({ ok: false, ma: "DA_TUNG_CO_QUYEN" });
    expect(await tuNhan(hs, k.courseId, utc(2028, 1, 1))).toEqual({ ok: false, ma: "DA_TUNG_CO_QUYEN" });
    expect(await dongQuyen(hs, k.courseId)).toEqual(truoc);
    expect(await suKien(hs, k.courseId)).toHaveLength(1);
  });

  it("[KC1-DB-03] 🔴 PENDING → FREE → PAID: đơn đang chờ chặn tự nhận (kèm mã đơn); tiền về ⇒ cấp đúng kỳ trả phí", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    const d = await datDon(ph, hs, k.courseId);
    expect(await tuNhan(hs, k.courseId, NOW)).toEqual({ ok: false, ma: "DANG_CO_DON_CHO_THANH_TOAN", donCho: { orderId: d.orderId, orderCode: d.orderCode } });
    expect(await dongQuyen(hs, k.courseId)).toBeNull();
    // đã thu đủ mà quyền CHƯA cấp (đang chờ thử lại) vẫn giữ chỗ
    await db.payment.create({ data: { orderId: d.orderId, amount: 500_000, method: "BANK_TRANSFER", paidDate: NOW } });
    await db.order.update({ where: { id: d.orderId }, data: { status: "CONFIRMED" } });
    expect(await tuNhan(hs, k.courseId, NOW)).toMatchObject({ ok: false, ma: "DANG_CO_DON_CHO_THANH_TOAN" });
    await capQuyenOnlineChoDon(db, d.orderId, NOW);
    const s = await ky(hs, k.courseId);
    expect(s.traPhi).toMatchObject({ batDau: NOW, hetHan: cong(6, NOW) });
    expect(s.mienPhi).toBeNull();
  });

  it("[KC1-DB-04] 🔴 huỷ đơn đang chờ ⇒ nhận được ngay (chặn không vô thời hạn); tiền về SAU khi huỷ: ở lại hàng đối soát, nhìn thấy, không cấp quyền trả phí, không đụng quyền miễn phí", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    const d = await datDon(ph, hs, k.courseId);
    const tien = await veTien(d.orderId, 500_000);
    expect(await huyDonOnlineChuaThanhToan(db, { parentUserId: ph, orderId: d.orderId, now: NOW })).toEqual({ ok: true, daHuyTruocDo: false });
    expect((await tuNhan(hs, k.courseId, NOW)).ok).toBe(true);
    const truoc = await dongQuyen(hs, k.courseId);
    expect((await tien.goi()).status).toBe("UNMATCHED");
    await doiSoatCapQuyenOnline(db, new Date(), { gioiHan: 100 });
    const gd = await db.bankTransaction.findFirstOrThrow({ where: { providerTxnId: { contains: tien.ma } } });
    expect(gd).toMatchObject({ status: "UNMATCHED", amount: 500_000 });
    expect(await db.payment.count({ where: { orderId: d.orderId } })).toBe(0);
    expect(await dongQuyen(hs, k.courseId)).toEqual(truoc);
    expect((await docHangDoiCapQuyenOnline(db, { gioiHan: 100 })).daHuyNhungCoTien.find((x) => x.orderId === d.orderId)).toMatchObject({ choDoiSoat: 500_000 });
  });

  it("[KC1-DB-05] 🔴 K1: kỳ miễn phí xuất hiện KHI đơn đang chờ (quản trị tặng) rồi tiền về, khoá TẮT gia hạn ⇒ GRANTED (không REJECTED); kỳ trả phí từ lúc trả; kỳ miễn phí giữ nguyên", async () => {
    for (const choGiaHan of [false, true]) {
      const { ph, hs } = await gia();
      const k = await dungKhoa({ thang: 6, giaHan: choGiaHan });
      const d = await datDon(ph, hs, k.courseId);
      const t0 = new Date(NOW.getTime() - NGAY);
      expect((await capTay(hs, k.courseId, t0)).ok).toBe(true);
      const kq = await thuVaCap(d.orderId, 500_000, NOW);
      expect(kq.dong.map((x) => x.ketQua), String(choGiaHan)).toEqual(["DA_CAP"]);
      const s = await ky(hs, k.courseId);
      expect(s.traPhi).toMatchObject({ batDau: NOW, hetHan: cong(6, NOW) });
      expect(s.mienPhi).toMatchObject({ batDau: t0, hetHan: cong(6, t0) });
    }
  });

  it("[KC1-DB-06] 🔴 người đang giữ MIỄN PHÍ TRỌN ĐỜI bị chặn TRƯỚC khi trả tiền (tạo đơn · xem trước · danh sách · kiểm checkout), không sinh đơn nào", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: null });
    expect((await tuNhan(hs, k.courseId, NOW)).ok).toBe(true);
    const gioHang = [{ courseId: k.courseId, studentId: hs }];
    expect(await taoDonOnline(db, { parentUserId: ph, now: NOW, gioHang })).toMatchObject({ ok: false, ma: "DA_TRON_DOI" });
    expect(await xemTruocDonOnline(db, { parentUserId: ph, now: NOW, gioHang })).toMatchObject({ ok: false, ma: "DA_TRON_DOI" });
    expect((await docKhoaMuaDuocChoCon(db, { parentUserId: ph, studentId: hs, now: NOW }))!.find((x) => x.courseId === k.courseId)).toMatchObject({ trangThai: "TRON_DOI", gia: null });
    expect(await traCuuKhoaOnline(k.courseId, { id: hs, ngaySinh: null })).toEqual({ trangThai: "DA_CO_QUYEN_VINH_VIEN" });
    expect(await db.order.count({ where: { createdById: ph } })).toBe(0);
  });

  it("[KC1-DB-07] 🔴 đơn đặt TRƯỚC khi được tặng miễn phí trọn đời: tiền đã về thì VẪN cấp quyền trả phí (cổng chặn chỉ đứng trước tiền)", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: null });
    const d = await datDon(ph, hs, k.courseId);
    expect((await capTay(hs, k.courseId, new Date(NOW.getTime() - NGAY))).ok).toBe(true);
    expect((await thuVaCap(d.orderId, 500_000, NOW)).dong.map((x) => x.ketQua)).toEqual(["DA_CAP"]);
    const s = await ky(hs, k.courseId);
    expect(s.traPhi).toMatchObject({ hetHan: null, thuHoiLuc: null });
    expect(s.mienPhi).toMatchObject({ hetHan: null, thuHoiLuc: null });
  });

  it("[KC1-DB-08] 🔴 quản trị tặng thêm CHỈ cộng kỳ miễn phí (từ hạn miễn phí / từ lúc tặng, không nối sau kỳ trả phí), kỳ trả phí không đổi một mili giây", async () => {
    const { hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    expect((await mua(hs, k.courseId, utc(2026, 10, 20))).ok).toBe(true);
    const traPhi = (await ky(hs, k.courseId)).traPhi;
    expect((await capTay(hs, k.courseId, NOW, "GIA_HAN")).ok).toBe(true);
    let s = await ky(hs, k.courseId);
    expect(s.traPhi).toEqual(traPhi);
    expect(s.mienPhi).toMatchObject({ batDau: NOW, hetHan: cong(6, NOW) });
    expect((await capTay(hs, k.courseId, new Date(NOW.getTime() + NGAY))).ok).toBe(true); // tặng lần hai: nối từ hạn MIỄN PHÍ
    s = await ky(hs, k.courseId);
    expect(s.traPhi).toEqual(traPhi);
    expect(s.mienPhi).toMatchObject({ batDau: NOW, hetHan: cong(12, NOW) });
    expect(s.r).toMatchObject({ source: "FREE_GRANT", expiresAt: cong(12, NOW) });
  });

  it("[KC1-DB-09] 🔴 gia hạn kỳ TRẢ PHÍ khi có kỳ miễn phí dài hơn: nối từ hạn trả phí, theo ngày neo trả phí (31 → tháng ngắn không trôi)", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 3, giaHan: true });
    const t31 = utc(2026, 8, 31);
    expect((await mua(hs, k.courseId, t31)).ok).toBe(true); // → 30/11/2026, neo 31
    for (let i = 0; i < 4; i++) expect((await capTay(hs, k.courseId, utc(2026, 11, 5))).ok).toBe(true); // miễn phí tới 05/11/2027
    expect((await ky(hs, k.courseId)).traPhi).toMatchObject({ anchorDay: 31 });
    const d = await datDon(ph, hs, k.courseId, NOW);
    expect(d.dong[0]).toMatchObject({ loaiMua: "GIA_HAN", donGia: 200_000 });
    await thuVaCap(d.orderId, 200_000, NOW);
    const s = await ky(hs, k.courseId);
    const hanCu = cong(3, t31);
    const mongDoi = tinhHanMoi({ ky: { loai: "THANG", soThang: 3 }, now: NOW, hanHienTai: hanCu, anchorDay: 31 }).hetHan!;
    expect(s.traPhi!.hetHan).toEqual(mongDoi);
    expect(new Date(mongDoi.getTime() + 7 * 3600_000).getUTCDate()).toBe(28); // 28/02/2027
    expect(s.mienPhi!.hetHan!.getTime()).toBeGreaterThan(mongDoi.getTime());
    expect(s.r).toMatchObject({ source: "FREE_GRANT", expiresAt: s.mienPhi!.hetHan });
    expect((await suKien(hs, k.courseId)).at(-1)).toMatchObject({ kind: "RENEWED", source: "PURCHASE", orderId: d.orderId });
  });

  // ───────────── Hoàn tiền + thu hồi ─────────────

  it("[KC1-DB-10] 🔴 HOÀN HẾT khoá đã mua (yêu cầu → duyệt → chi): chỉ cắt quyền trả phí; quyền miễn phí còn hạn giữ nguyên, vẫn học được tới đúng hạn miễn phí; webhook gửi lại sau hoàn KHÔNG mở lại", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    const t0 = truocDay(75);
    expect((await tuNhan(hs, k.courseId, t0)).ok).toBe(true);
    const d = await datDon(ph, hs, k.courseId, new Date());
    const tien = await veTien(d.orderId, 500_000);
    expect((await tien.goi()).status).toBe("MATCHED");
    expect((await trangThaiGrant(d.orderId)).status).toBe("GRANTED");
    const mienPhi = (await ky(hs, k.courseId)).mienPhi;

    const hoan = await hoanHet(d.orderId, d.itemId, 500_000);
    expect(hoan.quyen).toEqual({ daThuHoi: true, canXuLyTay: false });
    const s = await ky(hs, k.courseId);
    expect(s.traPhi!.thuHoiLuc).not.toBeNull();
    expect(s.mienPhi).toEqual(mienPhi);
    expect(s.r).toMatchObject({ status: "ACTIVE", source: "FREE_GRANT", expiresAt: cong(6, t0), revokedAt: null });
    expect(await conHoc(ph, hs, k, new Date())).toEqual({ ok: true });
    expect(await conHoc(ph, hs, k, new Date(cong(6, t0).getTime() + 1))).toEqual({ ok: false, ma: "HET_HAN" });
    expect((await suKien(hs, k.courseId)).at(-1)).toMatchObject({ kind: "REVOKED", source: "PURCHASE" });
    // gửi lại: webhook, hích, cron
    await tien.goi();
    await hichCapQuyenHocChoDon(d.orderId, "WEBHOOK_CU", new Date());
    await doiSoatCapQuyenOnline(db, new Date(), { gioiHan: 100 });
    expect((await ky(hs, k.courseId)).traPhi!.thuHoiLuc).not.toBeNull();
    expect(await suKien(hs, k.courseId)).toHaveLength(3);
    // mua lại sau hoàn: vẫn là MUA mới giá bán, kỳ miễn phí vẫn nguyên
    const lai = await datDon(ph, hs, k.courseId, new Date());
    expect(lai.dong[0]).toMatchObject({ loaiMua: "MUA", donGia: 500_000 });
  });

  it("[KC1-DB-11] hoàn hết khi quyền miễn phí đã hết hạn (hoặc không có) ⇒ khoá bị cắt như trước", async () => {
    for (const coMienPhiCu of [true, false]) {
      const { ph, hs } = await gia();
      const k = await dungKhoa({ thang: 6 });
      if (coMienPhiCu) expect((await tuNhan(hs, k.courseId, utc(2025, 1, 1))).ok).toBe(true);
      const d = await datDon(ph, hs, k.courseId, new Date());
      const tien = await veTien(d.orderId, 500_000);
      expect((await tien.goi()).status).toBe("MATCHED");
      await hoanHet(d.orderId, d.itemId, 500_000);
      expect((await dongQuyen(hs, k.courseId))!.status, String(coMienPhiCu)).toBe("REVOKED");
      expect(await conHoc(ph, hs, k, new Date())).toEqual({ ok: false, ma: "DA_THU_HOI" });
      expect(await docKhoaOnlineCuaHocVien(db, { parentUserId: ph, studentId: hs, now: new Date() })).toEqual([]);
    }
  });

  it.each(["DONG_DOI_CU_NHAN_MIEN_PHI", "KY_TRA_PHI_DA_BI_THU_HOI"] as const)("[KC1-DB-33] 🔴 hoàn hết mà KHÔNG cắt được kỳ trả phí (%s) ⇒ không đánh dấu «đã thu hồi quyền», phải chuyển người xử lý tay (kể cả khi gọi lại)", async (tinhHuong) => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    const d = await datDon(ph, hs, k.courseId, new Date());
    expect((await (await veTien(d.orderId, 500_000)).goi()).status).toBe("MATCHED");
    expect((await trangThaiGrant(d.orderId)).status).toBe("GRANTED");
    if (tinhHuong === "DONG_DOI_CU_NHAN_MIEN_PHI") {
      // hình dòng mã cũ để lại (lỗi K1): thời gian ĐÃ MUA nằm trong một dòng mang nhãn miễn phí, 8 cột kỳ trống
      await db.onlEntitlement.update({ where: { studentId_courseId: { studentId: hs, courseId: k.courseId } }, data: { source: "FREE_GRANT", paidStartsAt: null, paidExpiresAt: null, paidAnchorDay: null, paidRevokedAt: null, freeStartsAt: null, freeExpiresAt: null, freeAnchorDay: null, freeRevokedAt: null } });
      expect((await ky(hs, k.courseId)).traPhi).toBeNull();
    } else {
      expect((await thuHoiQuyenHoc(db, { studentId: hs, courseId: k.courseId, reason: "Thu hồi riêng trả phí trước hoàn", idempotencyKey: `ci-kc1-33-${++n}`, now: new Date(), pham: "TRA_PHI", choPhepCatTraPhi: true })).ok).toBe(true);
    }
    const quyenTruoc = await dongQuyen(hs, k.courseId);
    const suKienTruoc = (await suKien(hs, k.courseId)).length;

    const hoan = await hoanHet(d.orderId, d.itemId, 500_000);
    expect(hoan.quyen).toEqual({ daThuHoi: false, canXuLyTay: true });
    const yeuCau = () => db.refundRequest.findUniqueOrThrow({ where: { id: hoan.yeuCauId }, select: { status: true, canXuLyQuyen: true, quyenDaThuHoiLuc: true } });
    expect(await yeuCau()).toEqual({ status: "PAID", canXuLyQuyen: true, quyenDaThuHoiLuc: null });
    const lai = await chiHoanOnline(db, { id: hoan.yeuCauId, actorId: admin, actorName: "Chi", method: "BANK_TRANSFER", paidDate: new Date(), now: new Date() });
    expect(lai).toMatchObject({ ok: true, quyen: { daThuHoi: false, canXuLyTay: true } });
    expect(await yeuCau()).toEqual({ status: "PAID", canXuLyQuyen: true, quyenDaThuHoiLuc: null });
    expect(await dongQuyen(hs, k.courseId)).toEqual(quyenTruoc);
    expect(await suKien(hs, k.courseId)).toHaveLength(suKienTruoc);
    expect(await db.payment.count({ where: { orderId: d.orderId, amount: { lt: 0 } } })).toBe(1);
  });

  it("[KC1-DB-12] 🔴 quản trị tặng 6 tháng lên quyền trả phí rồi hoàn ⇒ chỉ còn đúng [lúc tặng, +6 tháng] — không «nuốt» quãng đã hoàn", async () => {
    const { hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    expect((await mua(hs, k.courseId, utc(2026, 10, 20))).ok).toBe(true);
    expect((await capTay(hs, k.courseId, NOW)).ok).toBe(true);
    expect(await thuHoiQuyenHoc(db, { studentId: hs, courseId: k.courseId, reason: "Hoàn tiền theo yêu cầu", idempotencyKey: `ci-kc1-th12-${++n}`, now: NOW, pham: "TRA_PHI", choPhepCatTraPhi: true })).toMatchObject({ ok: true, conQuyen: true });
    expect((await dongQuyen(hs, k.courseId))!).toMatchObject({ status: "ACTIVE", expiresAt: cong(6, NOW), source: "FREE_GRANT" });
  });

  it("[KC1-DB-13] 🔴 thu hồi qua ACTION quản trị: ba phạm vi đúng kỳ; sai quyền bị từ chối; vắng `pham` = toàn bộ; cùng khoá khác phạm vi không báo thành công", async () => {
    const mocMienPhi = truocDay(75); // action dùng đồng hồ thật ⇒ mọi mốc phải tương đối
    const dung = async () => {
      const { ph, hs } = await gia();
      const k = await dungKhoa({ thang: 6 });
      expect((await tuNhan(hs, k.courseId, mocMienPhi)).ok).toBe(true);
      expect((await mua(hs, k.courseId, truocDay(1))).ok).toBe(true);
      return { ph, hs, k };
    };
    // Ca này canh BA PHẠM VI cắt đúng kỳ, nên vai Đào tạo được cấp THÊM quyền trả phí (Owner 30/11); phía thiếu quyền do `[KC1-TP-*]` canh.
    const goi = (x: { hs: string; k: { courseId: string } }, pham: string | undefined, khoa: string, vai = "TRAINING") => {
      const actor = actorCua(vai);
      if (vai === "TRAINING") actor.grantsAllow.add("onl:student:revoke-paid");
      return runAction(cauHinhThuHoiQuyen, actor, { courseId: x.k.courseId, studentId: x.hs, idempotencyKey: khoa, ...(pham ? { pham } : {}) }, { actorName: "Người thử KC1", reason: "Kiểm thử KC-1 thu hồi quyền" });
    };

    const a = await dung();
    for (const vai of ["HO_ACCOUNTANT", "CENTER_MANAGER", "HO_MARKETING", "CENTER_SALES_CSM", "PARENT"]) {
      const r = await goi(a, "TRA_PHI", `ci-kc1-13-${vai}`, vai);
      expect(r.res.ok ? "OK" : r.res.error.code, vai).toBe("PERMISSION_DENIED");
    }
    expect(await suKien(a.hs, a.k.courseId)).toHaveLength(2);
    // riêng MIỄN PHÍ
    const r1 = await goi(a, "MIEN_PHI", "ci-kc1-13-mp-0001");
    expect(r1.res).toMatchObject({ ok: true, data: { conQuyen: true, daXuLyTruocDo: false } });
    let s = await ky(a.hs, a.k.courseId);
    expect(s.mienPhi!.thuHoiLuc).not.toBeNull();
    expect(s.traPhi!.thuHoiLuc).toBeNull();
    expect(s.r).toMatchObject({ status: "ACTIVE", source: "PURCHASE" });
    // gửi lại cùng khoá cùng phạm vi ⇒ ok «đã xử lý»; cùng khoá KHÁC phạm vi ⇒ lỗi, không ghi
    expect((await goi(a, "MIEN_PHI", "ci-kc1-13-mp-0001")).res).toMatchObject({ ok: true, data: { daXuLyTruocDo: true } });
    const khac = await goi(a, "TRA_PHI", "ci-kc1-13-mp-0001");
    expect(khac.res.ok ? "OK" : khac.res.error.code).toBe("KHOA_IDEMPOTENCY_KHONG_HOP_LE");
    expect((await ky(a.hs, a.k.courseId)).traPhi!.thuHoiLuc).toBeNull();
    const lap = await goi(a, "MIEN_PHI", "ci-kc1-13-mp-0002");
    expect(lap.res.ok ? "OK" : lap.res.error.code).toBe("DA_THU_HOI");

    // riêng TRẢ PHÍ
    const b = await dung();
    expect((await goi(b, "TRA_PHI", "ci-kc1-13-tp-0001")).res).toMatchObject({ ok: true, data: { conQuyen: true } });
    s = await ky(b.hs, b.k.courseId);
    expect(s.traPhi!.thuHoiLuc).not.toBeNull();
    expect(s.mienPhi!.thuHoiLuc).toBeNull();
    expect(s.r).toMatchObject({ status: "ACTIVE", source: "FREE_GRANT", expiresAt: cong(6, mocMienPhi) });

    // TOÀN BỘ (và vắng `pham` = toàn bộ)
    for (const pham of ["TAT_CA", undefined]) {
      const c = await dung();
      expect((await goi(c, pham, `ci-kc1-13-all-${++n}`)).res).toMatchObject({ ok: true, data: { conQuyen: false } });
      s = await ky(c.hs, c.k.courseId);
      expect(s.r.status).toBe("REVOKED");
      expect(s.traPhi!.thuHoiLuc).not.toBeNull();
      expect(s.mienPhi!.thuHoiLuc).not.toBeNull();
      expect(await conHoc(c.ph, c.hs, c.k, new Date())).toEqual({ ok: false, ma: "DA_THU_HOI" });
    }
    // phạm vi không có kỳ tương ứng
    const e = await gia();
    const k2 = await dungKhoa({ thang: 6 });
    expect((await tuNhan(e.hs, k2.courseId, NOW)).ok).toBe(true);
    const r2 = await goi({ hs: e.hs, k: k2 }, "TRA_PHI", "ci-kc1-13-khong-co-ky");
    expect(r2.res.ok ? "OK" : r2.res.error.code).toBe("KHONG_CO_KY_DE_THU_HOI");
    expect((await dongQuyen(e.hs, k2.courseId))!.status).toBe("ACTIVE");
  });

  it("[KC1-DB-14] action CẤP của quản trị vẫn đi kỳ miễn phí (qua runAction)", async () => {
    const { hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    expect((await mua(hs, k.courseId, truocDay(31))).ok).toBe(true);
    const truoc = (await ky(hs, k.courseId)).traPhi;
    const r = await chay(cauHinhCapQuyen, "TRAINING", { courseId: k.courseId, studentId: hs, loai: "GIA_HAN", idempotencyKey: `ci-kc1-14-${++n}` });
    expect(r.res.ok).toBe(true);
    const s = await ky(hs, k.courseId);
    expect(s.traPhi).toEqual(truoc);
    expect(s.mienPhi).not.toBeNull();
  });

  // ───────────── Dữ liệu đời cũ ─────────────

  it("[KC1-DB-15] 🔴 dòng ĐỜI CŨ (8 cột NULL) đọc thành một kỳ theo nguồn; lượt ghi đầu tách cột mà không đổi hiệu lực; dòng bị mã cũ/ghi tay đổi ⇒ cột hiệu lực thắng, không hồi sinh quyền đã thu hồi", async () => {
    const k = await dungKhoa({ thang: 6 });
    const cuTraPhi = await gia();
    const het = utc(2027, 3, 1);
    await db.onlEntitlement.create({ data: { studentId: cuTraPhi.hs, courseId: k.courseId, status: "ACTIVE", source: "PURCHASE", startsAt: utc(2026, 9, 1), expiresAt: het, anchorDay: 1 } });
    let s = await ky(cuTraPhi.hs, k.courseId);
    expect(s).toMatchObject({ doiCu: true, mienPhi: null, traPhi: { hetHan: het, anchorDay: 1, thuHoiLuc: null } });
    expect((await capTay(cuTraPhi.hs, k.courseId, NOW)).ok).toBe(true);
    s = await ky(cuTraPhi.hs, k.courseId);
    expect(s).toMatchObject({ doiCu: false, traPhi: { batDau: utc(2026, 9, 1), hetHan: het }, mienPhi: { hetHan: cong(6, NOW) } });
    expect(s.r.expiresAt).toEqual(cong(6, NOW));

    // mã cũ thu hồi CẢ dòng (chỉ đụng status/revoked*) sau khi đã có hai kỳ
    await db.onlEntitlement.update({ where: { id: s.r.id }, data: { status: "REVOKED", revokedAt: NOW, revokedReason: "Mã cũ thu hồi toàn bộ quyền" } });
    expect((await ky(cuTraPhi.hs, k.courseId)).doiCu).toBe(true);
    expect((await capTay(cuTraPhi.hs, k.courseId, new Date(NOW.getTime() + NGAY))).ok).toBe(true);
    s = await ky(cuTraPhi.hs, k.courseId);
    expect(s.traPhi, "quyền trả phí đã bị thu hồi không được sống lại").toBeNull();
    expect(s.mienPhi).toMatchObject({ batDau: new Date(NOW.getTime() + NGAY) });

    // mã cũ gia hạn (đổi expiresAt) ⇒ hạn mới không bị cột kỳ đè mất
    const xa = utc(2030, 1, 1);
    await db.onlEntitlement.update({ where: { id: s.r.id }, data: { expiresAt: xa } });
    expect((await mua(cuTraPhi.hs, k.courseId, NOW)).ok).toBe(true);
    s = await ky(cuTraPhi.hs, k.courseId);
    expect(s.r.expiresAt).toEqual(xa);

    // dòng cũ miễn phí: mua ⇒ MUA mới, kỳ miễn phí giữ hạn
    const cuMienPhi = await gia();
    await db.onlEntitlement.create({ data: { studentId: cuMienPhi.hs, courseId: k.courseId, status: "ACTIVE", source: "FREE_GRANT", startsAt: utc(2026, 9, 1), expiresAt: het, anchorDay: 1 } });
    expect(await xemTruocDonOnline(db, { parentUserId: cuMienPhi.ph, now: NOW, gioHang: [{ courseId: k.courseId, studentId: cuMienPhi.hs }] })).toMatchObject({ ok: true, dong: [{ loaiMua: "MUA", donGia: 500_000 }] });
    expect((await mua(cuMienPhi.hs, k.courseId, NOW)).ok).toBe(true);
    expect(await ky(cuMienPhi.hs, k.courseId)).toMatchObject({ mienPhi: { hetHan: het }, traPhi: { batDau: NOW, hetHan: cong(6, NOW) } });
  });

  // ───────────── Đua + gửi lại ─────────────

  it("[KC1-DB-16] 🔴 webhook gửi lại nhiều lần + hích + cron CHẠY SONG SONG trên đơn FREE → PAID: đúng một sự kiện mua, kỳ trả phí cộng một lần, giá trị miễn phí không đổi", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6, giaHan: true });
    expect((await tuNhan(hs, k.courseId, truocDay(75))).ok).toBe(true);
    const mienPhi = (await ky(hs, k.courseId)).mienPhi;
    const d = await datDon(ph, hs, k.courseId, new Date());
    const tien = await veTien(d.orderId, 500_000);
    await amPool();
    await Promise.allSettled([tien.goi(), tien.goi(), tien.goi()]);
    await Promise.all([hichCapQuyenHocChoDon(d.orderId, "WEBHOOK_CU", new Date()), hichCapQuyenHocChoDon(d.orderId, "WEBHOOK_CU", new Date()), doiSoatCapQuyenOnline(db, new Date(), { gioiHan: 100 }), capQuyenOnlineChoDon(db, d.orderId, new Date())]);
    expect((await trangThaiGrant(d.orderId)).status).toBe("GRANTED");
    expect(await db.onlEntitlementEvent.count({ where: { idempotencyKey: khoaIdempotencyCapOnline(d.itemId) } })).toBe(1);
    const s = await ky(hs, k.courseId);
    expect(s.traPhi!.hetHan).toEqual(cong(6, s.traPhi!.batDau));
    expect(s.mienPhi).toEqual(mienPhi);
    expect(await suKien(hs, k.courseId)).toHaveLength(2);
    expect(await db.payment.count({ where: { orderId: d.orderId } })).toBe(1);
  });

  it("[KC1-DB-17] 🔴 quản trị tặng miễn phí ĐUA với tiền về cùng cặp (nhiều vòng): mọi vòng kỳ trả phí đúng [lúc trả, +6 tháng], kỳ miễn phí đúng [lúc tặng, +6 tháng], không REJECTED", async () => {
    const k = await dungKhoa({ thang: 6 });
    for (let vong = 0; vong < 6; vong++) {
      const { ph, hs } = await gia();
      const d = await datDon(ph, hs, k.courseId);
      await db.payment.create({ data: { orderId: d.orderId, amount: 500_000, method: "BANK_TRANSFER", paidDate: NOW } });
      const tang = new Date(NOW.getTime() - 3600_000);
      await amPool();
      const [cap, tay] = await Promise.all([capQuyenOnlineChoDon(db, d.orderId, NOW), capTay(hs, k.courseId, tang)]);
      expect(tay.ok, `vòng ${vong}`).toBe(true);
      expect(cap.dong.map((x) => x.ketQua), `vòng ${vong}`).toEqual(["DA_CAP"]);
      const s = await ky(hs, k.courseId);
      expect(s.traPhi, `vòng ${vong}`).toMatchObject({ batDau: NOW, hetHan: cong(6, NOW) });
      expect(s.mienPhi, `vòng ${vong}`).toMatchObject({ batDau: tang, hetHan: cong(6, tang) });
      expect(s.doiCu).toBe(false);
    }
  });

  it("[KC1-DB-18] 🔴 chen TẤT ĐỊNH — đặt đơn xếp hàng TRƯỚC tự nhận trên khoá cặp ⇒ tự nhận thấy đơn và bị từ chối (không bao giờ «đơn tạo trước + nhận thành công»)", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    let dat!: ReturnType<typeof taoDonOnline>;
    let nhan!: ReturnType<typeof tuNhan>;
    await giuKhoaCap(hs, k.courseId, async () => {
      dat = taoDonOnline(db, { parentUserId: ph, now: NOW, gioHang: [{ courseId: k.courseId, studentId: hs }] });
      expect(await doiCoNguoiCho(1), "tạo đơn phải xếp hàng trên khoá cặp").toBe(true);
      nhan = tuNhan(hs, k.courseId, NOW);
      expect(await doiCoNguoiCho(2)).toBe(true);
    });
    expect((await dat).ok).toBe(true);
    expect(await nhan).toMatchObject({ ok: false, ma: "DANG_CO_DON_CHO_THANH_TOAN" });
    expect(await dongQuyen(hs, k.courseId)).toBeNull();
  });

  it("[KC1-DB-19] 🔴 chen TẤT ĐỊNH chiều kia — nhận miễn phí TRỌN ĐỜI commit trước khi giao dịch tạo đơn kịp ghi (cổng ngoài giao dịch đã qua) ⇒ xét lại dưới khoá, không sinh đơn", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: null });
    let dat!: ReturnType<typeof taoDonOnline>;
    let nhan!: ReturnType<typeof tuNhan>;
    await giuKhoaCap(hs, k.courseId, async () => {
      nhan = tuNhan(hs, k.courseId, NOW);
      expect(await doiCoNguoiCho(1)).toBe(true);
      dat = taoDonOnline(db, { parentUserId: ph, now: NOW, gioHang: [{ courseId: k.courseId, studentId: hs }] });
      expect(await doiCoNguoiCho(2), "tạo đơn phải xếp hàng trên khoá cặp").toBe(true);
    });
    expect((await nhan).ok).toBe(true);
    expect(await dat).toMatchObject({ ok: false, ma: "DA_TRON_DOI" });
    expect(await db.order.count({ where: { createdById: ph } })).toBe(0);
  });

  it("[KC1-DB-20] đồng thời FREE / PAID không dàn dựng (nhiều vòng): mỗi vòng đúng một trong hai kết cục hợp lệ, không cấp đôi", async () => {
    const k = await dungKhoa({ thang: 6 });
    for (let vong = 0; vong < 8; vong++) {
      const { ph, hs } = await gia();
      await amPool();
      const [dat, nhan] = await Promise.all([taoDonOnline(db, { parentUserId: ph, now: NOW, gioHang: [{ courseId: k.courseId, studentId: hs }] }), tuNhan(hs, k.courseId, NOW)]);
      expect(dat.ok, `vòng ${vong}: đặt đơn mua hợp lệ ở cả hai thứ tự`).toBe(true);
      if (!nhan.ok) expect(nhan.ma).toBe("DANG_CO_DON_CHO_THANH_TOAN");
      expect(await suKien(hs, k.courseId)).toHaveLength(nhan.ok ? 1 : 0);
    }
  });

  it.each([
    { tu: "MUA", sang: "GIA_HAN", giaCu: 500_000, giaMoi: 200_000 },
    { tu: "GIA_HAN", sang: "MUA", giaCu: 200_000, giaMoi: 500_000 },
  ] as const)("[KC1-DB-32] 🔴 cổng GIÁ — chen TẤT ĐỊNH: quyền đổi SAU bước chốt giá, TRƯỚC lúc ghi đơn ($tu → $sang) ⇒ GIA_DA_DOI, không sinh đơn mang giá cũ", async ({ tu, sang, giaCu, giaMoi }) => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6, giaHan: true });
    const gioHang = [{ courseId: k.courseId, studentId: hs }];
    if (tu === "GIA_HAN") expect((await mua(hs, k.courseId, NOW)).ok).toBe(true);
    expect(await xemTruocDonOnline(db, { parentUserId: ph, now: NOW, gioHang })).toMatchObject({ ok: true, tongTien: giaCu, dong: [{ loaiMua: tu }] });

    // Lượt đổi quyền xếp hàng TRƯỚC trên khoá cặp; tạo đơn chốt giá theo quyền CŨ (đọc ngoài giao dịch) rồi xếp hàng SAU nó.
    let doiQuyen!: Promise<{ ok: boolean }>;
    let dat!: ReturnType<typeof taoDonOnline>;
    await giuKhoaCap(hs, k.courseId, async () => {
      doiQuyen = tu === "MUA" ? mua(hs, k.courseId, NOW) : thuHoiQuyenHoc(db, { studentId: hs, courseId: k.courseId, reason: "Thu hồi kỳ trả phí giữa lúc đặt đơn", idempotencyKey: `ci-kc1-32-${++n}`, now: NOW, pham: "TRA_PHI", choPhepCatTraPhi: true });
      expect(await doiCoNguoiCho(1)).toBe(true);
      dat = taoDonOnline(db, { parentUserId: ph, now: NOW, gioHang });
      expect(await doiCoNguoiCho(2), "tạo đơn phải đã chốt giá và xếp hàng trên khoá cặp").toBe(true);
    });
    expect((await doiQuyen).ok).toBe(true);
    expect(await dat).toMatchObject({ ok: false, ma: "GIA_DA_DOI" });
    expect(await db.order.count({ where: { createdById: ph } })).toBe(0);
    expect(await db.orderOnlineGrant.count({ where: { studentId: hs, courseId: k.courseId } })).toBe(0);
    // đối chứng dương: đặt lại ⇒ qua, đúng loại mua và giá MỚI
    expect(await taoDonOnline(db, { parentUserId: ph, now: NOW, gioHang })).toMatchObject({ ok: true, tongTien: giaMoi, dong: [{ loaiMua: sang, donGia: giaMoi }] });
  });

  // ───────────── Trần suất miễn phí + màn app ─────────────

  it("[KC1-DB-21] 🔴 kỳ miễn phí còn hạn VẪN chiếm suất sau khi đã mua (trần theo phụ huynh và theo học viên); app đếm theo kỳ, hạn miễn phí là hạn của kỳ miễn phí", async () => {
    const { ph, hs } = await gia();
    const a = await dungKhoa({ thang: 6, toiDaKhoaMienPhi: 1 });
    const b = await dungKhoa({ thang: 6, toiDaKhoaMienPhi: 1 });
    const nay = new Date();
    expect((await tuNhan(hs, a.courseId, nay)).ok).toBe(true);
    expect((await mua(hs, a.courseId, nay)).ok).toBe(true);
    // mua thêm làm hạn trả phí quyết định hiệu lực (nguồn dòng = PURCHASE) — suất vẫn bị chiếm
    expect((await mua(hs, a.courseId, nay)).ok).toBe(false); // khoá tắt gia hạn
    expect(await tuNhan(hs, b.courseId, nay)).toEqual({ ok: false, ma: "VUOT_SO_KHOA_MIEN_PHI" });
    const fm = await trangThaiFreeMode({ userId: ph, hocSinhId: null } as never, new Date());
    const toi = fm.hocVien.find((x) => x.id === hs)!;
    expect(toi.quyenOnline).toEqual({ traPhi: 1, mienPhiTuNhan: 1 });
    expect(toi.khoaMienPhiDangCo).toEqual([expect.objectContaining({ courseId: a.courseId, hetHanLuc: cong(6, nay).toISOString() })]);

    await datThamSo("freemode.selfClaim.maxFreeCoursesPerStudent", 1);
    try {
      await expect(tuNhanKhoaMienPhiMobile(hs as never, { userId: ph, hocSinhId: null } as never, b.slug)).rejects.toMatchObject({ code: "KHONG_DU_DIEU_KIEN" });
    } finally {
      await datThamSo("freemode.selfClaim.maxFreeCoursesPerStudent", 0);
    }
    // thu hồi RIÊNG miễn phí ⇒ nhả suất theo phụ huynh
    expect((await thuHoiQuyenHoc(db, { studentId: hs, courseId: a.courseId, reason: "Nhả suất miễn phí để thử", idempotencyKey: `ci-kc1-21-${++n}`, now: new Date(), pham: "MIEN_PHI", choPhepCatTraPhi: true })).ok).toBe(true);
    expect((await tuNhan(hs, b.courseId, new Date())).ok).toBe(true);
  });

  // ───────────── Thời hạn giữ đơn (A4) ─────────────

  const luiGioDat = (orderId: string, soGio: number) => db.order.update({ where: { id: orderId }, data: { createdAt: new Date(Date.now() - soGio * 3_600_000) } });
  const nhanQuaApp = (ph: string, hs: string, slug: string) => tuNhanKhoaMienPhiMobile(hs as never, { userId: ph, hocSinhId: null } as never, slug);

  it("[KC1-DB-22] 🔴 CHƯA cấu hình (0) ⇒ không tự huỷ gì dù đơn treo rất lâu; app nhận mã đơn + đường huỷ; phụ huynh tự huỷ xong nhận được", async () => {
    await datThoiHanGiu(0);
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    const d = await datDon(ph, hs, k.courseId, new Date());
    await luiGioDat(d.orderId, 24 * 365);
    expect(await huyDonOnlineQuaHan(db, { orderId: d.orderId, now: new Date(), soGioGiu: 0 })).toEqual({ ok: false, ma: "CHUA_CAU_HINH" });
    expect(await quetDonOnlineQuaHan(db, { now: new Date(), soGioGiu: 0, gioiHan: 100 })).toMatchObject({ bat: false, daHuy: 0 });
    await expect(nhanQuaApp(ph, hs, k.slug)).rejects.toMatchObject({ code: "DANG_CO_DON_CHO_THANH_TOAN", status: 409, chiTiet: { orderId: d.orderId, orderCode: d.orderCode, duongHuy: `/api/mobile/v1/parent/online-orders/${d.orderId}/cancel` } });
    expect((await db.order.findUniqueOrThrow({ where: { id: d.orderId } })).status).toBe("PENDING_PAYMENT");
    await huyDonOnlineChuaThanhToan(db, { parentUserId: ph, orderId: d.orderId, now: new Date() });
    await expect(nhanQuaApp(ph, hs, k.slug)).resolves.toMatchObject({ daNhanTruocDo: false, quyen: { nguon: "FREE_GRANT" } });
  });

  it("[KC1-DB-23] 🔴 đã cấu hình 72 giờ: chưa tới hạn vẫn chặn; quá hạn + sạch tiền ⇒ tự nhận huỷ đơn NGAY (không cần cron) bằng đường huỷ hợp lệ — đơn, dòng, phiếu, lịch sử còn nguyên", async () => {
    await datThoiHanGiu(72);
    try {
      const { ph, hs } = await gia();
      const k = await dungKhoa({ thang: 6 });
      const d = await datDon(ph, hs, k.courseId, new Date());
      await luiGioDat(d.orderId, 71);
      await expect(nhanQuaApp(ph, hs, k.slug)).rejects.toMatchObject({ code: "DANG_CO_DON_CHO_THANH_TOAN" });
      expect(await huyDonOnlineQuaHan(db, { orderId: d.orderId, now: new Date(), soGioGiu: 72 })).toEqual({ ok: false, ma: "CHUA_HET_HAN" });
      await luiGioDat(d.orderId, 73);
      await expect(nhanQuaApp(ph, hs, k.slug)).resolves.toMatchObject({ daNhanTruocDo: false });
      expect((await db.order.findUniqueOrThrow({ where: { id: d.orderId } })).status).toBe("CANCELLED");
      expect(await db.orderItem.count({ where: { orderId: d.orderId } })).toBe(1);
      expect((await db.paymentRequest.findMany({ where: { orderId: d.orderId } })).map((p) => p.status)).toEqual(["VOID"]);
      expect(await db.orderStatusHistory.findMany({ where: { orderId: d.orderId, toStatus: "CANCELLED" }, select: { changedByUserId: true, changedByName: true } })).toEqual([{ changedByUserId: null, changedByName: "Hệ thống (hết thời hạn giữ đơn)" }]);
      expect(await db.auditLog.count({ where: { entityType: "Order", entityId: d.orderId, action: "CANCEL" } })).toBe(1);
    } finally {
      await datThoiHanGiu(0);
    }
  });

  it("[KC1-DB-24] 🔴 đơn quá hạn nhưng CÓ dấu tiền / bằng chứng chuyển khoản / đang chờ đối soát ⇒ KHÔNG tự huỷ (cron lẫn lúc tự nhận); đơn sạch đứng SAU vẫn được dọn", async () => {
    const k = await dungKhoa({ thang: 6 });
    const dung = async () => {
      const g = await gia();
      const d = await datDon(g.ph, g.hs, k.courseId, new Date());
      await luiGioDat(d.orderId, 200);
      return { ...g, d };
    };
    const thieuTien = await dung(); // chuyển thiếu: đã rót một phần
    expect((await (await veTien(thieuTien.d.orderId, 100_000)).goi()).status).toBe("MATCHED");
    const choDoiSoat = await dung(); // giao dịch mang mã đơn còn nằm hàng chờ
    const phieu = await db.paymentRequest.findFirstOrThrow({ where: { orderId: choDoiSoat.d.orderId }, select: { matchKey: true } });
    await db.bankTransaction.create({ data: { provider: "SEPAY", providerTxnId: `KC1-CHO-${Date.now()}`, amount: 1_000, content: `ck ${phieu.matchKey!.toLowerCase()} hoc phi`, status: "UNMATCHED", transferredAt: new Date() } });
    const coThamChieu = await dung();
    await db.order.update({ where: { id: coThamChieu.d.orderId }, data: { bankReference: "FT-DA-CHUYEN" } });
    const sach = await dung();

    const bao = await quetDonOnlineQuaHan(db, { now: new Date(), soGioGiu: 72, gioiHan: 100 });
    expect(bao.daHuy).toBeGreaterThanOrEqual(1);
    const tt = async (x: { d: { orderId: string } }) => (await db.order.findUniqueOrThrow({ where: { id: x.d.orderId } })).status;
    expect(await tt(sach)).toBe("CANCELLED");
    for (const x of [thieuTien, choDoiSoat, coThamChieu]) expect(await tt(x)).toBe("PENDING_PAYMENT");
    expect(await huyDonOnlineQuaHan(db, { orderId: choDoiSoat.d.orderId, now: new Date(), soGioGiu: 72 })).toEqual({ ok: false, ma: "CO_GIAO_DICH_NGAN_HANG" });
    expect(await huyDonOnlineQuaHan(db, { orderId: coThamChieu.d.orderId, now: new Date(), soGioGiu: 72 })).toEqual({ ok: false, ma: "CO_THAM_CHIEU_CHUYEN_KHOAN" });
    expect(await huyDonOnlineQuaHan(db, { orderId: thieuTien.d.orderId, now: new Date(), soGioGiu: 72 })).toMatchObject({ ok: false });
    await datThoiHanGiu(72);
    try {
      await expect(nhanQuaApp(choDoiSoat.ph, choDoiSoat.hs, k.slug)).rejects.toMatchObject({ code: "DANG_CO_DON_CHO_THANH_TOAN" });
      expect(await tt(choDoiSoat)).toBe("PENDING_PAYMENT");
    } finally {
      await datThoiHanGiu(0);
    }
  });

  it("[KC1-DB-25] 🔴 huỷ đơn hết hạn ĐUA với tiền về (nhiều vòng): tiền không bao giờ rơi mất, quyền không bao giờ cấp sai", async () => {
    const k = await dungKhoa({ thang: 6 });
    for (let vong = 0; vong < 10; vong++) {
      const { ph, hs } = await gia();
      const d = await datDon(ph, hs, k.courseId, new Date());
      await luiGioDat(d.orderId, 100);
      const tien = await veTien(d.orderId, 500_000);
      await amPool();
      const huy = () => huyDonOnlineQuaHan(db, { orderId: d.orderId, now: new Date(), soGioGiu: 72 });
      const tre = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const [wh, h] = await Promise.all([vong % 2 ? tre(vong * 4).then(tien.goi) : tien.goi(), vong % 2 ? huy() : tre(vong * 4).then(huy)]);
      const don1 = await db.order.findUniqueOrThrow({ where: { id: d.orderId }, select: { status: true } });
      const gd = await db.bankTransaction.findMany({ where: { providerTxnId: { contains: tien.ma } }, select: { status: true, amount: true } });
      expect(gd, `vòng ${vong}: giao dịch luôn được giữ`).toHaveLength(1);
      expect(gd[0]!.amount).toBe(500_000);
      if (don1.status === "CANCELLED") {
        expect(h.ok, `vòng ${vong}`).toBe(true);
        expect(wh.status).toBe("UNMATCHED");
        expect(gd[0]!.status).toBe("UNMATCHED");
        expect(await db.payment.count({ where: { orderId: d.orderId } })).toBe(0);
        expect(await db.creditBalance.count({ where: { orderId: d.orderId } })).toBe(0);
        expect(await dongQuyen(hs, k.courseId)).toBeNull();
      } else {
        expect(h.ok, `vòng ${vong}: đơn có tiền thì lượt huỷ phải bị từ chối`).toBe(false);
        expect(wh.status).toBe("MATCHED");
        expect(await db.payment.count({ where: { orderId: d.orderId } })).toBe(1);
        await capQuyenOnlineChoDon(db, d.orderId, new Date());
        expect((await trangThaiGrant(d.orderId)).status).toBe("GRANTED");
      }
    }
  });

  it("[KC1-DB-29] một đơn ném lỗi giữa lượt quét ⇒ lượt quét vẫn dọn các đơn còn lại; đơn lỗi giữ nguyên, được đếm", async () => {
    const k = await dungKhoa({ thang: 6 });
    const hai: string[] = [];
    for (let i = 0; i < 2; i++) {
      const g = await gia();
      const d = await datDon(g.ph, g.hs, k.courseId, new Date());
      await luiGioDat(d.orderId, 5_000 - i); // già hơn mọi đơn khác để đứng đầu hàng quét
      hai.push(d.orderId);
    }
    const loi = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const gd = vi.spyOn(db, "$transaction").mockRejectedValueOnce(new Error("giả lập lỗi hạ tầng"));
    try {
      const bao = await quetDonOnlineQuaHan(db, { now: new Date(), soGioGiu: 4_000, gioiHan: 100 });
      expect(bao.giuLai.LOI_HA_TANG).toBe(1);
      expect(bao.daHuy).toBe(1);
    } finally {
      gd.mockRestore();
      loi.mockRestore();
    }
    expect((await db.order.findUniqueOrThrow({ where: { id: hai[0]! } })).status).toBe("PENDING_PAYMENT");
    expect((await db.order.findUniqueOrThrow({ where: { id: hai[1]! } })).status).toBe("CANCELLED");
  });

  it("[KC1-DB-30] 🔴 đơn CHỈ có học cụ (không dòng khoá) KHÔNG thuộc thời hạn giữ: quá hạn rất lâu, sạch tiền vẫn không bị tự huỷ", async () => {
    const g = await gia();
    const don = await db.order.create({
      data: { code: `INV-ONL-KC1HC-${++n}`, type: "ONLINE", status: "PENDING_PAYMENT", customerName: "PH", customerPhone: "0900000000", totalAmount: 100_000, createdById: g.ph, createdAt: truocDay(300), items: { create: { type: "PRODUCT", itemName: "Học cụ thử", quantity: 1, unitPrice: 100_000, totalPrice: 100_000 } } },
      select: { id: true },
    });
    expect(await huyDonOnlineQuaHan(db, { orderId: don.id, now: new Date(), soGioGiu: 72 })).toEqual({ ok: false, ma: "KHONG_CO_DONG_KHOA" });
    await quetDonOnlineQuaHan(db, { now: new Date(), soGioGiu: 72, gioiHan: 100 });
    expect((await db.order.findUniqueOrThrow({ where: { id: don.id } })).status).toBe("PENDING_PAYMENT");
  });

  it("[KC1-DB-28] 🔴 chen TẤT ĐỊNH — tiền đang được ghi (giữ khoá đơn) thì lượt tự huỷ phải CHỜ rồi thấy tiền và từ chối", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    const d = await datDon(ph, hs, k.courseId, new Date());
    await luiGioDat(d.orderId, 100);
    let huy!: ReturnType<typeof huyDonOnlineQuaHan>;
    await db.$transaction(
      async (tx) => {
        await khoaDonTrongTx(tx, d.orderId);
        huy = huyDonOnlineQuaHan(db, { orderId: d.orderId, now: new Date(), soGioGiu: 72 });
        expect(await doiCoNguoiCho(1), "tự huỷ phải xếp hàng trên khoá đơn").toBe(true);
        await tx.payment.create({ data: { orderId: d.orderId, amount: 500_000, method: "BANK_TRANSFER", paidDate: NOW } });
      },
      { timeout: 60_000, maxWait: 10_000 },
    );
    expect(await huy).toEqual({ ok: false, ma: "CO_KHOAN_THU" });
    expect((await db.order.findUniqueOrThrow({ where: { id: d.orderId } })).status).toBe("PENDING_PAYMENT");
  });

  it("[KC1-DB-26] 🔴 tiền về SAU khi hệ thống tự huỷ: giữ ở hàng đối soát, hiện ở hàng đợi «đã huỷ nhưng có tiền», không cấp quyền", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    const d = await datDon(ph, hs, k.courseId, new Date());
    await luiGioDat(d.orderId, 100);
    const tien = await veTien(d.orderId, 500_000);
    expect(await huyDonOnlineQuaHan(db, { orderId: d.orderId, now: new Date(), soGioGiu: 72 })).toEqual({ ok: true, orderId: d.orderId });
    expect((await tien.goi()).status).toBe("UNMATCHED");
    await doiSoatCapQuyenOnline(db, new Date(), { gioiHan: 100 });
    expect(await dongQuyen(hs, k.courseId)).toBeNull();
    expect((await docHangDoiCapQuyenOnline(db, { gioiHan: 100 })).daHuyNhungCoTien.find((x) => x.orderId === d.orderId)).toMatchObject({ choDoiSoat: 500_000, daThu: 0 });
  });

  it("[KC1-DB-31] 🔴 đơn quá hạn có khoản thu KHÔNG được tính là «đã ghi nhận» (kế toán từ chối), không phân bổ, không dấu nào khác ⇒ VẪN không tự huỷ", async () => {
    const k = await dungKhoa({ thang: 6 });
    const dung = async () => {
      const g = await gia();
      const d = await datDon(g.ph, g.hs, k.courseId, new Date());
      await luiGioDat(d.orderId, 200);
      return { ...g, d };
    };
    const biTuChoi = await dung();
    await db.payment.create({ data: { orderId: biTuChoi.d.orderId, amount: 500_000, method: "BANK_TRANSFER", paidDate: new Date(), accountantStatus: "REJECTED" } });
    const sach = await dung(); // đối chứng dương: cùng tuổi, không khoản thu ⇒ được dọn
    // Tiền đề: MỌI cổng khác (kể cả cổng tiền của đường huỷ dùng chung) đều coi đơn này sạch — chỉ còn vế «có khoản thu bất kỳ trạng thái».
    expect(await sumRecorded(biTuChoi.d.orderId)).toBe(0);
    expect(await db.paymentAllocation.count({ where: { paymentRequest: { orderId: biTuChoi.d.orderId } } })).toBe(0);
    expect(await db.paymentBill.count({ where: { orderId: biTuChoi.d.orderId } })).toBe(0);
    expect(await db.order.findUniqueOrThrow({ where: { id: biTuChoi.d.orderId }, select: { status: true, bankReference: true, gatewayTxnId: true, paidAt: true } })).toEqual({ status: "PENDING_PAYMENT", bankReference: null, gatewayTxnId: null, paidAt: null });
    const phieu = async () => (await db.paymentRequest.findMany({ where: { orderId: biTuChoi.d.orderId }, select: { status: true } })).map((p) => p.status);
    expect(await phieu()).toEqual(["PENDING"]);

    expect(await huyDonOnlineQuaHan(db, { orderId: biTuChoi.d.orderId, now: new Date(), soGioGiu: 72 })).toEqual({ ok: false, ma: "CO_KHOAN_THU" });
    await quetDonOnlineQuaHan(db, { now: new Date(), soGioGiu: 72, gioiHan: 100 });
    const tt = async (orderId: string) => (await db.order.findUniqueOrThrow({ where: { id: orderId } })).status;
    expect(await tt(sach.d.orderId)).toBe("CANCELLED");
    expect(await tt(biTuChoi.d.orderId)).toBe("PENDING_PAYMENT");
    await datThoiHanGiu(72);
    try {
      await expect(nhanQuaApp(biTuChoi.ph, biTuChoi.hs, k.slug)).rejects.toMatchObject({ code: "DANG_CO_DON_CHO_THANH_TOAN" });
    } finally {
      await datThoiHanGiu(0);
    }
    expect(await tt(biTuChoi.d.orderId)).toBe("PENDING_PAYMENT");
    expect(await phieu()).toEqual(["PENDING"]);
  });

  it("[KC1-DB-27] gửi lại tự nhận sau khi đã MUA rồi thu hồi riêng miễn phí ⇒ không báo «đã nhận» giả", async () => {
    const { ph, hs } = await gia();
    const k = await dungKhoa({ thang: 6 });
    await expect(nhanQuaApp(ph, hs, k.slug)).resolves.toMatchObject({ daNhanTruocDo: false });
    await expect(nhanQuaApp(ph, hs, k.slug)).resolves.toMatchObject({ daNhanTruocDo: true });
    expect((await mua(hs, k.courseId, new Date())).ok).toBe(true);
    const mp = (await ky(hs, k.courseId)).mienPhi!;
    await expect(nhanQuaApp(ph, hs, k.slug)).resolves.toMatchObject({ daNhanTruocDo: true, quyen: { hetHanLuc: mp.hetHan!.toISOString() } });
    expect((await thuHoiQuyenHoc(db, { studentId: hs, courseId: k.courseId, reason: "Thu hồi riêng quyền miễn phí", idempotencyKey: `ci-kc1-27-${++n}`, now: new Date(), pham: "MIEN_PHI", choPhepCatTraPhi: true })).ok).toBe(true);
    await expect(nhanQuaApp(ph, hs, k.slug)).rejects.toMatchObject({ code: "DA_CO_QUYEN_HOC" });
  });
});
