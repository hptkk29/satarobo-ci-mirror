// GET /api/news-media/news/<xx>/<khoá>.webp — phục vụ ảnh tin tức CÔNG KHAI từ kho cục bộ (OD-04).
// CHỈ phát ảnh mà nội dung HIỆN TẠI của một bài PUBLISHED đang dùng (NewsMediaUse ⋈ News công khai). Ảnh của nháp/chờ duyệt/đã gỡ/lưu trữ,
// ảnh mồ côi, khoá lạ, cờ TẮT ⇒ cùng một 404 (không lộ sự tồn tại). Bộ tối ưu `next/image` gọi route này để ra WebP/AVIF theo kích thước.
import { db } from "@/lib/db";
import { isNewsMediaLocalEnabled } from "@/lib/media/co";
import { khoMacDinh } from "@/lib/media/local-disk-store";
import { khoaTuDoan, khongTimThay, phanHoiAnh } from "@/lib/media/phuc-vu";
import { DIEU_KIEN_CONG_KHAI } from "@/lib/news/cong-khai";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  if (!isNewsMediaLocalEnabled()) return khongTimThay();
  const key = khoaTuDoan((await params).key);
  if (!key) return khongTimThay();
  const dong = await db.newsMedia.findFirst({
    where: { key, uses: { some: { news: { ...DIEU_KIEN_CONG_KHAI } } } },
    select: { sha256: true, mime: true, bytes: true },
  });
  if (!dong) return khongTimThay();
  const bytes = await khoMacDinh().get(key);
  if (!bytes) return khongTimThay();
  return phanHoiAnh(req, dong, bytes, "cong-khai");
}
