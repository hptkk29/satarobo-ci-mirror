/**
 * POST /api/disc/tien-trinh — BƯỚC 2 (vai trò) và BƯỚC 3 (lớp của con) của luồng DISC mới (hợp đồng `lib/disc/tien-trinh/hop-dong.ts`).
 *
 *  → 200 { ok:true, buoc } · 400/401/403/413/415/429 { ok:false, kieu, … } · 404 · 503.
 *
 * Bất biến:
 *  - định danh = cookie ký `sr_disc_tt` do SERVER đặt ở bước 1; body KHÔNG mang (và server không đọc) SĐT/leadId;
 *  - vai trò: CHỈ điền khi lead chưa có vai (không ghi đè lead có sẵn); phản hồi KHÔNG nói đã ghi hay giữ giá trị cũ;
 *  - lớp: KHÔNG vào CRM (chỉ ghi tiến độ) — dùng để chọn bộ đề; không năm sinh/tên (body gỡ khoá lạ);
 *  - cờ tắt ⇒ 404; không log body; lỗi chỉ log MÃ.
 */
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { isDiscEnabled, isGocGiaDinhV2Enabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { ipChoRateLimit } from "@/lib/security/client-ip";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { maLoiAnToan } from "@/lib/disc/crm";
import {
  buocTienTrinhSchema,
  NHAN_HIEN_THI_LOI,
  type KieuLoiTienTrinh,
  type PhanHoiTienTrinh,
  type TruongLoiTienTrinh,
} from "@/lib/disc/tien-trinh/hop-dong";
import { docLeadIdTuCookie, ghiDaChonLop, ghiVaiChoLead } from "@/lib/disc/tien-trinh/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 1024;
const LIMIT_IP = { max: 60, windowMs: 10 * 60_000 };
const LIMIT_LEAD = { max: 30, windowMs: 60 * 60_000 };

const json = (body: PhanHoiTienTrinh, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const loi = (kieu: KieuLoiTienTrinh, status: number, truong?: TruongLoiTienTrinh) =>
  json({ ok: false, kieu, ...(truong ? { truong } : {}), thongBao: NHAN_HIEN_THI_LOI[kieu] }, status);
const bam = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);

export async function POST(req: Request) {
  if (!isDiscEnabled() || !isGocGiaDinhV2Enabled()) return new NextResponse(null, { status: 404 });
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "disc:tien-trinh");
  if (ngoai) return loi("YEU_CAU_KHONG_HOP_LE", ngoai.status);

  const gIp = await rateLimit({ key: `disc:tt:ip:${bam(ipChoRateLimit(req.headers))}`, ...LIMIT_IP });
  if (!gIp.success) return loi("QUA_NHIEU_YEU_CAU", 429);

  const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
  if (!doc.ok) return loi("BODY_QUA_LON", 413);
  let raw: unknown;
  try {
    raw = JSON.parse(doc.text);
  } catch {
    return loi("DU_LIEU_KHONG_HOP_LE", 400);
  }
  const p = buocTienTrinhSchema.safeParse(raw);
  if (!p.success) {
    const truong = p.error.issues[0]?.path[0];
    return loi("DU_LIEU_KHONG_HOP_LE", 400, truong === "vai" || truong === "bacHoc" ? truong : "khac");
  }

  const leadId = await docLeadIdTuCookie(req);
  if (!leadId) return loi("PHIEN_KHONG_CO", 401);
  const gLead = await rateLimit({ key: `disc:tt:lead:${bam(leadId)}`, ...LIMIT_LEAD });
  if (!gLead.success) return loi("QUA_NHIEU_YEU_CAU", 429);

  try {
    if (p.data.buoc === "VAI") await ghiVaiChoLead(leadId, p.data.vai);
    else await ghiDaChonLop(leadId);
    return json({ ok: true, buoc: p.data.buoc }, 200);
  } catch (err) {
    const ma = maLoiAnToan(err);
    console.error("[disc/tien-trinh]", ma);
    return loi("CHUA_LUU_DUOC", 503);
  }
}
