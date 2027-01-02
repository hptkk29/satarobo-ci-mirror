import "server-only";
/**
 * Dữ liệu trang ĐƠN khoá online (`/thanh-toan/don/<mã>`) — gom mọi câu đọc DB về đây (trang `app/` không import `@/lib/db`).
 * Người gọi đã kiểm cờ route; hàm này kiểm MÃ TRA ĐƠN (HMAC) và trả `null` khi mã sai / không phải đơn online ⇒ trang 404.
 * Số tiền trả dạng số — định dạng ở tầng giao diện.
 */
import { db } from "@/lib/db";
import { getSigningSecret } from "@/lib/security/signing-key";
import type { MetaDongOnline } from "./dat-don";
import { hoanTatDonKhoaOnline } from "./hoan-tat";
import { docMaTraDon } from "./ma-tra-don";
import { daCapDuQuyenHoc, qrChoDonOnline, trangThaiDonOnline } from "./qr";

export type DuLieuTrangDon = {
  maDon: string;
  trangThai: "CHO_THANH_TOAN" | "DA_THANH_TOAN" | "DA_DONG";
  daKichHoat: boolean;
  tenCon: string;
  sdtChe: string;
  dong: { ten: string; soTien: number }[];
  tong: number;
  qr: { anh: string; noiDung: string; soTien: number; giayConLai: number; nganHang: string | null; soTaiKhoan: string; chuTaiKhoan: string } | null;
  loiQr: string | null;
};

const cheSdt = (s: string) => (s.length >= 7 ? `${s.slice(0, 3)}****${s.slice(-3)}` : "***");

export async function docTrangDonOnline(ma: string, now: Date): Promise<DuLieuTrangDon | null> {
  const orderId = docMaTraDon(ma, getSigningSecret());
  if (!orderId) return null;
  const trangThai = await trangThaiDonOnline(db, orderId);
  if (trangThai === "KHONG_CO") return null;
  const o = await db.order.findUnique({
    where: { id: orderId },
    select: { code: true, customerPhone: true, totalAmount: true, items: { select: { itemName: true, totalPrice: true, metadata: true }, orderBy: { id: "asc" } } },
  });
  if (!o) return null;
  const qr = trangThai === "CHO_THANH_TOAN" ? await qrChoDonOnline(db, orderId, now) : null;
  // Ca hiếm: trạng thái vừa đổi giữa hai câu đọc (tiền về đúng lúc) ⇒ coi như đã thanh toán.
  const tt = qr && !qr.ok && qr.ma === "DA_THU_DU" ? "DA_THANH_TOAN" : trangThai;
  // Đã thu mà quyền học chưa đủ ⇒ hích lại MỘT lần (idempotent theo dòng đơn — tự chữa lỗi tạm thời của lượt webhook), rồi đọc lại.
  // Vẫn chưa đủ (cần xử lý tay) ⇒ trang hiện «đã nhận tiền, Sata Robo liên hệ kích hoạt» — KHÔNG nói «đã gắn khoá».
  let daKichHoat = false;
  if (tt === "DA_THANH_TOAN") {
    daKichHoat = await daCapDuQuyenHoc(db, orderId);
    if (!daKichHoat) {
      await hoanTatDonKhoaOnline(orderId, now).catch((err) => console.error(`[ban-khoa-online] trang đơn ${orderId}: hích lại lỗi`, err));
      daKichHoat = await daCapDuQuyenHoc(db, orderId);
    }
  }
  return {
    maDon: o.code,
    trangThai: tt,
    daKichHoat,
    tenCon: (o.items[0]?.metadata as Partial<MetaDongOnline> | null)?.tenCon ?? "",
    sdtChe: cheSdt(o.customerPhone),
    dong: o.items.map((i) => ({ ten: i.itemName, soTien: i.totalPrice })),
    tong: o.totalAmount,
    qr:
      qr && qr.ok
        ? {
            anh: qr.qr.anh,
            noiDung: qr.qr.noiDung,
            soTien: qr.qr.soTien,
            giayConLai: Math.max(0, Math.floor((new Date(qr.qr.hetHan).getTime() - now.getTime()) / 1000)),
            nganHang: qr.qr.nganHang?.tenNganHang ?? null,
            soTaiKhoan: qr.qr.nganHang?.soTaiKhoan ?? "",
            chuTaiKhoan: qr.qr.nganHang?.chuTaiKhoan ?? "",
          }
        : null,
    loiQr: qr && !qr.ok ? qr.thongBao : null,
  };
}
