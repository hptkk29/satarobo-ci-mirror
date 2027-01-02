/**
 * POST /api/disc/hieu-nhau — trang DISC công khai V3 (Owner duyệt thiết kế 30/12/2026). Hai việc, đều KHÔNG tài khoản:
 *   `de`  → phát đề 16 câu (ngân hàng khi `DISC_NGAN_HANG_ENABLED`, không thì đề gốc)
 *   `xem` → chấm một hoặc hai người và trả toàn bộ kết quả
 *
 * Cờ tắt ⇒ 404 rỗng trước mọi việc. Không DB, không log, không nhận dữ liệu định danh (lược đồ strict), `no-store`, trần theo IP.
 */
import { NextResponse } from "next/server";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { layEngine } from "@/lib/disc/engine";
import { ensureDiscEngine } from "@/lib/disc/engine-dang-ky";
import { chamNha, layDeNha, yeuCauNhaSchema } from "@/lib/disc/hieu-nhau/cham-nha";
import { namHienTaiVN } from "@/lib/disc/ho-so";
import { ipDiscChoGioiHan } from "@/lib/disc/phone-key";
import { nganHangDangBat } from "@/lib/disc/so-gia-dinh/bai-lam";
import { isDiscEnabled, isDiscGiaDinhV3Enabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 8 * 1024;
const LIMIT_IP = { max: 60, windowMs: 10 * 60_000 };
const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  if (!isDiscEnabled() || !isDiscGiaDinhV3Enabled()) return new NextResponse(null, { status: 404 });
  const now = new Date();
  try {
    if (!(await rateLimit({ key: `disc:hieu-nhau:ip:${ipDiscChoGioiHan(req.headers)}`, ...LIMIT_IP })).success) return json({ ok: false, loi: "QUA_NHIEU_YEU_CAU" }, 429);
    const khaiBao = Number(req.headers.get("content-length"));
    if (Number.isFinite(khaiBao) && khaiBao > TRAN_BODY_BYTE) return json({ ok: false, loi: "BODY_QUA_LON" }, 413);
    const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
    if (!doc.ok) return json({ ok: false, loi: "BODY_QUA_LON" }, 413);
    let tho: unknown;
    try {
      tho = JSON.parse(doc.text);
    } catch {
      return json({ ok: false, loi: "DU_LIEU_KHONG_HOP_LE" }, 400);
    }
    const p = yeuCauNhaSchema.safeParse(tho);
    if (!p.success) return json({ ok: false, loi: "DU_LIEU_KHONG_HOP_LE" }, 400);

    ensureDiscEngine();
    const engine = layEngine();
    if (!engine) return json({ ok: false, loi: "ENGINE_CHUA_SAN_SANG" }, 503);

    if (p.data.viec === "de") {
      const de = layDeNha(p.data, engine, namHienTaiVN(now), nganHangDangBat());
      return de ? json({ ok: true, de }, 200) : json({ ok: false, loi: "DU_LIEU_KHONG_HOP_LE" }, 400);
    }
    const ketQua = chamNha(p.data, engine, namHienTaiVN(now));
    return ketQua ? json({ ok: true, ketQua }, 200) : json({ ok: false, loi: "BAI_CHUA_HOP_LE" }, 400);
  } catch {
    return json({ ok: false, loi: "CHAM_THAT_BAI" }, 503);
  }
}
