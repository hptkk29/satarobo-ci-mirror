import "server-only";
import { getPublicUrl } from "@/lib/storage/r2-client";
import { laKhoaAnhBia } from "./anh-bia";

/**
 * Khoá ảnh bìa ⇒ URL công khai (CDN). Khoá KHÔNG đúng vùng/dạng (dữ liệu cũ, nhập tay) hoặc kho chưa cấu hình ⇒ `null` — trang vẽ khung giữ chỗ,
 * không bao giờ đẩy một khoá lạ ra HTML.
 */
export function urlAnhBiaCongKhai(key: string | null | undefined): string | null {
  if (!laKhoaAnhBia(key)) return null;
  try {
    return getPublicUrl(key);
  } catch {
    return null;
  }
}
