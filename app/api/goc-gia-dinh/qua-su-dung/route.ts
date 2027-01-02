/**
 * POST /api/goc-gia-dinh/qua-su-dung `{ nguon, mon, muc, luot? }` → 204 (luôn không thân) — đếm ẨN DANH mức dùng món quà (Owner 24/12/2026: chỉ cần thông số lưu lượng).
 *
 * Bất biến:
 *  - KHÔNG đọc cookie nào mang lead (`sr_disc_tt`, `sr_ggd_ql`, `sr_disc_hs`), không ghi lead / SĐT / IP / User-Agent / giờ. Nhận ra «cùng một máy» chỉ bằng
 *    mã NGẪU NHIÊN (`sr_ggd_tb` 90 ngày không gia hạn, hoặc mã tạm của trang); DB chỉ giữ HMAC của mã đó;
 *  - cookie phân tích: cùng MỘT luật với `../su-kien` (`nhanDienMay`): TỪ CHỐI ⇒ 204, không ghi, không đặt cookie; CHƯA CHỌN ⇒ chỉ mã tạm `luot`; ĐỒNG Ý ⇒ cookie máy;
 *  - chỉ đếm khi máy có thẻ quà ĐÃ KÝ của đúng bộ và món còn đang mở — không thổi được số bằng lời gọi trống;
 *  - `z.object` gỡ khoá lạ: body có thêm gì cũng không vào DB.
 */
import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { ipChoRateLimit } from "@/lib/security/client-ip";
import { getSigningSecret } from "@/lib/security/signing-key";
import { vnDateOnly } from "@/lib/time/vn";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { maLoiAnToan } from "@/lib/disc/crm";
import { docCookieHeader } from "@/lib/disc/tien-trinh/phien";
import { NGUON_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { timMonChoNguoiDaNhan } from "@/lib/goc-gia-dinh/cau-hinh";
import { COOKIE_QUA, docBoQuaTrongThe } from "@/lib/goc-gia-dinh/the-qua";
import { MUC_DUNG_QUA } from "@/lib/goc-gia-dinh/muc-dung-qua";
import { datCookieMay, docAssetId, luotSchema, nhanDienMay } from "@/lib/goc-gia-dinh/server/may-an-danh";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 512;
/** Rộng tay vì nhà mạng di động gộp nhiều gia đình sau một IP; mỗi lần mở món gửi tối đa 3 lời gọi. */
const LIMIT_IP = { max: 300, windowMs: 10 * 60_000 };
const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };

const schema = z.object({ nguon: z.enum(NGUON_QUA), mon: z.string().min(1).max(64), muc: z.enum(["mo", "dung", "xong"]), luot: luotSchema });
const tra = (status: number) => new NextResponse(null, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: Request) {
  if (!isGocGiaDinhV2Enabled()) return tra(404);
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "goc-gia-dinh:qua-su-dung");
  if (ngoai) return tra(ngoai.status);
  const bamIp = createHash("sha256").update(ipChoRateLimit(req.headers)).digest("hex").slice(0, 24);
  if (!(await rateLimit({ key: `ggd:dung-qua:ip:${bamIp}`, ...LIMIT_IP })).success) return tra(429);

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
  const { nguon, mon, muc, luot } = kq.data;
  if (!CO_TINH_NANG[nguon]()) return tra(404);

  try {
    const khoa = getSigningSecret();
    const cookie = req.headers.get("cookie");
    const may = nhanDienMay(cookie, luot, khoa);
    if (!may) return tra(204);
    const bayGio = new Date();
    if (!docBoQuaTrongThe(docCookieHeader(cookie, COOKIE_QUA), { bayGio, khoa }).includes(nguon)) return tra(403);
    if (!(await timMonChoNguoiDaNhan(nguon, mon))) return tra(404);

    const assetId = await docAssetId(cookie);
    const ngay = vnDateOnly(bayGio).toISOString().slice(0, 10);
    const mo = muc === "mo" ? 1 : 0;
    // Một câu nguyên tử: mức chỉ TĂNG, link aff giữ link đầu tiên. Bản tin «mở» bị rớt thì bản tin sau vẫn tạo dòng với 1 lượt mở.
    await db.$executeRaw`
      INSERT INTO "FamilyGiftUsage" ("id", "deviceKey", "giftSet", "giftId", "level", "opens", "assetId", "firstDay", "lastDay")
      VALUES (${randomUUID()}, ${may.deviceKey}, ${nguon}, ${mon}, ${MUC_DUNG_QUA[muc]}, 1, ${assetId}, ${ngay}::date, ${ngay}::date)
      ON CONFLICT ("deviceKey", "giftSet", "giftId") DO UPDATE SET
        "level" = GREATEST("FamilyGiftUsage"."level", EXCLUDED."level"),
        "opens" = "FamilyGiftUsage"."opens" + ${mo},
        "assetId" = COALESCE("FamilyGiftUsage"."assetId", EXCLUDED."assetId"),
        "lastDay" = GREATEST("FamilyGiftUsage"."lastDay", EXCLUDED."lastDay")`;

    const res = tra(204);
    if (may.maMoi) datCookieMay(res, may.maMoi);
    return res;
  } catch (e) {
    console.error("[goc-gia-dinh] qua-su-dung:", maLoiAnToan(e));
    return tra(503);
  }
}
