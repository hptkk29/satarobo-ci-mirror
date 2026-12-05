import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { requireLiveSession } from "@/lib/auth/live-session";
import { checkAnyPermission } from "@/lib/auth/check-permission";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { db } from "@/lib/db";
import { ANH_NGHI_CHUA_DUYET, BAN_GOC_ANH_NGHI, KIEM_TOAN_ANH_NGHI_PAGE_KEY, phanTichBanGoc } from "@/lib/pub-anh/anh-nghi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CHAN = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

/**
 * GET /api/pub-anh/kiem-toan/<mã> — phát BẢN GỐC của một trong bốn ảnh nghi chưa rõ nguồn (Owner 05/12 «Security Closure» mục A) cho
 * KIỂM TOÁN. Chỉ admin có phiên CÒN SỐNG (khoá / xoá mềm / thu hồi ⇒ từ chối) và có `site-content:view`. Vô danh, không quyền, mã
 * không thuộc danh sách nghi, dòng kho thiếu hoặc lệch sha256 ⇒ 404 (không lộ gì). Không bao giờ cache chung; `/_next/image` không với
 * tới `/api/**` (`localPatterns`). Không có vé xem trước: ảnh này không bao giờ được lên trang công khai.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ ma: string }> }) {
  const { ma } = await ctx.params;
  const khong = () => new NextResponse("Không tìm thấy", { status: 404, headers: { ...CHAN, "Content-Type": "text/plain; charset=utf-8" } });
  if (!ANH_NGHI_CHUA_DUYET.has(ma)) return khong();
  const s = await requireLiveSession();
  if (!s?.user?.id || !(await checkAnyPermission(PAGE_GATES["/site-content"]))) return khong();
  // Đọc trần bằng `db` như route nháp riêng tư (`tep-nhap/[ma]`): SitePageContent không theo cơ sở; cổng quyền đã chạy ở trên.
  const d = await db.sitePageContent
    .findUnique({ where: { pageKey_contentKey: { pageKey: KIEM_TOAN_ANH_NGHI_PAGE_KEY, contentKey: ma } }, select: { contentValue: true } })
    .catch(() => null);
  const g = d ? phanTichBanGoc(d.contentValue) : null;
  const goc = BAN_GOC_ANH_NGHI[ma];
  if (!g || !goc) return khong();
  // Byte phát ra phải ĐÚNG bản gốc đã đo trước khi gỡ (sha256 + số byte) — dòng bị sửa / hỏng ⇒ 404, không phát byte lạ.
  const byte = Buffer.from(g.b64, "base64");
  if (byte.length !== goc.byte || createHash("sha256").update(byte).digest("hex") !== goc.sha256) return khong();
  return new NextResponse(new Uint8Array(byte), {
    status: 200,
    headers: {
      ...CHAN,
      "Content-Type": g.mime,
      "Content-Disposition": "inline",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Kiem-Toan-Sha256": goc.sha256,
    },
  });
}
