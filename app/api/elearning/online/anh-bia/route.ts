import { z } from "zod";
import { requireLiveSession } from "@/lib/auth/live-session";
import { resolveActor } from "@/lib/auth/actor";
import { can } from "@/lib/auth/can";
import { fail, ok } from "@/lib/api/response";
import { rateLimit } from "@/lib/rate-limit";
import { chanApiKhiTat, chanApiOnlineKhiTat } from "@/lib/elearning/api-gate";
import { ANH_BIA_TOI_DA_BYTE } from "@/lib/elearning-online/anh-bia";
import { xinTaiAnhBia } from "@/lib/elearning-online/anh-bia-luu";

/**
 * POST /api/elearning/online/anh-bia (multipart: `c` = courseId, `file`) — TẢI ẢNH BÌA (thumbnail) khoá Online (Owner 22/12/2026).
 *
 * Gác (cùng thứ tự các route Online khác): cờ chung → cờ Online → phiên SỐNG → `onl:course:manage` (Đào tạo/Quản trị; Marketing chỉ xem) → giới hạn tần suất
 * → kích thước → định dạng theo BYTE ĐẦU TỆP (JPG/PNG/WebP; SVG không nhận) → khoá học còn tồn tại → ghi kho ảnh CÔNG KHAI dưới `onl/anh-bia/<courseId>/<uuid>`.
 * Route KHÔNG ghi cột của khoá: trả `{ key, url }`, client lưu qua `datAnhBiaAction` (audit). Không đụng kho riêng chứa video/bài trả phí.
 * (Không dùng `/api/admin/upload`: route đó so vai viết tay và không có vai Đào tạo.)
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const KHONG_CACHE = { "Cache-Control": "private, no-store" };
const loi = (code: string, message: string, status: number) => fail(code, message, { status, headers: KHONG_CACHE });
const courseId = z.string().trim().min(1).max(64);

export async function POST(req: Request) {
  const chanCo = chanApiKhiTat();
  if (chanCo) return chanCo;
  const chanOnline = chanApiOnlineKhiTat();
  if (chanOnline) return chanOnline;
  const session = await requireLiveSession();
  if (!session?.user?.id) return loi("UNAUTHENTICATED", "Chưa đăng nhập", 401);
  const actor = await resolveActor(session.user.id);
  if (!can(actor, "onl:course:manage")) return loi("PERMISSION_DENIED", "Không có quyền sửa khoá online", 403);

  const gioiHan = await rateLimit({ key: `onl-anh-bia:${session.user.id}`, max: 60, windowMs: 60 * 60 * 1000 });
  if (!gioiHan.success) return loi("RATE_LIMITED", "Tải ảnh quá nhiều lần, thử lại sau ít phút", 429);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return loi("BAD_REQUEST", "Yêu cầu không hợp lệ", 400);
  }
  const c = courseId.safeParse(form.get("c"));
  const tep = form.get("file");
  if (!c.success || !(tep instanceof File)) return loi("BAD_REQUEST", "Yêu cầu không hợp lệ", 400);
  if (tep.size > ANH_BIA_TOI_DA_BYTE) return loi("FILE_TOO_LARGE", "Ảnh quá lớn — tối đa 5 MB", 413);

  const r = await xinTaiAnhBia({ courseId: c.data, bytes: new Uint8Array(await tep.arrayBuffer()) });
  if (!r.ok) {
    if (r.ma === "TEP_QUA_LON") return loi("FILE_TOO_LARGE", "Ảnh quá lớn — tối đa 5 MB", 413);
    if (r.ma === "TEP_KHONG_PHAI_ANH") return loi("UNSUPPORTED_FILE", "Chỉ nhận ảnh JPG, PNG hoặc WebP", 415);
    if (r.ma === "KHOA_KHONG_TON_TAI") return loi("NOT_FOUND", "Khoá không tồn tại", 404);
    return loi("STORAGE_ERROR", "Không lưu được ảnh, thử lại sau", 503);
  }
  return ok({ key: r.key, url: r.url }, { headers: KHONG_CACHE });
}
