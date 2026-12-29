/**
 * POST /api/goc-gia-dinh/su-kien `{ luot?, ds: [{ ten, tinhNang }] }` → 204 (luôn không thân) — đếm ẨN DANH phễu «Góc gia đình» (Owner 27/12/2026).
 *
 * Bất biến (cùng khuôn `../qua-su-dung`):
 *  - KHÔNG đọc cookie nào mang lead hay phiên đăng nhập; không ghi lead / SĐT / tài khoản / IP / User-Agent / giờ;
 *  - tên sự kiện phải nằm trong `SU_KIEN_TRINH_DUYET`; mốc chỉ máy chủ biết chắc (tạo tài khoản…) gửi từ trình duyệt ⇒ 400;
 *  - `z.object` gỡ khoá lạ: body có thêm gì cũng không vào DB;
 *  - cookie phân tích: TỪ CHỐI ⇒ 204, không ghi, không đặt cookie. CHƯA CHỌN ⇒ chỉ dùng mã tạm `luot` trong body, không đặt cookie, không đọc `sr_ggd_tb`
 *    dù máy đang có. ĐỒNG Ý ⇒ cookie máy 90 ngày, bỏ qua `luot`.
 * ⚠️ Khác `qua-su-dung`: KHÔNG có thẻ quà ký để đòi (người xem trang tổng chưa có gì). Lời gọi tự chế từ ngoài trình duyệt vẫn thổi được số; chỉ còn cổng
 * cùng nguồn + trần theo IP cản. Số này để tìm chặng rơi, không dùng để trả tiền cho ai.
 */
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { ipChoRateLimit } from "@/lib/security/client-ip";
import { getSigningSecret } from "@/lib/security/signing-key";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { maLoiAnToan } from "@/lib/disc/crm";
import { SU_KIEN_TRINH_DUYET, TINH_NANG_SU_KIEN, TOI_DA_SU_KIEN_MOT_LO, type TinhNangSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { datCookieMay, luotSchema, nhanDienMay } from "@/lib/goc-gia-dinh/server/may-an-danh";
import { ghiVaoPheu } from "@/lib/goc-gia-dinh/server/su-kien-may-chu";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 1024;
/** Rộng tay vì nhà mạng di động gộp nhiều gia đình sau một IP; một lượt làm bài gửi cỡ chục lời gọi. */
const LIMIT_IP = { max: 600, windowMs: 10 * 60_000 };
/** `chung` (trang tổng) chỉ cần cờ V2. */
const CO_TINH_NANG: Record<TinhNangSuKien, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled, chung: () => true };

const schema = z.object({
  luot: luotSchema,
  ds: z.array(z.object({ ten: z.enum(SU_KIEN_TRINH_DUYET), tinhNang: z.enum(TINH_NANG_SU_KIEN) })).min(1).max(TOI_DA_SU_KIEN_MOT_LO),
});
const tra = (status: number) => new NextResponse(null, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: Request) {
  if (!isGocGiaDinhV2Enabled()) return tra(404);
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "goc-gia-dinh:su-kien");
  if (ngoai) return tra(ngoai.status);
  const bamIp = createHash("sha256").update(ipChoRateLimit(req.headers)).digest("hex").slice(0, 24);
  if (!(await rateLimit({ key: `ggd:su-kien:ip:${bamIp}`, ...LIMIT_IP })).success) return tra(429);

  const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
  if (!doc.ok) return tra(413);
  let raw: unknown;
  try {
    raw = JSON.parse(doc.text);
  } catch {
    return tra(400);
  }
  const kq = schema.safeParse(raw);
  if (!kq.success) return tra(400);
  const ds = kq.data.ds.filter((s) => CO_TINH_NANG[s.tinhNang]());
  if (ds.length === 0) return tra(404);

  const cookie = req.headers.get("cookie");
  try {
    const may = nhanDienMay(cookie, kq.data.luot, getSigningSecret());
    if (!may) return tra(204);
    await ghiVaoPheu({ ds, deviceKey: may.deviceKey, persistent: may.persistent, cookie, bayGio: new Date() });
    const res = tra(204);
    if (may.maMoi) datCookieMay(res, may.maMoi);
    return res;
  } catch (e) {
    console.error("[goc-gia-dinh] su-kien:", maLoiAnToan(e));
    return tra(503);
  }
}
