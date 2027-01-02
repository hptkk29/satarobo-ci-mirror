import "server-only";
import type { Prisma } from "@prisma/client";
import { logUserAudit } from "@/lib/audit/log";
import { db } from "@/lib/db";
import { isPhDangNhapGoogleEnabled } from "@/lib/flags";
import { GOOGLE } from "./google-ph";
import { dichCongSauDangNhap } from "./route-policy";

/** Màn «Cài đặt hồ sơ». Nằm trong khu `/portal` (route group (auth)) ⇒ proxy gác như mọi trang cổng, không phải thêm đường vào `decideRoute()`. */
export const DUONG_HOAN_TAT_HO_SO = "/portal/hoan-tat-ho-so";

/** Đích sau khi hoàn tất hồ sơ: chỉ nhận trang trong khu `/portal` (danh sách trắng `dichCongSauDangNhap`), không quay về chính màn này. Còn lại ⇒ trang chủ cổng. */
export function dichSauHoSo(callbackUrl: unknown): string {
  const d = dichCongSauDangNhap(typeof callbackUrl === "string" ? callbackUrl : null);
  return d && !d.pathname.startsWith(DUONG_HOAN_TAT_HO_SO) ? d.pathname + d.search : "/portal";
}

/** Phụ huynh vào bằng Google mà chưa có số liên lạc nào. Có `phone` (đã OTP) hoặc `contactPhone` ⇒ xong. */
export function dieuKienThieuHoSoGoogle(userId: string) {
  return { id: userId, phone: null, contactPhone: null, accounts: { some: { provider: GOOGLE } } } satisfies Prisma.UserWhereInput;
}

/** Cờ TẮT ⇒ `false`, KHÔNG chạm DB. */
export async function canHoanTatHoSoGoogle(userId: string): Promise<boolean> {
  if (!isPhDangNhapGoogleEnabled()) return false;
  return (await db.user.count({ where: dieuKienThieuHoSoGoogle(userId) })) > 0;
}

/** Ghi hồ sơ của CHÍNH phụ huynh (nơi gọi đã xác minh phiên sống + PARENT thuần). Điều kiện nằm TRONG phép ghi: gửi hai lần / hồ sơ đã đủ ⇒ 0 dòng, không đè. Trả `true` khi CHÍNH lượt này ghi. */
export async function ghiHoSoGoogle(userId: string, d: { hoTen: string; soDienThoai: string }): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const { count } = await tx.user.updateMany({ where: dieuKienThieuHoSoGoogle(userId), data: { name: d.hoTen, contactPhone: d.soDienThoai } });
    if (count === 0) return false;
    await logUserAudit({
      userId,
      action: "UPDATE",
      actorId: userId,
      actorName: "Phụ huynh (đăng nhập Google)",
      changedFields: ["name", "contactPhone"],
      reason: "Phụ huynh hoàn tất hồ sơ sau khi vào bằng Google",
      tx,
    });
    return true;
  });
}
