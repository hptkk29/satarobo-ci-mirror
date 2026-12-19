import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { DUONG_DOI_MAT_KHAU, sanitizeCallbackUrl } from "@/lib/auth/route-policy";

/**
 * FA W5 — TẦNG THẨM QUYỀN của cưỡng chế «PH đổi mật khẩu lần đầu»: đọc DB (JWT chỉ là đường nhanh ở proxy, có thể cũ/thiếu).
 *
 *  - Cờ V2 TẮT ⇒ `false` và KHÔNG chạm DB (PROD: không thêm truy vấn, không đổi hành vi).
 *  - `React.cache` ⇒ tối đa MỘT truy vấn mỗi request dù cổng gọi ở nhiều chỗ (layout + helper + action).
 *  - FAIL-CLOSED: không còn bản ghi người dùng ⇒ `true` (chặn). Lỗi DB ⇒ ném (không đoán «không bị buộc»).
 * Dùng cho PHIÊN PARENT đã được nơi gọi xác định; hàm không tự kiểm vai.
 */
export const docPhaiDoiMatKhau = cache(async (userId: string): Promise<boolean> => {
  if (!isGocGiaDinhV2Enabled()) return false;
  const row = await db.user.findUnique({ where: { id: userId }, select: { mustChangePassword: true } });
  if (!row) return true;
  return row.mustChangePassword === true;
});

/** Đường `/doi-mat-khau` kèm đích (đã sanitize; `/` hoặc chính trang này ⇒ bỏ). */
export function duongDoiMatKhau(callbackUrl?: string | null): string {
  if (typeof callbackUrl === "string" && callbackUrl.length > 0) {
    const sach = sanitizeCallbackUrl(callbackUrl);
    if (sach !== "/" && sach !== DUONG_DOI_MAT_KHAU && !sach.startsWith(`${DUONG_DOI_MAT_KHAU}?`)) {
      return `${DUONG_DOI_MAT_KHAU}?callbackUrl=${encodeURIComponent(sach)}`;
    }
  }
  return DUONG_DOI_MAT_KHAU;
}

/** Trang/layout/helper được phép `redirect`: PH còn bị buộc ⇒ chuyển `/doi-mat-khau`. Không bao giờ về `/login` (tránh vòng lặp `/login`↔`/portal`). */
export async function yeuCauDaDoiMatKhau(userId: string, callbackUrl?: string | null): Promise<void> {
  if (await docPhaiDoiMatKhau(userId)) redirect(duongDoiMatKhau(callbackUrl));
}
