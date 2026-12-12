// [XNH] KHOẢN ĐÃ NẰM TRONG HOÁ ĐƠN ĐÃ XÁC NHẬN ⇒ bộ quét xác nhận (+ tự gắn ghi danh khi chắc chắn). Postgres thật (bộ `test:finance-db`).
//
// Hình dạng thật đo trên prod 09/12/2026: hoá đơn chốt TRƯỚC, khoản chưa có ghi danh; ghi danh ra đời + tự gắn sau 1–23 ngày; khoản mãi PENDING dù hoá đơn DA_XAC_NHAN.
// Lưu ý chống tautology: mỗi ca dựng đúng thứ bộ quét đọc (`HoaDonKhoan` + `HoaDonDienTu.trangThai`), không gọi hàm chốt hoá đơn để dựng trạng thái.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { RUN_DB_TESTS, LY_DO_BO_QUA } from "@/tests/_helpers/db-gate";
import { chayXacNhanKhoanDaCoHoaDon } from "@/lib/finance/xac-nhan-khoan-da-co-hoa-don";

if (!RUN_DB_TESTS) console.warn(`[XNH] BỎ QUA bộ chạm DB: ${LY_DO_BO_QUA}`);

const T = "fx-xnh-";
const CS = `${T}center`;
const KHOA = `${T}khoa`;
const LOP = `${T}lop`;
const HS = `${T}hs`;
const GD = `${T}gd`;
const DON = `${T}don`;
const HD = `${T}hd`;
const P = `${T}p`;
const NOW = new Date("2699-09-26T08:00:00Z");

async function don() {
  await db.hoaDonDienTu.deleteMany({ where: { orderId: DON } });
  await db.receipt.deleteMany({ where: { paymentId: { startsWith: T } } });
  await db.domainEvent.deleteMany({ where: { dedupeKey: { contains: T } } });
  await db.auditLog.deleteMany({ where: { entityId: { startsWith: T } } });
  await db.payment.deleteMany({ where: { orderId: DON } });
  await db.orderItem.deleteMany({ where: { orderId: DON } });
  await db.order.deleteMany({ where: { id: DON } });
  await db.enrollment.deleteMany({ where: { id: GD } });
  await db.class.deleteMany({ where: { id: LOP } });
  await db.course.deleteMany({ where: { id: KHOA } });
  await db.student.deleteMany({ where: { id: HS } });
  await db.center.deleteMany({ where: { id: CS } });
}

async function dungFixture() {
  await don();
  await db.center.create({ data: { id: CS, name: "Cơ sở fixture XNH", slug: `${T}co-so`, address: "114 Hoàng Diệu" } });
  await db.course.create({ data: { id: KHOA, name: "Sata 5 fixture", slug: `${T}sata-5` } });
  await db.class.create({ data: { id: LOP, name: "Lớp fixture XNH", courseId: KHOA } });
  await db.student.create({ data: { id: HS, name: "Bé XNH" } });
  await db.enrollment.create({ data: { id: GD, studentId: HS, classId: LOP, courseId: KHOA, finalPrice: 9_000_000 } });
  await db.order.create({
    data: { id: DON, code: "ORD-269926-000301", type: "COURSE", status: "CONFIRMED", customerName: "PH XNH", customerPhone: "0999000777", totalAmount: 9_000_000, centerId: CS },
  });
}

/** Khoản PENDING không người ghi (như khoản webhook). `enrollmentId` mặc định null = chưa gắn ghi danh. */
const khoan = (id: string, o: { enrollmentId?: string | null } = {}) =>
  db.payment.create({
    data: {
      id,
      orderId: DON,
      amount: 3_000_000,
      method: "BANK_TRANSFER",
      paidDate: new Date("2699-09-20T03:00:00Z"),
      saleStatus: "RECORDED",
      accountantStatus: "PENDING",
      enrollmentId: o.enrollmentId === undefined ? null : o.enrollmentId,
      centerId: CS,
    },
  });

const hoaDon = (trangThai: "NHAP" | "DA_XAC_NHAN", ids: string[], hieuLuc = true) =>
  db.hoaDonDienTu.create({
    data: {
      id: HD,
      orderId: DON,
      centerId: CS,
      trangThai,
      kyHieu: "1C26TXN",
      soHoaDon: "951",
      ngayPhatHanh: new Date("2026-09-20T00:00:00Z"),
      tepPdfKey: `hoa-don/CS1/2026/${DON}/u.pdf`,
      tepPdfTen: "hd.pdf",
      emailNhan: "ph@example.com",
      guiEmailKhach: false,
      tongTien: 3_000_000 * ids.length,
      taoBoiId: `${T}ke-toan`,
      ...(trangThai === "DA_XAC_NHAN" ? { xacNhanBoiId: `${T}ke-toan`, xacNhanLuc: new Date("2699-09-20T05:00:00Z") } : {}),
      khoan: { create: ids.map((paymentId) => ({ paymentId, soTien: 3_000_000, hieuLuc })) },
    },
  });

