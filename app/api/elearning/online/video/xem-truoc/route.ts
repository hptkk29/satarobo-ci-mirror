import { NextResponse } from "next/server";
import { z } from "zod";
import { requireLiveSession } from "@/lib/auth/live-session";
import { resolveActor } from "@/lib/auth/actor";
import { can } from "@/lib/auth/can";
import { fail } from "@/lib/api/response";
import { rateLimit } from "@/lib/rate-limit";
import { chanApiKhiTat, chanApiOnlineKhiTat } from "@/lib/elearning/api-gate";
import { xinLinkVideoXemTruoc } from "@/lib/elearning-online/xem-truoc-video";

/**
 * GET /api/elearning/online/video/xem-truoc?c=<courseId>&l=<lessonId> — NHÂN VIÊN xem trước video của một bài Online (Owner 22/12/2026).
 *
 * Gác (cùng thứ tự route tải video): cờ chung → cờ Online → phiên SỐNG → `onl:course:manage` (Đào tạo/Quản trị; Marketing chỉ có `view` ⇒ không xem nội dung
 * trả phí) → giới hạn tần suất → `kyLinkVideoXemTruoc` (bài thuộc ĐÚNG khoá, loại VIDEO, khoá trong vùng Online, kho riêng) → 302 sang URL ký ngắn hạn.
 * Không ghi tiến độ, không cấp quyền học. Mọi lỗi về bài trả 404 như "không có"; thiếu kho ⇒ 503. `<video>` xin lại route này khi URL ký hết hạn.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const id = z.string().trim().min(1).max(100);
const KHONG_CACHE = { "Cache-Control": "private, no-store" };
const loi = (code: string, message: string, status: number) => fail(code, message, { status, headers: KHONG_CACHE });

export async function GET(req: Request) {
  const chanCo = chanApiKhiTat();
  if (chanCo) return chanCo;
  const chanOnline = chanApiOnlineKhiTat();
  if (chanOnline) return chanOnline;
  const session = await requireLiveSession();
  if (!session?.user?.id) return loi("UNAUTHENTICATED", "Chưa đăng nhập", 401);
  const actor = await resolveActor(session.user.id);
  if (!can(actor, "onl:course:manage")) return loi("PERMISSION_DENIED", "Không có quyền xem trước khoá online", 403);

  const u = new URL(req.url);
  const c = id.safeParse(u.searchParams.get("c"));
  const l = id.safeParse(u.searchParams.get("l"));
  if (!c.success || !l.success) return loi("BAD_REQUEST", "Yêu cầu không hợp lệ", 400);

  const gioiHan = await rateLimit({ key: `onl-video-xem-truoc:${session.user.id}`, max: 600, windowMs: 60 * 60 * 1000 });
  if (!gioiHan.success) return loi("RATE_LIMITED", "Mở video quá nhiều lần, thử lại sau ít phút", 429);

  const r = await xinLinkVideoXemTruoc({ courseId: c.data, lessonId: l.data });
  if (!r.ok) {
    if (r.ma === "KHO_CHUA_CAU_HINH") return loi("STORAGE_UNCONFIGURED", "Kho video chưa sẵn sàng", 503);
    return loi("NOT_FOUND", "Không xem được video này", 404);
  }
  return NextResponse.redirect(r.url, { status: 302, headers: KHONG_CACHE });
}
