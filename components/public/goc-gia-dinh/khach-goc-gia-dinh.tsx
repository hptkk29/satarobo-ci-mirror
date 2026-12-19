/**
 * FA2 W1 — MÁY CHỦ: phát tín hiệu «khách CHƯA đăng nhập ở khu Góc gia đình V2» để `<TaoTaiKhoanCta />` (client) biết có nên mời tạo tài khoản.
 * Chỉ dùng trong layout `force-dynamic` của /disc, /suc-khoe, /tu-sach (cờ + phiên đọc lúc CHẠY). Cờ tắt ⇒ `null`. Có phiên (bất kỳ vai) ⇒ `null`.
 * Lỗi đọc phiên ⇒ `null` (fail-closed: thà không mời). Không đưa bất kỳ dữ liệu người dùng nào xuống client — chỉ một dấu rỗng.
 */
import { auth } from "@/lib/auth";
import { isPhTuDangKyEnabled } from "@/lib/flags";
import { DanhDauKhachChuaDangNhap } from "./tin-hieu-v2";

export async function DanhDauKhachGocGiaDinh() {
  if (!isPhTuDangKyEnabled()) return null;
  try {
    const phien = await auth();
    // Lưới AUTH-8FPG-03b: kiểm phiên phải đòi `.user` (không kiểm «có đối tượng phiên» trần).
    if (phien?.user) return null;
    return <DanhDauKhachChuaDangNhap />;
  } catch {
    return null; // lỗi đọc phiên ⇒ fail-closed: không mời
  }
}