describe.skipIf(!RUN_DB_TESTS)("[XNH] khoản trong hoá đơn đã xác nhận ⇒ xác nhận", () => {
  beforeEach(dungFixture);
  afterAll(don);

  it("[XNH-01] đã có ghi danh + hoá đơn DA_XAC_NHAN ⇒ CONFIRMED, người xác nhận là hệ thống, đúng MỘT phiếu RCP", async () => {
    await khoan(P, { enrollmentId: GD });
    await hoaDon("DA_XAC_NHAN", [P]);
    const kq = await chayXacNhanKhoanDaCoHoaDon({ now: NOW, donIds: [DON] });

    expect(kq).toMatchObject({ ungVien: 1, daXacNhan: 1, loi: [] });
    expect(await db.payment.findUniqueOrThrow({ where: { id: P } })).toMatchObject({ accountantStatus: "CONFIRMED", confirmedById: "system" });
    expect(await db.receipt.count({ where: { paymentId: P } })).toBe(1);
    expect(await db.auditLog.count({ where: { entityId: P, action: "TU_XAC_NHAN_THEO_HOA_DON" } })).toBe(1);
  });

  it("[XNH-02] chạy lại ⇒ không sinh phiếu thứ hai (idempotent)", async () => {
    await khoan(P, { enrollmentId: GD });
    await hoaDon("DA_XAC_NHAN", [P]);
    await chayXacNhanKhoanDaCoHoaDon({ now: NOW, donIds: [DON] });
    const lan2 = await chayXacNhanKhoanDaCoHoaDon({ now: NOW, donIds: [DON] });

    expect(lan2.ungVien).toBe(0);
    expect(await db.receipt.count({ where: { paymentId: P } })).toBe(1);
  });

  it("[XNH-03] 09/12: chưa có ghi danh nhưng dòng đơn mang đúng học viên + khoá ⇒ TỰ GẮN rồi xác nhận (ca bé Khang/Khôi/Gia Thịnh)", async () => {
    await db.orderItem.create({
      data: { orderId: DON, type: "COURSE_ENROLLMENT", itemName: "Sata 5", quantity: 1, unitPrice: 3_000_000, totalPrice: 3_000_000, studentId: HS, metadata: { courseId: KHOA } },
    });
    await khoan(P);
    await hoaDon("DA_XAC_NHAN", [P]);
    const kq = await chayXacNhanKhoanDaCoHoaDon({ now: NOW, donIds: [DON] });

    expect(kq).toMatchObject({ daGanGhiDanh: 1, daXacNhan: 1, loi: [] });
    expect(await db.payment.findUniqueOrThrow({ where: { id: P } })).toMatchObject({ accountantStatus: "CONFIRMED", enrollmentId: GD });
    expect(await db.receipt.count({ where: { paymentId: P } })).toBe(1);
  });

  it("[XNH-04] chưa có ghi danh và KHÔNG gắn chắc chắn được ⇒ giữ PENDING, được đếm THIEU_GHI_DANH, không đoán", async () => {
    await khoan(P);
    await hoaDon("DA_XAC_NHAN", [P]);
    const kq = await chayXacNhanKhoanDaCoHoaDon({ now: NOW, donIds: [DON] });

    expect(kq.daXacNhan).toBe(0);
    expect(Object.values(kq.boQua).reduce((a, b) => a + b, 0)).toBe(1);
    expect((await db.payment.findUniqueOrThrow({ where: { id: P } })).accountantStatus).toBe("PENDING");
    expect(await db.receipt.count({ where: { paymentId: P } })).toBe(0);
  });

  it("[XNH-05] hoá đơn mới là NHÁP, hoặc khoản đã bị nhả khỏi hoá đơn (hieuLuc=false) ⇒ KHÔNG xác nhận", async () => {
    await khoan(P, { enrollmentId: GD });
    await hoaDon("NHAP", [P]);
    expect((await chayXacNhanKhoanDaCoHoaDon({ now: NOW, donIds: [DON] })).ungVien).toBe(0);

    await db.hoaDonDienTu.deleteMany({ where: { orderId: DON } });
    await hoaDon("DA_XAC_NHAN", [P], false);
    expect((await chayXacNhanKhoanDaCoHoaDon({ now: NOW, donIds: [DON] })).ungVien).toBe(0);
    expect((await db.payment.findUniqueOrThrow({ where: { id: P } })).accountantStatus).toBe("PENDING");
  });
});
