// lib/media/url-anh.ts — MỘT bộ giải URL ảnh tin tức dùng chung (renderer khối, ảnh bìa trang chi tiết, thẻ danh sách, OG/JSON-LD).
// THUẦN. Không bao giờ đẩy nguyên `media:<khoá>` ra HTML/metadata (kiểm toán L5 #1356 mục 6).
import { laKhoaMediaHopLe } from "@/lib/news/content-schema";
import { gocAnhCongKhai } from "./co";

/** Tiền tố route phát ảnh từ kho cục bộ — ảnh dưới đây KHÔNG được qua bộ tối ưu của next/image (xem `laAnhKhoCucBo`). */
export const TIEN_TO_ANH_KHO = "/api/news-media/";
export const TIEN_TO_ANH_ADMIN = "/api/admin/news/media/";

/**
 * `media:<khoá>` → `<gốc>/<khoá>`; URL khác giữ nguyên. Không có gốc (cờ kho TẮT, chưa có CDN) hoặc khoá hỏng ⇒ `null` (không hiện ảnh, không lộ đường nội bộ).
 * `mediaBaseUrl` ghi đè gốc (xem trước admin).
 */
export function urlAnhCongKhai(src: string | null | undefined, mediaBaseUrl?: string): string | null {
  if (!src) return null;
  if (!src.startsWith("media:")) return src;
  const key = src.slice("media:".length);
  const base = (mediaBaseUrl ?? gocAnhCongKhai())?.replace(/\/+$/, "");
  if (!base || !laKhoaMediaHopLe(key)) return null;
  return `${base}/${key}`;
}

/** URL TUYỆT ĐỐI cho OG/Twitter/JSON-LD (crawler cần `https://…`). Đường nội bộ `/…` được nối với gốc site. */
export function urlAnhTuyetDoi(src: string | null | undefined, siteBase: string): string | null {
  const u = urlAnhCongKhai(src);
  if (!u) return null;
  return u.startsWith("/") ? `${siteBase.replace(/\/+$/, "")}${u}` : u;
}

/**
 * Ảnh phát từ KHO CỤC BỘ ⇒ hiển thị với `unoptimized` (phát thẳng, không qua `/_next/image`).
 * Lý do (đo ở Next 16.4.5, `image-optimizer.js`): bộ tối ưu giữ biến thể đã tối ưu tới `max(max-age của nguồn, images.minimumCacheTTL)` mà
 * `minimumCacheTTL` mặc định = 14400 giây (4 giờ) và cấu hình toàn site không đặt lại ⇒ gỡ bài/tắt cờ có thể còn phát ảnh tới 4 giờ dù route
 * kho đã trả 404. Phát thẳng + `Cache-Control: max-age=60, must-revalidate` + ETag thì hiệu lực trong ≤ 60 giây.
 */
export const laAnhKhoCucBo = (src: string | null | undefined): boolean =>
  !!src && (src.startsWith(TIEN_TO_ANH_KHO) || src.startsWith(TIEN_TO_ANH_ADMIN));
