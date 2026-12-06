/**
 * Văn bản đồng ý của hộp «để lại thông tin» (Tủ sách · Sức khoẻ) khi cờ Góc gia đình V2 BẬT — THUẦN, hộp (trình duyệt) và máy chủ cùng đọc.
 * Ô bắt buộc KHÔNG còn gộp «và tư vấn»; tư vấn là ô riêng, không tích sẵn. Đổi chữ ⇒ đổi phiên bản.
 */
import { VAN_BAN_DONG_Y } from "@/lib/goc-gia-dinh/hop-dong";

export const VAN_BAN_DONG_Y_CTT_V2 = {
  phienBan: "ggd-ctt-2026-11-29",
  xuLy: "Tôi đồng ý cho Sata Robo xử lý thông tin liên hệ này để gửi tài liệu.",
  nhanTin: "Nhận thông tin chương trình học từ Sata Robo (không bắt buộc).",
  tuVan: VAN_BAN_DONG_Y.tuVan,
} as const;
