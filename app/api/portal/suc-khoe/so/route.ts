/**
 * POST /api/portal/suc-khoe/so — sổ sức khỏe LƯU TRONG TÀI KHOẢN của CHÍNH phụ huynh đang đăng nhập (đọc lại, bật/rút đồng ý, thêm, xoá).
 *
 *  body: `yeuCauSoSchema` → 200 { ok:true, so } · 400/401/403/404/409/413/415/429/503 { ok:false, loi } · 404 rỗng (cờ tắt, xem dưới).
 *  Thứ tự cổng: cờ → cùng nguồn gốc → phiên còn sống → trần tần suất → vai trong DB + chế độ học sinh → body → Zod → (trong giao dịch) đồng ý.
 *  Cờ lưu TẮT (kể cả khi `SUC_KHOE_ENABLED` tắt): chính chủ ĐÃ TỪNG lưu vẫn xem / tải / xoá / rút được (`VIEC_KHI_TAM_DUNG`); việc ghi thêm và mọi người khác ⇒ 404 rỗng.
 *  `userId` chỉ từ PHIÊN. Dữ liệu sức khỏe đi trong THÂN yêu cầu, không trên URL. KHÔNG log body hay chi tiết lỗi Zod; lỗi chỉ log MÃ.
 */
import { NextResponse } from "next/server";
import { isSucKhoeBaoCaoMoiEnabled, isSucKhoeLuuMayChuEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { maLoiAnToan } from "@/lib/disc/crm";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { docPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { coSoTrongTaiKhoan, duocDungSoSucKhoe, xuLySoSucKhoe } from "@/lib/portal/so-suc-khoe";
import { VIEC_KHI_TAM_DUNG, yeuCauSoSchema, type MaLoiSo } from "@/lib/suc-khoe/so-may-chu";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lớn nhất là đưa sổ trên máy lên: 6 người × (3 số đo + 30 câu trả lời). */
const TRAN_BODY_BYTE = 16 * 1024;
const LIMIT_USER = { max: 120, windowMs: 10 * 60_000 };
const KHONG_LUU_DEM = { "Cache-Control": "private, no-store" } as const;
const MA_HTTP: Readonly<Record<MaLoiSo, number>> = {
  CHUA_DANG_NHAP: 401,
  DU_LIEU_SAI: 400,
  QUA_NHIEU_LAN: 429,
  CHUA_DONG_Y: 403,
  KHONG_THAY: 404,
  DAY_NGUOI: 409,
  DAY_LAN: 409,
  CON_MOT_LAN: 409,
  THANG_SINH_SAI: 409,
  CHUA_LUU_DUOC: 503,
};
const loi = (ma: MaLoiSo, status: number = MA_HTTP[ma]) => NextResponse.json({ ok: false, loi: ma }, { status, headers: KHONG_LUU_DEM });

const khongCo = () => new NextResponse(null, { status: 404 });

export async function POST(req: Request) {
  const choGhi = isSucKhoeLuuMayChuEnabled();
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "portal-suc-khoe");
  if (ngoai) return choGhi ? loi("DU_LIEU_SAI", ngoai.status) : khongCo();

  try {
    const phien = await docPhienMienPhi(true); // cờ xét ở đây: tắt vẫn phải cho chính chủ xoá / rút
    if (!phien.ok) return choGhi ? loi("CHUA_DANG_NHAP") : khongCo();
    if (!(await rateLimit({ key: `portal-suc-khoe:${phien.userId}`, ...LIMIT_USER })).success) return loi("QUA_NHIEU_LAN");
    if (!(await duocDungSoSucKhoe(phien.userId))) return choGhi ? loi("CHUA_DANG_NHAP") : khongCo();
    if (!choGhi && !(await coSoTrongTaiKhoan(phien.userId, false))) return khongCo();

    const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
    if (!doc.ok) return loi("DU_LIEU_SAI", 413);
    let tho: unknown;
    try {
      tho = JSON.parse(doc.text);
    } catch {
      return loi("DU_LIEU_SAI");
    }
    const yc = yeuCauSoSchema.safeParse(tho);
    if (!yc.success) return loi("DU_LIEU_SAI");
    if (!choGhi && !VIEC_KHI_TAM_DUNG.includes(yc.data.viec)) return khongCo();
    if (yc.data.viec === "them-bao-cao" && !isSucKhoeBaoCaoMoiEnabled()) return khongCo();

    const kq = await xuLySoSucKhoe(phien.userId, yc.data);
    return kq.ok ? NextResponse.json(kq, { status: 200, headers: KHONG_LUU_DEM }) : loi(kq.loi);
  } catch (e) {
    console.error("[portal-suc-khoe] ghi:", maLoiAnToan(e));
    return loi("CHUA_LUU_DUOC");
  }
}
