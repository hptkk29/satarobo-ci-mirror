// GET /api/public/elearning-online/khoa/[slug]/hoc-thu/[bai]/video — PHÁT video bài HỌC THỬ công khai (không đăng nhập; Owner 24/12/2026 «Web công khai, Mobile giữ OD06»).
// 302 sang URL ký ngắn hạn của bucket riêng. Bài trả phí / ẩn / khoá ngừng bán ⇒ 404 giống "không có". Cờ + trần tần suất + lõi: `xuLyVideoHocThu`.
import { xuLyVideoHocThu } from "@/lib/elearning-online/cong-khai-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string; bai: string }> }) {
  const { slug, bai } = await ctx.params;
  return xuLyVideoHocThu(slug, bai, req.headers);
}
