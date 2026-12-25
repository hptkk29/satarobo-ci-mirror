// @vitest-environment node
/**
 * [BKO-DB-*] Mua khoá E-learning ONLINE trên site công khai — Postgres THẬT, đi qua ĐÚNG đường tiền thật:
 *   đặt đơn (`datDonKhoaOnline`) → QR (`qrChoDonOnline`, nội dung đọc từ ảnh) → tiền về qua webhook (`ingestPayosWebhook`, khớp `matchKey`)
 *   → `hichCapQuyenHocChoDon` → `hoanTatDonKhoaOnline` → tài khoản phụ huynh + học viên `HO-…` + quyền học.
 *
 * ⚠️ AN TOÀN DB: KHÔNG `resetDb()`. Bảng Onl* dọn bằng `donBangOnl` (chỉ DB thử); đơn / tiền / học viên / tài khoản dọn theo SĐT thử + tiền tố.
 * Phương thức chuyển khoản khác của cơ sở HO (nếu DB thử có) bị TẮT trong lúc chạy rồi BẬT LẠI ở afterAll.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "../../lib/db";
import { datDonKhoaOnline, MA_CO_SO_BAN_ONLINE } from "../../lib/ban-khoa-online/dat-don";
import { hoanTatDonKhoaOnline } from "../../lib/ban-khoa-online/hoan-tat";
import { daCapDuQuyenHoc, qrChoDonOnline, trangThaiDonOnline } from "../../lib/ban-khoa-online/qr";
import { caiDatKhoiDauChoBanNhap } from "../../lib/elearning-online/cai-dat-hoc-tap";
import { ingestPayosWebhook } from "../../lib/payments/payos-ingest";
import { confirmPayment } from "../../lib/finance/payment";
import { nguoiMuaChoDon, thieuChoHoaDon } from "../../lib/finance/hoa-don/nguoi-mua";
import { xemTruocHoaDon, laPhuongAnDuoc } from "../../lib/finance/hoa-don/xem-truoc-hoa-don";
import type { Actor } from "../../lib/auth/actor";
import { RUN_DB_TESTS } from "../_helpers/db-gate";
import { donBangOnl } from "./_onl-don";

const P = "CI_BKO_";
const PM_CODE = `${P}BT_HO`;
const STK = "9990001130013";
const SDT = ["0399113001", "0399113002", "0399113003", "0399113004"] as const;
const SDT84 = SDT.map((s) => `84${s.slice(1)}`);
const NOW = new Date(Date.UTC(2026, 11, 13, 3, 0, 0)); // 10:00 VN 13/12/2026

let coSoHo = "";
let taoCoSo = false;
const pmTat: string[] = [];
let seq = 0;

async function donDon() {
  const don = await db.order.findMany({ where: { customerPhone: { in: [...SDT] } }, select: { id: true } });
  const ids = don.map((d) => d.id);
  await db.receipt.deleteMany({ where: { payment: { orderId: { in: ids } } } });
  await db.paymentAllocation.deleteMany({ where: { OR: [{ paymentRequest: { orderId: { in: ids } } }, { bankTransaction: { providerTxnId: { startsWith: P } } }] } });
  await db.qrSession.deleteMany({ where: { paymentRequest: { orderId: { in: ids } } } });
  await db.creditBalance.deleteMany({ where: { orderId: { in: ids } } });
  await db.payment.deleteMany({ where: { orderId: { in: ids } } });
  await db.paymentRequest.deleteMany({ where: { orderId: { in: ids } } });
  await db.bankTransaction.deleteMany({ where: { providerTxnId: { startsWith: P } } });
  await db.orderStatusHistory.deleteMany({ where: { orderId: { in: ids } } });
  await db.orderItem.deleteMany({ where: { orderId: { in: ids } } });
  await db.order.deleteMany({ where: { id: { in: ids } } });
  const users = await db.user.findMany({ where: { OR: [{ phone: { in: SDT84 } }, { email: { startsWith: "ci_bko_" } }] }, select: { id: true } });
  await db.student.deleteMany({ where: { OR: [{ parentUserId: { in: users.map((u) => u.id) } }, { name: { startsWith: P } }] } });
  await db.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
}

async function dungKhoa(gia = 990_000) {
  const n = ++seq;
  const code = `CI-BKO-${Date.now().toString(36).toUpperCase()}-${n}`;
  const k = await db.onlCourse.create({
    data: { code, slug: code.toLowerCase(), name: `${P}Khoá ${n}`, validityMonths: 12, renewalEnabled: false, saleStatus: "ON_SALE", listPrice: gia, salePrice: gia },
    select: { id: true, slug: true },
  });
  const v = await db.onlCourseVersion.create({
    data: { courseId: k.id, number: 1, status: "PUBLISHED", publishedAt: NOW, settingsJson: { ...caiDatKhoiDauChoBanNhap(), moBaiTiepTheo: "MO_HET" } as object },
    select: { id: true },
  });
  await db.onlCourse.update({ where: { id: k.id }, data: { publishedVersionId: v.id } });
  return k;
}

const vao = (o: { khoa: string[]; sdt: string; tenCon?: string; email?: string | null; diaChi?: string }) => ({
  khoa: o.khoa,
  tenPhuHuynh: "Phụ huynh Thử",
  sdt: o.sdt,
  email: o.email ?? null,
  diaChi: o.diaChi ?? "12 Đường Thử, Hải Châu, Đà Nẵng",
  tenCon: o.tenCon ?? `${P}Bé An`,
  lopCon: 3,
  dongY: true as const,
  website: "",
});

let dem = 0;
const tienVe = (noiDung: string, soTien: number) => ({
  reference: `${P}${++dem}-${Math.random().toString(36).slice(2, 8)}`,
  description: noiDung,
  amount: soTien,
  transactionDateTime: "2026-12-13 10:05:00",
  accountNumber: STK,
});

describe.skipIf(!RUN_DB_TESTS)("[BKO-DB] mua khoá online — đặt đơn → QR → webhook → học viên + quyền học", () => {
  beforeAll(async () => {
    await donBangOnl(db);
    await donDon();
    const cs = await db.center.findUnique({ where: { code: MA_CO_SO_BAN_ONLINE }, select: { id: true } });
    if (cs) coSoHo = cs.id;
    else {
      const moi = await db.center.create({ data: { code: MA_CO_SO_BAN_ONLINE, name: `${P}Hội sở`, slug: "ci-bko-hoi-so", address: "1 Đường Thử" }, select: { id: true } });
      coSoHo = moi.id;
      taoCoSo = true;
    }
    const khac = await db.paymentMethod.findMany({ where: { centerId: coSoHo, type: "BANK_TRANSFER", isActive: true, code: { not: PM_CODE } }, select: { id: true } });
    pmTat.push(...khac.map((p) => p.id));
    if (pmTat.length) await db.paymentMethod.updateMany({ where: { id: { in: pmTat } }, data: { isActive: false } });
    await db.paymentMethod.upsert({
      where: { code: PM_CODE },
      update: { isActive: true, centerId: coSoHo },
      create: { code: PM_CODE, name: "Chuyển khoản Hội sở (thử)", type: "BANK_TRANSFER", centerId: coSoHo, bankBin: "970422", bankName: "MB Bank", bankAccountNumber: STK, bankAccountName: "CONG TY THU" },
    });
  }, 120_000);

  afterAll(async () => {
    await donBangOnl(db); // trước: quyền học (OnlEntitlement) giữ khoá RESTRICT tới học viên
    await donDon();
    await db.paymentMethod.deleteMany({ where: { code: PM_CODE } });
    if (pmTat.length) await db.paymentMethod.updateMany({ where: { id: { in: pmTat } }, data: { isActive: true } });
    if (taoCoSo) await db.center.deleteMany({ where: { id: coSoHo } });
  }, 120_000);

  it("[BKO-DB-01] đường đầy đủ: đơn HO + phiếu có matchKey → QR đọc từ ảnh → webhook khớp → đơn chốt, tài khoản PH, học viên HO-…, quyền học; webhook gửi lại KHÔNG cấp thêm", async () => {
    const k1 = await dungKhoa(990_000);
    const k2 = await dungKhoa(450_000);
    const d = await datDonKhoaOnline(db, vao({ khoa: [k1.slug, k2.slug.toUpperCase()], sdt: SDT[0] }), NOW);
    expect(d, JSON.stringify(d)).toMatchObject({ ok: true, donCu: false });
    if (!d.ok) return;
    const o = await db.order.findUniqueOrThrow({ where: { id: d.orderId }, include: { items: true, paymentRequests: true } });
    expect(o).toMatchObject({ type: "ONLINE_COURSE", status: "PENDING_PAYMENT", centerId: coSoHo, totalAmount: 1_440_000, customerEmail: null, studentId: null });
    expect(o.items.map((i) => [i.type, i.onlCourseId, i.totalPrice]).sort()).toEqual([["ONLINE_COURSE", k1.id, 990_000], ["ONLINE_COURSE", k2.id, 450_000]].sort());
    expect(o.paymentRequests).toHaveLength(1);
    expect(o.paymentRequests[0]!.matchKey).toBeTruthy();

    // Bấm lại cùng thông tin ⇒ đơn cũ, không đẻ đơn thứ hai.
    // … và thông tin HOÁ ĐƠN theo lần gõ mới nhất (đơn chờ cũ không có / có địa chỉ cũ).
    await db.order.update({ where: { id: d.orderId }, data: { customerAddress: null } });
    const lai = await datDonKhoaOnline(db, vao({ khoa: [k2.slug, k1.slug], sdt: SDT[0], diaChi: "99 Đường Mới, Đà Nẵng", email: "ci_bko_lai@vidu.vn" }), NOW);
    expect(lai).toMatchObject({ ok: true, orderId: d.orderId, donCu: true });
    expect(await db.order.findUniqueOrThrow({ where: { id: d.orderId }, select: { customerAddress: true, invoiceEmail: true, customerEmail: true } })).toEqual({
      customerAddress: "99 Đường Mới, Đà Nẵng",
      invoiceEmail: "ci_bko_lai@vidu.vn",
      customerEmail: null,
    });

    const qr = await qrChoDonOnline(db, d.orderId, NOW);
    expect(qr.ok, JSON.stringify(qr)).toBe(true);
    if (!qr.ok) return;
    expect(qr.qr.soTien).toBe(1_440_000);
    expect(qr.qr.noiDung.startsWith(o.paymentRequests[0]!.matchKey!)).toBe(true);
    expect(qr.qr.nganHang).toMatchObject({ soTaiKhoan: STK, bin: "970422", tenNganHang: "MB Bank" });
    const qr2 = await qrChoDonOnline(db, d.orderId, NOW);
    expect(qr2.ok && qr2.qr.anh).toBe(qr.qr.anh); // mở lại trang ⇒ dùng lại phiên QR còn hạn
    expect(await trangThaiDonOnline(db, d.orderId)).toBe("CHO_THANH_TOAN");

    const ve = tienVe(qr.qr.noiDung, 1_440_000);
    const kq = await ingestPayosWebhook(ve, "SEPAY");
    expect(kq.status, JSON.stringify(kq)).toBe("MATCHED");

    const sau = await db.order.findUniqueOrThrow({ where: { id: d.orderId }, select: { status: true, studentId: true, items: { select: { studentId: true } } } });
    expect(sau.status).toBe("CONFIRMED");
    expect(sau.studentId).toBeTruthy();
    expect(sau.items.every((i) => i.studentId === sau.studentId)).toBe(true);
    const hv = await db.student.findUniqueOrThrow({ where: { id: sau.studentId! }, select: { studentCode: true, centerId: true, parentUserId: true, currentGrade: true } });
    expect(hv.studentCode).toMatch(/^HO-\d{2}-/);
    expect(hv.centerId).toBe(coSoHo);
    expect(hv.currentGrade).toBe(3);
    const u = await db.user.findUniqueOrThrow({ where: { id: hv.parentUserId! }, select: { phone: true, role: true, accountStatus: true } });
    expect(u).toMatchObject({ phone: SDT84[0], role: "PARENT", accountStatus: "PENDING_ACTIVATION" });
    // P1 UAT 16/12/2026 — tài khoản + học viên do HỆ THỐNG tạo đều có đúng một dòng nhật ký tạo, không chứa SĐT / tên con.
    const vetTk = await db.auditLog.findMany({ where: { entityType: "User", entityId: hv.parentUserId!, action: "user.create" } });
    expect(vetTk).toHaveLength(1);
    expect(vetTk[0]).toMatchObject({ actorId: null, module: "users" });
    expect(vetTk[0]!.newValues).toMatchObject({ nguon: "DON_HANG", orderId: d.orderId, accountStatus: "PENDING_ACTIVATION" });
    const vetHv = await db.auditLog.findMany({ where: { entityType: "Student", entityId: sau.studentId!, action: "student.create" } });
    expect(vetHv).toHaveLength(1);
    expect(vetHv[0]).toMatchObject({ actorId: null, module: "students" });
    expect(vetHv[0]!.newValues).toMatchObject({ nguon: "DON_KHOA_ONLINE", orderId: d.orderId, parentUserId: hv.parentUserId });
    expect(JSON.stringify([vetTk[0]!.newValues, vetHv[0]!.newValues])).not.toContain(SDT84[0]!.slice(-6));
    const quyen = await db.onlEntitlement.findMany({ where: { studentId: sau.studentId! }, select: { courseId: true, status: true } });
    expect(quyen.map((q) => q.courseId).sort()).toEqual([k1.id, k2.id].sort());
    const suKien = await db.onlEntitlementEvent.findMany({ where: { orderId: d.orderId }, select: { orderItemId: true } });
    expect(suKien).toHaveLength(2);
    expect(await trangThaiDonOnline(db, d.orderId)).toBe("DA_THANH_TOAN");
    expect(await daCapDuQuyenHoc(db, d.orderId), "trang đơn được nói «đã gắn khoá»").toBe(true);
    expect((await qrChoDonOnline(db, d.orderId, NOW)).ok).toBe(false);

    // Webhook gửi lại cùng giao dịch + hích lại ⇒ không cấp thêm, không đẻ học viên.
    const lap = await ingestPayosWebhook(ve, "SEPAY");
    expect(["DUPLICATE", "MATCHED"]).toContain(lap.status);
    const hich = await hoanTatDonKhoaOnline(d.orderId, NOW);
    expect(hich).toMatchObject({ trangThai: "XONG", studentId: sau.studentId, hocVienMoi: false, daCap: 0 });
    expect(await db.onlEntitlementEvent.count({ where: { orderId: d.orderId } })).toBe(2);
    expect(await db.student.count({ where: { parentUserId: hv.parentUserId! } })).toBe(1);
    // Hích lại không đẻ thêm dòng nhật ký tạo.
    expect(await db.auditLog.count({ where: { entityType: "Student", entityId: sau.studentId!, action: "student.create" } })).toBe(1);
    expect(await db.auditLog.count({ where: { entityType: "User", entityId: hv.parentUserId!, action: "user.create" } })).toBe(1);
  });

  it("[BKO-DB-02] CHƯA thu đủ ⇒ không tạo tài khoản / học viên / quyền học; phụ huynh cũ có con TRÙNG TÊN ⇒ dùng lại bé đó, không tạo bé mới", async () => {
    const k = await dungKhoa(600_000);
    const ph = await db.user.create({ data: { phone: SDT84[1], name: "PH cũ", role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE" }, select: { id: true } });
    const be = await db.student.create({ data: { name: `${P}Trần  Bình`, centerId: coSoHo, parentUserId: ph.id }, select: { id: true } });
    const d = await datDonKhoaOnline(db, vao({ khoa: [k.slug], sdt: SDT[1], tenCon: `${P.toLowerCase()}trần bình` }), NOW);
    if (!d.ok) throw new Error(d.thongBao);
    expect(await hoanTatDonKhoaOnline(d.orderId, NOW)).toEqual({ trangThai: "BO_QUA", lyDo: "CHUA_THU_DU" });
    const qr = await qrChoDonOnline(db, d.orderId, NOW);
    if (!qr.ok) throw new Error(qr.thongBao);
    // Chuyển THIẾU ⇒ vẫn chưa đủ.
    expect((await ingestPayosWebhook(tienVe(qr.qr.noiDung, 100_000), "SEPAY")).status).toBe("MATCHED");
    expect(await db.onlEntitlement.count({ where: { courseId: k.id } })).toBe(0);
    expect((await db.order.findUniqueOrThrow({ where: { id: d.orderId }, select: { studentId: true } })).studentId).toBeNull();
    // Chuyển nốt ⇒ đủ.
    const qrConLai = await qrChoDonOnline(db, d.orderId, NOW);
    if (!qrConLai.ok) throw new Error(qrConLai.thongBao);
    expect(qrConLai.qr.soTien).toBe(500_000);
    expect((await ingestPayosWebhook(tienVe(qrConLai.qr.noiDung, 500_000), "SEPAY")).status).toBe("MATCHED");
    const sau = await db.order.findUniqueOrThrow({ where: { id: d.orderId }, select: { studentId: true } });
    expect(sau.studentId, "dùng lại bé trùng tên (chuẩn hoá hoa thường + khoảng trắng)").toBe(be.id);
    expect(await db.student.count({ where: { parentUserId: ph.id } })).toBe(1);
    expect(await db.onlEntitlement.count({ where: { studentId: be.id, courseId: k.id } })).toBe(1);
  });

  it("[BKO-DB-03] email khách gõ trùng tài khoản NGƯỜI KHÁC (chưa có SĐT) ⇒ KHÔNG gắn SĐT vào tài khoản đó; đơn không lưu email ở customerEmail", async () => {
    const k = await dungKhoa(300_000);
    const nanNhan = await db.user.create({ data: { email: "ci_bko_nannhan@vidu.vn", name: "Người khác", role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE" }, select: { id: true } });
    const d = await datDonKhoaOnline(db, vao({ khoa: [k.slug], sdt: SDT[2], email: "ci_bko_nannhan@vidu.vn" }), NOW);
    if (!d.ok) throw new Error(d.thongBao);
    const qr = await qrChoDonOnline(db, d.orderId, NOW);
    if (!qr.ok) throw new Error(qr.thongBao);
    expect((await ingestPayosWebhook(tienVe(qr.qr.noiDung, 300_000), "SEPAY")).status).toBe("MATCHED");
    const nn = await db.user.findUniqueOrThrow({ where: { id: nanNhan.id }, select: { phone: true } });
    expect(nn.phone, "SĐT của khách KHÔNG được gắn vào tài khoản trùng email").toBeNull();
    expect(await db.student.count({ where: { parentUserId: nanNhan.id } })).toBe(0);
    const o = await db.order.findUniqueOrThrow({ where: { id: d.orderId }, select: { customerEmail: true, studentId: true, items: { select: { metadata: true } } } });
    expect(o.customerEmail).toBeNull();
    expect((o.items[0]!.metadata as { email?: string }).email).toBe("ci_bko_nannhan@vidu.vn");
    const hv = await db.student.findUniqueOrThrow({ where: { id: o.studentId! }, select: { parentUserId: true } });
    expect(hv.parentUserId).not.toBe(nanNhan.id);
  });

  it("[BKO-DB-04] SĐT trùng tài khoản KHÔNG phải phụ huynh ⇒ CHỜ XỬ LÝ TAY: không tạo học viên, không cấp quyền (tiền vẫn vào sổ)", async () => {
    const k = await dungKhoa(200_000);
    await db.user.create({ data: { phone: SDT84[3], name: "Giáo viên", role: "TEACHER", roles: ["TEACHER"], accountStatus: "ACTIVE" }, select: { id: true } });
    const d = await datDonKhoaOnline(db, vao({ khoa: [k.slug], sdt: SDT[3] }), NOW);
    if (!d.ok) throw new Error(d.thongBao);
    const qr = await qrChoDonOnline(db, d.orderId, NOW);
    if (!qr.ok) throw new Error(qr.thongBao);
    expect((await ingestPayosWebhook(tienVe(qr.qr.noiDung, 200_000), "SEPAY")).status).toBe("MATCHED");
    const kq = await hoanTatDonKhoaOnline(d.orderId, NOW);
    expect(kq.trangThai).toBe("CHO_XU_LY_TAY");
    expect(await trangThaiDonOnline(db, d.orderId)).toBe("DA_THANH_TOAN");
    expect(await daCapDuQuyenHoc(db, d.orderId), "đã thu nhưng CHƯA cấp ⇒ trang KHÔNG được nói «đã gắn khoá»").toBe(false);
    expect((await db.order.findUniqueOrThrow({ where: { id: d.orderId }, select: { studentId: true, status: true } })).studentId).toBeNull();
    expect(await db.onlEntitlement.count({ where: { courseId: k.id } })).toBe(0);
  });

  it("[BKO-DB-06] hoá đơn MISA (PR-2, 14/12/2026): đơn lưu địa chỉ + email HOÁ ĐƠN (không phải customerEmail) → tiền về → kế toán xác nhận ĐƯỢC khoản online KHÔNG ghi danh ⇒ phiếu RCP enrollmentId null; người mua dựng được tờ", async () => {
    const k = await dungKhoa(650_000);
    const keToan = await db.user.create({ data: { email: "ci_bko_ketoan@vidu.vn", name: "Kế toán thử", role: "ACCOUNTANT", roles: ["ACCOUNTANT"], accountStatus: "ACTIVE" }, select: { id: true } });
    const d = await datDonKhoaOnline(db, vao({ khoa: [k.slug], sdt: SDT[1], tenCon: `${P}Bé Hoá Đơn`, email: "ci_bko_hoadon@vidu.vn" }), NOW);
    if (!d.ok) throw new Error(d.thongBao);
    const o = await db.order.findUniqueOrThrow({ where: { id: d.orderId } });
    expect(o).toMatchObject({ customerAddress: "12 Đường Thử, Hải Châu, Đà Nẵng", invoiceEmail: "ci_bko_hoadon@vidu.vn", customerEmail: null });
    const nm = nguoiMuaChoDon({ ...o, conChoNguoiMua: null });
    expect(nm).toMatchObject({ hoTen: "Phụ huynh Thử", diaChi: "12 Đường Thử, Hải Châu, Đà Nẵng", email: "ci_bko_hoadon@vidu.vn" });
    expect(thieuChoHoaDon(nm), "đơn online phải dựng được tờ hoá đơn — không thiếu họ tên / địa chỉ").toMatchObject({ chan: [] });
    const qr = await qrChoDonOnline(db, d.orderId, NOW);
    if (!qr.ok) throw new Error(qr.thongBao);
    expect((await ingestPayosWebhook(tienVe(qr.qr.noiDung, 650_000), "SEPAY")).status).toBe("MATCHED");
    const khoan = await db.payment.findMany({ where: { orderId: d.orderId, deletedAt: null }, select: { id: true, enrollmentId: true, accountantStatus: true } });
    expect(khoan).toHaveLength(1);
    expect(khoan[0]!.enrollmentId).toBeNull();
    const kq = await confirmPayment({ paymentId: khoan[0]!.id, confirmedById: keToan.id });
    expect(kq, JSON.stringify(kq)).toMatchObject({ ok: true });
    const rcp = await db.receipt.findMany({ where: { paymentId: khoan[0]!.id, deletedAt: null }, select: { code: true, enrollmentId: true } });
    expect(rcp).toHaveLength(1);
    expect(rcp[0]!.enrollmentId).toBeNull();
    expect(rcp[0]!.code).toMatch(/^RCP-/);
    expect((await db.payment.findUniqueOrThrow({ where: { id: khoan[0]!.id }, select: { accountantStatus: true } })).accountantStatus).toBe("CONFIRMED");

    // «Xem trước» tờ hoá đơn — ĐÚNG hàm nút kế toán gọi (`dungPhieuNhap` dừng trước phép ghi đầu tiên; KHÔNG ghi gì, KHÔNG gọi MISA). Cấu hình hoá đơn
    // của cơ sở HO: DB thử không có thì dựng tạm (PROD/TEST đã có dòng SATA_ROBO 1C26TSR) rồi xoá.
    const coCauHinh = await db.cauHinhHoaDonCoSo.findFirst({ where: { centerId: coSoHo, dangBat: true, hieuLucTu: { lte: NOW }, hieuLucDen: { gte: NOW } }, select: { id: true } });
    const tam = coCauHinh
      ? null
      : await db.cauHinhHoaDonCoSo.create({
          data: { centerId: coSoHo, phapNhanMa: "SATA_ROBO", kyHieu: "1C26TSR", hieuLucTu: new Date("2026-01-01T00:00:00Z"), hieuLucDen: new Date("2026-12-31T00:00:00Z"), dangBat: true, taoBoiId: keToan.id, capNhatBoiId: keToan.id },
          select: { id: true },
        });
    try {
      const actor = { userId: keToan.id, isSuperAdmin: false, isHoLevel: false, orgRoles: [], visibleCenterIds: [coSoHo], visibleOrgUnitIds: [], assignedClassIds: new Set<string>(), grantsAllow: new Set<string>(), permissions: [{ action: "payments:confirm", scopeType: "GLOBAL", orgUnitId: "ou", roleCode: "X", centerScope: [coSoHo] }] } as unknown as Actor;
      const xem = await xemTruocHoaDon({
        nguoiBam: { id: keToan.id, name: "Kế toán thử" },
        actor,
        orderId: d.orderId,
        centerId: coSoHo,
        lanThu: { key: `khoan:${khoan[0]!.id}`, ngayThuLabel: "13/12/2026", khoan: [{ id: khoan[0]!.id, soTien: 650_000 }] },
        cheDo: "GIA_LAP",
        nhaCungCap: "MISA_MEINVOICE",
        now: NOW,
      });
      expect(xem.ok, JSON.stringify(xem)).toBe(true);
      if (!xem.ok) return;
      expect(xem.data).toMatchObject({ mstNguoiBan: "0402301783", kyHieu: "1C26TSR" });
      const ph = xem.data.phuHuynh;
      expect(laPhuongAnDuoc(ph), JSON.stringify(ph)).toBe(true);
      if (!laPhuongAnDuoc(ph)) return;
      expect(ph.nguoiMua).toMatchObject({ hoTen: "Phụ huynh Thử", diaChi: "12 Đường Thử, Hải Châu, Đà Nẵng", email: "ci_bko_hoadon@vidu.vn" });
      expect(ph.dong).toHaveLength(1);
      expect(ph.dong[0]!.ten).toContain(`${P}Khoá`);
      expect(ph.tongThanhToan).toBe(650_000);
      expect(await db.hoaDonDienTu.count({ where: { orderId: d.orderId } }), "xem trước không ghi hoá đơn").toBe(0);
    } finally {
      if (tam) await db.cauHinhHoaDonCoSo.delete({ where: { id: tam.id } });
    }
  });

  it("[BKO-DB-05] cổng đặt đơn: khoá không bán / miễn phí / cơ sở HO không có đúng MỘT tài khoản chuyển khoản ⇒ từ chối, không tạo đơn", async () => {
    const ban = await dungKhoa(500_000);
    const ngung = await dungKhoa(500_000);
    await db.onlCourse.update({ where: { id: ngung.id }, data: { saleStatus: "NOT_ON_SALE" } });
    const mienPhi = await dungKhoa(0);
    const truoc = await db.order.count({ where: { customerPhone: SDT[0] } });
    expect((await datDonKhoaOnline(db, vao({ khoa: [ban.slug, ngung.slug], sdt: SDT[0], tenCon: `${P}Bé Cổng` }), NOW)).ok).toBe(false);
    expect((await datDonKhoaOnline(db, vao({ khoa: [mienPhi.slug], sdt: SDT[0], tenCon: `${P}Bé Cổng` }), NOW)).ok).toBe(false);
    const pm2 = await db.paymentMethod.create({ data: { code: `${P}BT_HO_2`, name: "TK thứ hai", type: "BANK_TRANSFER", centerId: coSoHo, bankBin: "970422", bankAccountNumber: "1", bankAccountName: "X" }, select: { id: true } });
    try {
      const r = await datDonKhoaOnline(db, vao({ khoa: [ban.slug], sdt: SDT[0], tenCon: `${P}Bé Cổng` }), NOW);
      expect(r.ok, "hai tài khoản nhận tiền ⇒ không đoán").toBe(false);
    } finally {
      await db.paymentMethod.delete({ where: { id: pm2.id } });
    }
    expect(await db.order.count({ where: { customerPhone: SDT[0] } })).toBe(truoc);
  });
});
