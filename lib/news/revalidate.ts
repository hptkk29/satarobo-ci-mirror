// lib/news/revalidate.ts — làm mới cache trang công khai sau khi bài tin đổi (PS-v3 NW-1).
// (`lib/public-site/revalidate.ts` chưa có trên `test` — helper này đặt trong `lib/news/`; khi lane giao diện
// có helper chung thì gộp lại.)
//
// Vá lỗi cũ: `updateNews` chỉ revalidate slug MỚI (slug cũ vẫn phục vụ bản ISR cũ tới 300s) và có thể gọi
// `revalidatePath("/tin-tuc/")` với slug rỗng; xoá bài không làm mới trang chi tiết.
import { revalidatePath } from "next/cache";

/** THUẦN: danh sách đường công khai cần làm mới. Bỏ slug rỗng/không hợp lệ; slug cũ + mới đều có mặt. */
export function duongDanCongKhaiCanLamMoi(slug: string | null | undefined, slugCu?: string | null): string[] {
  const hopLe = (s: string | null | undefined): s is string => !!s && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
  const ra = new Set<string>(["/tin-tuc", "/sitemap.xml"]);
  // Ảnh OG (`app/tin-tuc/[slug]/og`, revalidate 3600) cũng phải được làm mới: gỡ/đổi bài mà OG còn cache là lộ tiêu đề cũ (kiểm toán L5 mục 3).
  for (const s of [slug, slugCu]) {
    if (hopLe(s)) {
      ra.add(`/tin-tuc/${s}`);
      ra.add(`/tin-tuc/${s}/og`);
    }
  }
  return [...ra];
}

export function lamMoiTinTuc(slug: string | null | undefined, slugCu?: string | null): void {
  for (const p of duongDanCongKhaiCanLamMoi(slug, slugCu)) revalidatePath(p);
  // Trang chuyên mục / tag phân trang theo tham số động.
  revalidatePath("/tin-tuc/category/[slug]", "page");
  revalidatePath("/tin-tuc/tag/[slug]", "page");
}
