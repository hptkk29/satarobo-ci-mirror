import "server-only";
import { db } from "@/lib/db";
import { canonicalPhone } from "@/lib/phone";

/**
 * SĐT ĐĂNG NHẬP của tài khoản, dạng chuẩn — số DUY NHẤT dùng được để nhận bài DISC bằng mã khi đã đăng nhập (`lib/disc/nhan.ts` so đúng số này).
 * KHÔNG lấy `contactPhone`: số đó chưa qua xác minh. Tài khoản Google/email chưa có số ⇒ `null`.
 */
export async function soNhanBaiCua(userId: string): Promise<string | null> {
  const u = await db.user.findFirst({ where: { id: userId, deletedAt: null }, select: { phone: true } });
  return canonicalPhone(u?.phone);
}

/** Che số để hiện trên màn: chỉ còn 3 số cuối. */
export const cheSo = (sdt: string): string => `số kết thúc bằng ${sdt.slice(-3)}`;
