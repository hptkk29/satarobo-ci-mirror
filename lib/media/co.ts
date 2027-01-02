// lib/media/co.ts — CỜ kho ảnh tin tức lưu trên VPS (OD-04): TẮT mặc định.
// Bật = `NEWS_MEDIA_LOCAL="true"` VÀ `NEWS_MEDIA_DIR` (thư mục bind mount) có giá trị. Thiếu một trong hai ⇒ tắt ⇒ mọi route ảnh trả 404,
// đường tải ảnh cũ (R2) của admin giữ nguyên, không gãy. Không còn chặn PROD vì thiếu gỡ EXIF: `sharp` mã hoá lại + gỡ metadata (Owner duyệt 01/12).
export function isNewsMediaLocalEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.NEWS_MEDIA_LOCAL === "true" && !!env.NEWS_MEDIA_DIR?.trim();
}

/** Gốc URL công khai của ảnh `media:<khoá>`: kho cục bộ ⇒ route nội bộ; có CDN riêng thì đặt `MEDIA_PUBLIC_URL`. */
export const GOC_ANH_CONG_KHAI = "/api/news-media";
export const GOC_ANH_ADMIN = "/api/admin/news/media";

export function gocAnhCongKhai(env: Record<string, string | undefined> = process.env): string | undefined {
  const cdn = env.MEDIA_PUBLIC_URL?.trim();
  if (cdn) return cdn.replace(/\/+$/, "");
  return isNewsMediaLocalEnabled(env) ? GOC_ANH_CONG_KHAI : undefined;
}
