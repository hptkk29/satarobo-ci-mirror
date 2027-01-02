import { NextRequest } from "next/server";
import { auth, handlers } from "@/lib/auth";
import { gocGoogle } from "@/lib/auth/goc-google";
import { VE_LOI_GOOGLE } from "@/lib/auth/google-ph";
import { laDatCookiePhien } from "@/lib/auth/cookie-phien-nen";
import { checkSessionLiveness } from "@/lib/auth/live-session";
import { isPhDangNhapGoogleEnabled } from "@/lib/flags";
import { henGhiSuKien } from "@/lib/goc-gia-dinh/server/su-kien-may-chu";

// =============================================================================
// `/api/auth/session` KHÔNG trả phiên của tài khoản đã khoá / xoá / đổi mật khẩu (Owner 05/12/2026, mục 6).
//
// Đo 04/12 trên TEST: tài khoản QA đã khoá + xoá mềm vẫn GET `/api/auth/session` ra tên + vai, vì Auth.js chỉ giải mã JWT
// (chiến lược `jwt`, không chạm DB). Mọi trang/API thật đã từ chối (layout + `requireLiveSession`), nhưng client
// (`useSession`) và ai cầm cookie vẫn đọc được «phiên hợp lệ».
//
// Sửa ở ĐÂY, không ở `callbacks.session` của `lib/auth.ts`: callback đó chạy ở MỌI lần `auth()` trong app ⇒ thêm một câu DB
// cho mọi trang. Chỉ endpoint `session` (GET đọc, POST `update()`) cần hỏi DB.
//
// Phiên chết ⇒ trả ĐÚNG thân Auth.js trả cho người chưa đăng nhập (`null`, không cache) và KHÔNG gọi handler ⇒ không phát lại
// cookie gia hạn. KHÔNG tự xoá cookie (sự cố 22/07 ở `lib/auth.ts`: xoá cookie sai tên/domain đá văng mọi môi trường) — lối
// dọn cookie là `/dang-xuat`, layout đã redirect tới đó. DB lỗi ⇒ coi như phiên chết (fail-closed, AUTH-03).
// =============================================================================

const PHIEN_RONG_HEADERS = { "Content-Type": "application/json", "Cache-Control": "private, no-cache, no-store", Expires: "0", Pragma: "no-cache" };

function laEndpointSession(req: NextRequest): boolean {
  return /\/session\/?$/.test(req.nextUrl.pathname);
}

async function phienDaChet(): Promise<boolean> {
  const s = await auth();
  if (!s?.user?.id) return false; // không có phiên ⇒ để Auth.js tự trả `null` như cũ
  try {
    return !(await checkSessionLiveness(s.user.id, s.user.tokenVersion)).live;
  } catch {
    return true;
  }
}

function phienRong(): Response {
  return new Response("null", { status: 200, headers: PHIEN_RONG_HEADERS });
}

/**
 * Phễu «Góc gia đình»: đăng nhập được / không được. CHỈ đọc phản hồi của Auth.js, trả lại đúng phản hồi đó. Dấu thành công là có ĐẶT cookie phiên
 * (đăng nhập sai từ `signIn` của trình duyệt vẫn là 200 kèm `url` lỗi). Google không đặt phiên mà cũng không về `/login` kèm lỗi (vd lượt liên kết tài khoản) ⇒ không đếm.
 */
async function demDangNhap(res: Response): Promise<Response> {
  if (res.headers.getSetCookie().some(laDatCookiePhien)) await henGhiSuKien("auth_success", "chung");
  else {
    const ve = res.headers.get("location");
    if (ve === null || /\/login\?(?:.*&)?(?:error|loi)=/.test(ve)) await henGhiSuKien("auth_failure", "chung");
  }
  return res;
}

export async function GET(req: NextRequest): Promise<Response> {
  if (laEndpointSession(req) && (await phienDaChet())) return phienRong();
  if (isPhDangNhapGoogleEnabled() && /\/callback\/google\/?$/.test(req.nextUrl.pathname)) {
    // `req.url` trên PROD là địa chỉ lắng nghe (0.0.0.0:3000, xem lib/auth/goc-google.ts) ⇒ dựng lại theo gốc; host khác gốc ⇒ từ chối.
    const goc = gocGoogle(req.headers.get("host"));
    if (!goc) return new Response(null, { status: 303, headers: { Location: VE_LOI_GOOGLE, "Cache-Control": "no-store" } });
    return demDangNhap(await handlers.GET(new NextRequest(new URL(req.nextUrl.pathname + req.nextUrl.search, goc), req)));
  }
  return handlers.GET(req);
}

export async function POST(req: NextRequest): Promise<Response> {
  if (laEndpointSession(req) && (await phienDaChet())) return phienRong();
  const res = await handlers.POST(req);
  return /\/callback\/credentials\/?$/.test(req.nextUrl.pathname) ? demDangNhap(res) : res;
}
