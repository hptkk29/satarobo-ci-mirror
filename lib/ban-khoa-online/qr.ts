import "server-only";
/**
 * QR chuyển khoản cho ĐƠN khoá online — người mua tự xem ở `/thanh-toan/don/<mã>` (không phiên, không quyền nhân viên).
 *
 * Dùng LẠI đúng các mảnh của đường admin (`app/(admin)/admin/orders/_qr-core.ts`), không chế khuôn mới:
 *   · nội dung CK = `noiDungCkCoKhoa(matchKey, transferContentForOrder(...), 25)` — khoá đối khớp của phiếu đứng ĐẦU, webhook SePay
 *     khớp bằng nhánh (a) trên cột `matchKey` @unique;
 *   · tài khoản = `resolveOrderPaymentConfig` theo phương thức đã gắn trên đơn (chuyển khoản Hội sở);
 *   · phiên ghi qua `taoQrSessionDuoiKhoa` (khoá đơn + cổng duyệt) — ảnh là ảnh chụp BẤT BIẾN, chữ in ra ĐỌC TỪ ẢNH (`noiDungTrongAnhQr`).
 * payOS KHÔNG dùng ở đây (PROD chưa cấu hình payOS — đo 13/12/2026): QR tĩnh VietQR, SePay báo tiền về.
 */
import type { PrismaClient } from "@prisma/client";
import { taoQrSessionDuoiKhoa } from "@/lib/finance/tao-qr-session";
import { noiDungCkCoKhoa } from "@/lib/payments/noi-dung-ck";
import { noiDungTrongAnhQr } from "@/lib/payments/noi-dung-trong-anh";
import { buildVietQrImageUrl, resolveOrderPaymentConfig, transferContentForOrder, VIETQR_ADDINFO_MAX } from "@/lib/payments/vietqr";
import type { MetaDongOnline } from "./dat-don";

/** QR của khách tự thanh toán sống 30 phút; hết hạn thì trang đơn phát mã mới (cùng nội dung CK, cùng `matchKey`). */
export const TTL_QR_ONLINE_PHUT = 30;

export type QrDonOnline = {
  anh: string;
  noiDung: string;
  soTien: number;
  hetHan: string;
  nganHang: { tenNganHang: string | null; soTaiKhoan: string; chuTaiKhoan: string; bin: string } | null;
};

export type KetQuaQrDonOnline =
  | { ok: true; qr: QrDonOnline }
  | { ok: false; ma: "KHONG_CO_DON" | "DA_THU_DU" | "DON_DA_DONG" | "CHUA_CAU_HINH" | "LOI_PHAT"; thongBao: string };

