import { draftMode } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_VE_XEM_TRUOC, duongXemTruocAnToan } from "@/lib/pub-anh/nhap-thuan";
import { veXemTruocConHieuLuc } from "@/lib/pub-anh/ve-xem-truoc";
import { originCuaRequest } from "@/lib/http/request-origin";

export const dynamic = "force-dynamic";

/**
 * Bật / tắt XEM TRƯỚC ảnh nháp trên trang công khai (Owner 04/12/2026, Task 5).
 *
 *   GET ?ve=<vé>&p=/duong  — vé do admin (`site-content:edit`) xin qua `taoLinkXemTruocAction`, ký HMAC, sống ≤ 30 phút,
 *                            gắn người phát: người phát bị khoá / xoá mềm / thu hồi phiên ⇒ vé chết ngay (Owner 05/12 mục 4).
 *                            Vé đúng ⇒ `draftMode().enable()` + cookie vé (httpOnly, hết hạn cùng vé) ⇒ chuyển về `p` (chỉ đường nội bộ).
 *                            Vé sai/hết hạn ⇒ 403, KHÔNG bật gì.
 *   GET ?thoat=1           — tắt Draft Mode, xoá cookie vé, về trang chủ.
 *
 * Route nằm dưới `/api/` (đường hạ tầng ⇒ đi được ở mọi host, `decideRoute` cho qua) vì trên PROD admin và trang công khai khác host.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const dm = await draftMode();

  if (q.get("thoat") === "1") {
    dm.disable();
    const res = NextResponse.redirect(new URL("/", originCuaRequest(req)), 303);
    res.cookies.delete(COOKIE_VE_XEM_TRUOC);
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  }

  const ve = q.get("ve");
  const con = await veXemTruocConHieuLuc(ve); // thiếu khoá ký / lỗi DB / người phát chết ⇒ 0 (fail-closed)
  if (con <= 0 || !ve) {
    return new NextResponse("Link xem trước đã hết hạn hoặc không hợp lệ. Hãy bấm «Xem trước» lại trong trang quản trị.", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
    });
  }

  dm.enable();
  const res = NextResponse.redirect(new URL(duongXemTruocAnToan(q.get("p")), originCuaRequest(req)), 303);
  res.cookies.set(COOKIE_VE_XEM_TRUOC, ve, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: con });
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
