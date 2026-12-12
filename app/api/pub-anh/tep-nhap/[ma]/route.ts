import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { requireLiveSession } from "@/lib/auth/live-session";
import { checkAnyPermission } from "@/lib/auth/check-permission";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { db } from "@/lib/db";
import { COOKIE_VE_XEM_TRUOC } from "@/lib/pub-anh/nhap-thuan";
import { veXemTruocConHieuLuc } from "@/lib/pub-anh/ve-xem-truoc";
import { MA_TEP_NHAP_RE, PUB_ANH_TEP_NHAP_PAGE_KEY, phanTichTep } from "@/lib/pub-anh/tep-nhap-thuan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CHAN = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

// Vé còn hạn VÀ người phát vé còn sống trong DB (khoá / xoá mềm / thu hồi ⇒ vé chết ngay — Owner 05/12 mục 4).
async function coVeXemTruoc(): Promise<boolean> {
  return (await veXemTruocConHieuLuc((await cookies()).get(COOKIE_VE_XEM_TRUOC)?.value)) > 0;
}

async function laNguoiXemAdmin(): Promise<boolean> {
  const s = await requireLiveSession();
  return !!s?.user?.id && (await checkAnyPermission(PAGE_GATES["/site-content"]));
}

/**
 * GET /api/pub-anh/tep-nhap/<mã> — phát ảnh NHÁP riêng tư. Được xem khi: (a) đang cầm vé XEM TRƯỚC còn hạn (cookie do
 * `/api/pub-anh/xem-truoc` đặt — trang công khai ở chế độ xem trước), hoặc (b) phiên admin còn sống có `site-content:view`.
 * Còn lại 404 (không lộ mã nào tồn tại). Không bao giờ cache chung (`private, no-store`); `/_next/image` không với tới `/api/**`
 * (`localPatterns`, [NIC-04]). Nháp đã bỏ / đã xuất bản ⇒ dòng tệp đã xoá ⇒ 404 kể cả có vé.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ ma: string }> }) {
  const { ma } = await ctx.params;
  const khong = () => new NextResponse("Không tìm thấy", { status: 404, headers: { ...CHAN, "Content-Type": "text/plain; charset=utf-8" } });
  if (!MA_TEP_NHAP_RE.test(ma)) return khong();
  if (!(await coVeXemTruoc()) && !(await laNguoiXemAdmin())) return khong();
  // Đọc trần bằng `db` như các trình đọc ảnh public khác (`lib/pub-anh/doc-ghi-de.ts`): người xem có thể là khách cầm vé xem trước.
  const d = await db.sitePageContent
    .findUnique({ where: { pageKey_contentKey: { pageKey: PUB_ANH_TEP_NHAP_PAGE_KEY, contentKey: ma } }, select: { contentValue: true } })
    .catch(() => null);
  const t = d ? phanTichTep(d.contentValue) : null;
  if (!t) return khong();
  return new NextResponse(new Uint8Array(Buffer.from(t.b64, "base64")), {
    status: 200,
    headers: { ...CHAN, "Content-Type": t.mime, "Content-Disposition": "inline", "Content-Security-Policy": "default-src 'none'; sandbox", "Cross-Origin-Resource-Policy": "same-origin", "Referrer-Policy": "no-referrer" },
  });
}
