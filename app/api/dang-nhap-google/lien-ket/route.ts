// Sang Google để LIÊN KẾT (ADR 0001 §11). GET vì trình duyệt tới đây bằng điều hướng, có khi từ host khác (hocvien. → satarobo.vn); quyền nằm ở
// VÉ đã ký, chỉ cấp sau khi phụ huynh gõ đúng mật khẩu (`app/(portal)/portal/ho-so/google-actions.ts`), không ở phương thức HTTP.
import { auth, signIn } from "@/lib/auth";
import { gocGoogle, urlGoogleHopLe } from "@/lib/auth/goc-google";
import { GOOGLE } from "@/lib/auth/google-ph";
import { VE_HO_SO_LOI } from "@/lib/auth/lien-ket-google";
import { docVe, layCookieVe } from "@/lib/auth/ve-lien-ket";
import { isPhDangNhapGoogleEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { ipChoRateLimit } from "@/lib/security/client-ip";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const chuyen303 = (diaChi: string) => new Response(null, { status: 303, headers: { Location: diaChi, "Cache-Control": "no-store" } });

export async function GET(request: Request): Promise<Response> {
  if (!isPhDangNhapGoogleEnabled()) return new Response(null, { status: 404 });
  try {
    const goc = gocGoogle(request.headers.get("host"));
    if (!goc) return chuyen303(VE_HO_SO_LOI);
    const { success } = await rateLimit({ key: `login-google:ip:${ipChoRateLimit(request.headers)}`, max: 10, windowMs: 60_000 });
    const tho = await layCookieVe();
    const ve = tho ? docVe(tho) : null;
    // Vé phải của CHÍNH người đang đăng nhập (đổi tài khoản giữa chừng ⇒ từ chối).
    if (!success || !ve || (await auth())?.user?.id !== ve.userId) return chuyen303(VE_HO_SO_LOI);
    const url: unknown = await signIn(GOOGLE, { redirect: false, redirectTo: "/portal/ho-so" });
    return chuyen303(urlGoogleHopLe(url, goc) ? url : VE_HO_SO_LOI);
  } catch (e) {
    console.error("[lien-ket-google] lỗi khi bắt đầu:", e instanceof Error ? e.name : "khong-ro");
    return chuyen303(VE_HO_SO_LOI);
  }
}