export async function qrChoDonOnline(db: PrismaClient, orderId: string, now: Date): Promise<KetQuaQrDonOnline> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      type: true,
      status: true,
      deletedAt: true,
      customerName: true,
      customerPhone: true,
      centerId: true,
      paymentMethodId: true,
      paymentMethod: { select: { bankName: true } },
      items: { select: { itemName: true, metadata: true }, take: 1 },
      paymentRequests: {
        where: { installmentNo: 0, status: { not: "VOID" } },
        select: { id: true, amountDue: true, status: true, matchKey: true, centerId: true, allocations: { select: { amount: true, roundingWaived: true } } },
      },
    },
  });
  if (!order || order.type !== "ONLINE_COURSE" || order.deletedAt) return { ok: false, ma: "KHONG_CO_DON", thongBao: "Không tìm thấy đơn hàng" };
  if (order.status !== "PENDING_PAYMENT") {
    return order.status === "CONFIRMED" || order.status === "COMPLETED"
      ? { ok: false, ma: "DA_THU_DU", thongBao: "Đơn đã thanh toán đủ" }
      : { ok: false, ma: "DON_DA_DONG", thongBao: "Đơn đã đóng — vui lòng đặt lại" };
  }
  const phieu = order.paymentRequests[0];
  if (!phieu) return { ok: false, ma: "DON_DA_DONG", thongBao: "Đơn không còn phiếu thu — vui lòng đặt lại" };
  const daThu = phieu.allocations.reduce((s, a) => s + a.amount + a.roundingWaived, 0);
  const conThieu = phieu.amountDue - daThu;
  if (phieu.status === "PAID" || conThieu <= 0) return { ok: false, ma: "DA_THU_DU", thongBao: "Đơn đã thanh toán đủ" };

  const cfg = await resolveOrderPaymentConfig({ centerId: order.centerId ?? phieu.centerId, paymentMethodId: order.paymentMethodId });
  if (!cfg) return { ok: false, ma: "CHUA_CAU_HINH", thongBao: "Chưa cấu hình tài khoản nhận tiền" };
  const nganHang = { tenNganHang: order.paymentMethod?.bankName ?? null, soTaiKhoan: cfg.accountNumber, chuTaiKhoan: cfg.accountName, bin: cfg.bankBin };

  const song = await db.qrSession.findFirst({
    where: { paymentRequestId: phieu.id, status: "ACTIVE", expiresAt: { gt: now }, amountShown: conThieu },
    orderBy: { createdAt: "desc" },
    select: { qrContent: true, amountShown: true, expiresAt: true },
  });
  if (song?.qrContent) {
    return { ok: true, qr: { anh: song.qrContent, noiDung: noiDungTrongAnhQr(song.qrContent) ?? "", soTien: song.amountShown, hetHan: song.expiresAt.toISOString(), nganHang } };
  }

  const meta = (order.items[0]?.metadata ?? null) as Partial<MetaDongOnline> | null;
  const nguoiDoc = transferContentForOrder(
    { studentName: meta?.tenCon ?? null, customerName: order.customerName, customerPhone: order.customerPhone, courseName: order.items[0]?.itemName ?? null },
    VIETQR_ADDINFO_MAX,
  );
  const noiDung = noiDungCkCoKhoa(phieu.matchKey, nguoiDoc, VIETQR_ADDINFO_MAX);
  const anh = buildVietQrImageUrl(cfg, conThieu, noiDung);
  if (!anh) return { ok: false, ma: "CHUA_CAU_HINH", thongBao: "Chưa cấu hình tài khoản nhận tiền" };
  const hetHan = new Date(now.getTime() + TTL_QR_ONLINE_PHUT * 60_000);
  const ghi = await taoQrSessionDuoiKhoa({
    orderId: order.id,
    data: {
      paymentRequestId: phieu.id,
      centerId: phieu.centerId ?? order.centerId,
      amountShown: conThieu,
      qrContent: anh,
      checkoutUrl: null,
      providerOrderCode: null,
      expiresAt: hetHan,
      status: "ACTIVE",
      createdById: null,
      createdByName: "Khách tự thanh toán (satarobo.vn)",
    },
  });
  if (!ghi.ok) return { ok: false, ma: "LOI_PHAT", thongBao: ghi.error };
  return { ok: true, qr: { anh, noiDung: noiDungTrongAnhQr(anh) ?? noiDung, soTien: conThieu, hetHan: hetHan.toISOString(), nganHang } };
}

/** Trạng thái tối thiểu cho trang đơn tự làm mới: không PII, không số tài khoản. */
export type TrangThaiDonOnline = "CHO_THANH_TOAN" | "DA_THANH_TOAN" | "DA_DONG" | "KHONG_CO";

export async function trangThaiDonOnline(db: PrismaClient, orderId: string): Promise<TrangThaiDonOnline> {
  const o = await db.order.findUnique({ where: { id: orderId }, select: { type: true, status: true, deletedAt: true } });
  if (!o || o.type !== "ONLINE_COURSE" || o.deletedAt) return "KHONG_CO";
  if (o.status === "PENDING_PAYMENT") return "CHO_THANH_TOAN";
  if (o.status === "CONFIRMED" || o.status === "COMPLETED") return "DA_THANH_TOAN";
  return "DA_DONG";
}

/**
 * Mọi dòng khoá của đơn đã có sự kiện cấp quyền (đếm theo `orderItemId`). Trang đơn dùng để KHÔNG nói «đã gắn khoá» khi tiền đã về
 * mà quyền học còn chờ (tài khoản cần xử lý tay, cờ cấp tài khoản tắt, lỗi cấp).
 */
export async function daCapDuQuyenHoc(db: PrismaClient, orderId: string): Promise<boolean> {
  const [soDong, suKien] = await Promise.all([
    db.orderItem.count({ where: { orderId, type: "ONLINE_COURSE", onlCourseId: { not: null } } }),
    db.onlEntitlementEvent.findMany({ where: { orderId, orderItemId: { not: null } }, select: { orderItemId: true }, distinct: ["orderItemId"] }),
  ]);
  return soDong > 0 && suKien.length >= soDong;
}
