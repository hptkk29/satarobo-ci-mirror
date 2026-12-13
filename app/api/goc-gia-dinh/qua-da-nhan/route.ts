/**
 * GET /api/goc-gia-dinh/qua-da-nhan → `{ boQua: NguonQua[] }`: những bộ quà trình duyệt này mở lại được (thẻ `sr_qua` ký ở máy chủ).
 * Cho menu «Góc gia đình»: menu nằm trong layout, mà layout đọc cookie sẽ làm mọi trang public (kể cả ISR) thành động.
 * Không đăng nhập (chỉ đọc thẻ của chính người hỏi), không nhận tham số, không trả dữ liệu cá nhân, không cho đệm.
 */
import { NextResponse } from "next/server";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { cacBoQuaMoLaiDuoc } from "@/lib/goc-gia-dinh/qua-da-nhan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isGocGiaDinhV2Enabled()) return new NextResponse(null, { status: 404 });
  return NextResponse.json({ boQua: await cacBoQuaMoLaiDuoc() }, { headers: { "Cache-Control": "private, no-store" } });
}
