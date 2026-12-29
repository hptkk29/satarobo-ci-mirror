import { NextResponse } from "next/server";
import { z } from "zod";
import { isElearningOnlineEnabled } from "@/lib/flags";
import { requireActiveStudent } from "@/lib/portal/session";
import { vaoHocOnline } from "@/lib/portal/hoc-online";

/**
 * GET /api/portal/hoc-online/video?c=<courseId>&b=<lessonStableId> — PHÁT video bài học Online cho con ĐANG CHỌN của phụ huynh đăng nhập (Owner 13/12/2026, PA A).
 *
 * Cổng (theo thứ tự): cờ `ELEARNING_ONLINE_ENABLED` (404, trước khi đọc phiên) → phiên PARENT + con đang chọn (`requireActiveStudent`) → tham số → lõi
 * `linkXemVideo` (sở hữu + quyền + hạn + thu hồi + bài mở + vùng khoá) → 302 sang URL ký GET ngắn hạn của bucket riêng.
 * Danh tính KHÔNG đến từ query: chỉ `courseId` + `lessonStableId`. Mọi lỗi cổng trả 404 như "không có" (không lộ khoá/bài của người khác); thiếu kho ⇒ 503.
 * `<video>` xin lại route này mỗi khi URL ký hết hạn ⇒ mỗi lượt là một lượt hỏi lại cổng (thu hồi quyền có hiệu lực trong ≤ hạn URL ký).
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const id = z.string().trim().min(1).max(100);
const KHONG_CACHE = { "Cache-Control": "private, no-store" };

export async function GET(req: Request) {
  if (!isElearningOnlineEnabled()) return NextResponse.json({ ok: false, error: { code: "NOT_FOUND", message: "Không tìm thấy" } }, { status: 404 });
  await requireActiveStudent();
  const u = new URL(req.url);
  const c = id.safeParse(u.searchParams.get("c"));
  const b = id.safeParse(u.searchParams.get("b"));
  if (!c.success || !b.success) return NextResponse.json({ ok: false, error: { code: "BAD_REQUEST", message: "Yêu cầu không hợp lệ" } }, { status: 400, headers: KHONG_CACHE });

  const hv = await vaoHocOnline();
  const r = await hv.linkXemVideo(c.data, b.data);
  if (!r.ok) {
    if (r.ma === "KHO_CHUA_CAU_HINH") return NextResponse.json({ ok: false, error: { code: "STORAGE_UNCONFIGURED", message: "Kho video chưa sẵn sàng" } }, { status: 503, headers: KHONG_CACHE });
    return NextResponse.json({ ok: false, error: { code: "NOT_FOUND", message: "Không xem được video này" } }, { status: 404, headers: KHONG_CACHE });
  }
  return NextResponse.redirect(r.url, { status: 302, headers: KHONG_CACHE });
}
