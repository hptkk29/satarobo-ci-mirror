// GET /api/admin/news/media/news/<xx>/<khoá>.webp — xem ảnh tin tức (kể cả của nháp / chờ duyệt) trong Admin: xem trước editor, hàng duyệt.
// Cổng: đăng nhập + `news:view` (AUTH-02, ngay đầu hàm). Cache riêng tư.
import { auth } from "@/lib/auth";
import { assertPermission } from "@/lib/auth/check-permission";
import { db } from "@/lib/db";
import { isNewsMediaLocalEnabled } from "@/lib/media/co";
import { khoMacDinh } from "@/lib/media/local-disk-store";
import { khoaTuDoan, khongTimThay, phanHoiAnh } from "@/lib/media/phuc-vu";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  // Cờ kho TẮT ⇒ 404 NGAY, trước cả đăng nhập (nhất quán với các route ảnh khác).
  if (!isNewsMediaLocalEnabled()) return khongTimThay();
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });
  try {
    await assertPermission("news:view");
  } catch {
    return new Response("Forbidden", { status: 403 });
  }
  const key = khoaTuDoan((await params).key);
  if (!key) return khongTimThay();
  const dong = await db.newsMedia.findUnique({ where: { key }, select: { sha256: true, mime: true, bytes: true } });
  if (!dong) return khongTimThay();
  const bytes = await khoMacDinh().get(key);
  if (!bytes) return khongTimThay();
  return phanHoiAnh(req, dong, bytes, "admin");
}
