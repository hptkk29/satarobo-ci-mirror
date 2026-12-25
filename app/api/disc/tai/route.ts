/**
 * POST /api/disc/tai — ĐÃ GỠ (HF4, Owner 02/12/2026 «Public Site — chặn toàn bộ chức năng xuất báo cáo»).
 *
 * Trước đây đổi `tokenTai` (trả ở `/api/disc/luu`) lấy báo cáo ĐẦY ĐỦ (JSON có tên/năm sinh/điểm, hoặc HTML in được) mà không cần email
 * hay tài khoản. Nay hồ sơ DISC đầy đủ chỉ đến qua: (A) liên kết email `/disc/xem#token` (`POST /api/disc/xem`) hoặc (B) Cổng PH đã đăng nhập
 * (`/portal/disc/[id]/bao-cao`, nhận bài). Route giữ lại DUY NHẤT để mọi yêu cầu nhận CÙNG MỘT 404 như token sai trước đây — không oracle,
 * không đọc thân, không chạm DB, không chặn tần suất (không có gì để đếm), không log. GET không export ⇒ 405 của Next như cũ.
 */
import { NextResponse } from "next/server";
import { isDiscEnabled } from "@/lib/flags";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TIEU_DE_AN_TOAN = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
} as const;

export async function POST(_req: Request): Promise<NextResponse> {
  if (!isDiscEnabled()) return new NextResponse(null, { status: 404 }); // lưới [DISC-QA-GATE-02]: cổng cờ đứng đầu mọi route DISC
  return NextResponse.json({ ok: false, loi: "TOKEN_KHONG_HOP_LE" }, { status: 404, headers: TIEU_DE_AN_TOAN });
}
