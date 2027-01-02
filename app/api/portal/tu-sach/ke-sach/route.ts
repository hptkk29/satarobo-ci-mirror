/**
 * POST /api/portal/tu-sach/ke-sach — phụ huynh ĐÃ ĐĂNG NHẬP ghi vào kệ sách của CHÍNH MÌNH (yêu thích / đã mở / trang đang đọc).
 *
 *  body: `yeuCauKeSachSchema` → 200 { ok:true } · 400/401/403/409/413/415/429/503 { ok:false, loi } · 404 rỗng (cờ tắt).
 *  Thứ tự cổng: cờ TU_SACH_ENABLED → cùng nguồn gốc → phiên còn sống → trần tần suất → vai trong DB + chế độ học sinh → body → Zod.
 *  `userId` chỉ từ PHIÊN (schema từ chối ô lạ). KHÔNG log body; lỗi chỉ log MÃ.
 */
import { NextResponse } from "next/server";
import { isTuSachEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { maLoiAnToan } from "@/lib/disc/crm";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { docPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { duocDungKeSach, ghiKeSach } from "@/lib/portal/ke-sach";
import { yeuCauKeSachSchema, type MaLoiKeSach } from "@/lib/tu-sach/ke-sach";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 512;
/** Trình duyệt gom các lần lật trang, nhanh nhất một lượt ghi mỗi 1,5 giây ⇒ 400 lượt/10 phút. */
const LIMIT_USER = { max: 400, windowMs: 10 * 60_000 };
const KHONG_LUU_DEM = { "Cache-Control": "private, no-store" } as const;
const loi = (ma: MaLoiKeSach, status: number) => NextResponse.json({ ok: false, loi: ma }, { status, headers: KHONG_LUU_DEM });

export async function POST(req: Request) {
  if (!isTuSachEnabled()) return new NextResponse(null, { status: 404 });
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "portal-ke-sach");
  if (ngoai) return loi("DU_LIEU_SAI", ngoai.status);

  try {
    const phien = await docPhienMienPhi(isTuSachEnabled());
    if (!phien.ok) return loi("CHUA_DANG_NHAP", 401);
    if (!(await rateLimit({ key: `portal-ke-sach:${phien.userId}`, ...LIMIT_USER })).success) return loi("QUA_NHIEU_LAN", 429);
    if (!(await duocDungKeSach(phien.userId))) return loi("CHUA_DANG_NHAP", 401);

    const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
    if (!doc.ok) return loi("DU_LIEU_SAI", 413);
    let tho: unknown;
    try {
      tho = JSON.parse(doc.text);
    } catch {
      return loi("DU_LIEU_SAI", 400);
    }
    const yc = yeuCauKeSachSchema.safeParse(tho);
    if (!yc.success) return loi("DU_LIEU_SAI", 400);

    if ((await ghiKeSach(phien.userId, yc.data)) === "KE_DAY") return loi("KE_DAY", 409);
    return NextResponse.json({ ok: true }, { status: 200, headers: KHONG_LUU_DEM });
  } catch (e) {
    console.error("[portal-ke-sach] ghi:", maLoiAnToan(e));
    return loi("CHUA_LUU_DUOC", 503);
  }
}
