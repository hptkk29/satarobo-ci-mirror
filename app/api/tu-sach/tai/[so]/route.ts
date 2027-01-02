/**
 * GET /api/tu-sach/tai/<so> — ĐÃ GỠ (HF4, Owner 02/12/2026: «Tủ sách không còn đường tải trực tiếp tài liệu Sata Robo»).
 *
 * Trước đây trả link R2 ký sẵn ÉP TẢI PDF ebook chỉ nhờ cookie `sr_ctt` (đã để lại thông tin trên Public Site). Nay tài liệu Sata Robo chỉ đến
 * qua (A) email hoặc (B) Cổng PH đã đăng nhập (`/api/portal/tu-sach/tai/<so>`, giữ nguyên). Đọc trong hệ thống vẫn qua `/api/tu-sach/trang`.
 * Route giữ lại DUY NHẤT để mọi yêu cầu nhận CÙNG MỘT 404 rỗng — không đọc cookie, không chạm kho, không ký link, không phân biệt số sách.
 */
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}
