// lib/news/cong-khai.ts — điều kiện "bài công khai" DÙNG CHUNG cho mọi đường ĐỌC công khai (trang chi tiết, metadata,
// ảnh OG, sitemap, danh sách, chuyên mục, tag, bài liên quan). Một bài chỉ lộ ra ngoài khi `status = PUBLISHED`
// (nháp, chờ duyệt, đã duyệt, đã gỡ, lưu trữ, xoá mềm ⇒ KHÔNG). `isPublished` là bản phản chiếu nên kiểm CẢ HAI (CHECK ở DB giữ chúng khớp).
import { laCongKhai, type NewsStatusValue } from "./state-machine";

/** Mảnh `where` của Prisma cho mọi truy vấn công khai: `{ ...DIEU_KIEN_CONG_KHAI, slug }`. */
export const DIEU_KIEN_CONG_KHAI = { status: "PUBLISHED", isPublished: true } as const;

export function laBaiCongKhai(post: { status: string; isPublished: boolean } | null | undefined): boolean {
  return !!post && post.isPublished === true && laCongKhai(post.status as NewsStatusValue);
}
