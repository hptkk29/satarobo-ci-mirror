import "server-only";
/**
 * Hotfix P0 02/12 (Owner, quyết định D1): trang quà CÔNG KHAI không còn dựng hồ sơ DISC đầy đủ từ bài đã lưu (cookie `sr_disc_hs`).
 * Hồ sơ đầy đủ chỉ đến qua liên kết bảo mật trong email (`/disc/xem#token`). Hàm giữ chữ ký cho nơi gọi cũ (W4 gỡ), luôn trả `null`:
 * không đọc cookie, không đọc DB, không trả dữ liệu của trẻ.
 */
import type { KetQuaCongKhai } from "@/lib/disc/ket-qua-cong-khai/kieu";

export async function ketQuaTuPhienHoSo(_now: Date = new Date()): Promise<KetQuaCongKhai | null> {
  return null;
}
