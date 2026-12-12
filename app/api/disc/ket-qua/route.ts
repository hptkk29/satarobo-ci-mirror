/**
 * POST /api/disc/ket-qua — KẾT QUẢ NGAY cho bài DISC công khai (DISC MỚI, cờ `DISC_MOI_ENABLED`): không SĐT, không tài khoản.
 *
 * Bất biến:
 *  - cờ `DISC_ENABLED` hoặc `DISC_MOI_ENABLED` tắt ⇒ 404 rỗng TRƯỚC mọi việc khác (W15: cờ riêng DISC MỚI, không theo `GOC_GIA_DINH_V2_ENABLED`);
 *  - KHÔNG nhận dữ liệu định danh (lược đồ `strict`: có thêm khoá `hoTen`/`soDienThoai`/… là 400);
 *  - KHÔNG đọc/ghi DB, KHÔNG log (kể cả khi lỗi: không có lời gọi console nào trong tệp), `no-store`;
 *  - rate limit theo IP + trần body đọc theo luồng;
 *  - chấm bằng đúng đường chấm của `/api/disc/luu` (`lib/disc/ket-qua-cong-khai/cham.ts`);
 *  - HF4 (Owner 02/12): CHỈ trả TÓM TẮT `KetQuaTomTat` (allowlist `tom-tat.ts`) — không điểm, không diễn giải dài, không ghép đôi.
 */
import { NextResponse } from "next/server";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { layEngine } from "@/lib/disc/engine";
import { ensureDiscEngine } from "@/lib/disc/engine-dang-ky";
import { namHienTaiVN } from "@/lib/disc/ho-so";
import { chamCongKhai } from "@/lib/disc/ket-qua-cong-khai/cham";
import { rutTomTat } from "@/lib/disc/ket-qua-cong-khai/tom-tat";
import { ipDiscChoGioiHan } from "@/lib/disc/phone-key";
import { isDiscEnabled, isDiscMoiEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Hai bộ ≤ 24 câu mỗi bộ chiếm chưa tới 1,5 KB. */
const TRAN_BODY_BYTE = 8 * 1024;
const LIMIT_IP = { max: 20, windowMs: 10 * 60_000 };
const KHONG_LUU_DEM = { "Cache-Control": "no-store" } as const;
const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: KHONG_LUU_DEM });

export async function POST(req: Request) {
  if (!isDiscEnabled() || !isDiscMoiEnabled()) return new NextResponse(null, { status: 404 });
  const now = new Date();
  try {
    const gioiHan = await rateLimit({ key: `disc:ket-qua:ip:${ipDiscChoGioiHan(req.headers)}`, ...LIMIT_IP });
    if (!gioiHan.success) return json({ ok: false, loi: "QUA_NHIEU_YEU_CAU" }, 429);

    const khaiBao = Number(req.headers.get("content-length"));
    if (Number.isFinite(khaiBao) && khaiBao > TRAN_BODY_BYTE) return json({ ok: false, loi: "BODY_QUA_LON" }, 413);
    const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
    if (!doc.ok) return json({ ok: false, loi: "BODY_QUA_LON" }, 413);

    let body: unknown;
    try {
      body = JSON.parse(doc.text);
    } catch {
      return json({ ok: false, loi: "DU_LIEU_KHONG_HOP_LE" }, 400);
    }

    ensureDiscEngine();
    const engine = layEngine();
    if (!engine) return json({ ok: false, loi: "ENGINE_CHUA_SAN_SANG" }, 503);

    const r = chamCongKhai(body, engine, namHienTaiVN(now));
    // HF4 (Owner 02/12): người ẩn danh CHỈ nhận TÓM TẮT (allowlist). Hồ sơ đầy đủ chỉ qua liên kết email (`/api/disc/xem`) hoặc Cổng PH.
    if (!r.ok) return json(r, 400);
    return json({ ok: true, ketQua: rutTomTat(r.ketQua) }, 200);
  } catch {
    return json({ ok: false, loi: "CHAM_THAT_BAI" }, 503);
  }
}
