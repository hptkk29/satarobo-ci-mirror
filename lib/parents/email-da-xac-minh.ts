import "server-only";
import { db } from "@/lib/db";

/**
 * FA W4 (Gap 2) — «email này đã được XÁC MINH cho tài khoản đang đăng nhập chưa?» cho các điểm gửi thư E02 (Sức khỏe) / E03 (Tủ sách).
 * Chỉ DISC có kiểm tra này từ trước (liên kết xác minh riêng). Nơi gọi mới dùng kết quả làm `emailDaXacMinh` của `TaiKhoanEmail` (hợp đồng W1):
 *   true  ⇒ được gửi khối «tài khoản đã có / mật khẩu» tới địa chỉ này;
 *   false ⇒ chỉ thư thường, KHÔNG khối tài khoản (fail-closed: mọi lỗi / không khớp / không có ⇒ false).
 * Đúng khi: `User.id = userId` ∧ `User.email` khớp (không phân biệt hoa thường) ∧ `User.emailVerified` ≠ NULL. Email gõ ở form KHÔNG phải email đã xác minh.
 */
export function laEmailDaXacMinh(p: { emailTk: string | null; emailVerified: Date | null; emailDich: string }): boolean {
  if (!p.emailTk || p.emailVerified === null) return false;
  return p.emailTk.trim().toLowerCase() === p.emailDich.trim().toLowerCase() && p.emailDich.trim().length > 0;
}

export async function emailDaXacMinhChoTaiKhoan(userId: string | null | undefined, emailDich: string): Promise<boolean> {
  if (!userId || !emailDich.trim()) return false;
  try {
    const u = await db.user.findFirst({ where: { id: userId, deletedAt: null, isActive: true }, select: { email: true, emailVerified: true } });
    return u ? laEmailDaXacMinh({ emailTk: u.email, emailVerified: u.emailVerified, emailDich }) : false;
  } catch {
    return false;
  }
}
