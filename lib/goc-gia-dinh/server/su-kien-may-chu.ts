/**
 * Ghi phễu «Góc gia đình» ở MÁY CHỦ. Hai đường vào cùng một phép ghi: route công khai (`/api/goc-gia-dinh/su-kien`) và `ghiSuKienMayChu` cho mốc
 * chỉ máy chủ biết chắc (tạo tài khoản, đăng nhập…).
 * 🔴 KHÔNG nhận tham số nào ngoài tên sự kiện + tính năng + header cookie: không userId, leadId, SĐT, IP, User-Agent. Đừng thêm.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { after } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { maLoiAnToan } from "@/lib/disc/crm";
import { docCookieHeader } from "@/lib/disc/tien-trinh/phien";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { ATTRIBUTION_COOKIE } from "@/lib/marketing/attribution";
import { getSigningSecret } from "@/lib/security/signing-key";
import { vnDateOnly } from "@/lib/time/vn";
import { docDongYPhanTich, type SuKienMayChu, type TenSuKien, type TinhNangSuKien } from "../su-kien";
import { docAssetId, docMaMay, khoaMay } from "./may-an-danh";

const SU_KIEN_XEM: readonly TenSuKien[] = ["gift_hub_view", "family_feature_view"];

function docJson(cookie: string | null, ten: string): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(docCookieHeader(cookie, ten) ?? "{}");
    return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Chiến dịch từ cookie nguồn khách `sr_attr`: `utm_campaign`, thiếu / sai dạng thì `utm_source`. Trông như số điện thoại ⇒ bỏ. */
export function docChienDich(cookie: string | null): string | null {
  const a = docJson(cookie, ATTRIBUTION_COOKIE);
  for (const v of [a.utmCampaign, a.utmSource]) {
    if (typeof v === "string" && /^[a-z0-9_-]{1,40}$/.test(v) && !/(^|\D)(0|84)\d{9}(\D|$)/.test(v)) return v;
  }
  return null;
}

/** Phép ghi chung: một câu nguyên tử cho cả lô. `persistent` = khoá lấy từ cookie máy của khách đã đồng ý (false = mã tạm). Ném khi DB hỏng — nơi gọi bắt. */
export async function ghiVaoPheu(p: {
  ds: readonly { ten: TenSuKien; tinhNang: TinhNangSuKien }[];
  deviceKey: string;
  persistent: boolean;
  cookie: string | null;
  bayGio: Date;
}): Promise<void> {
  const gom = new Map<string, { ten: TenSuKien; tinhNang: TinhNangSuKien; n: number }>();
  for (const s of p.ds) {
    const k = `${s.tinhNang}|${s.ten}`;
    gom.set(k, { ...s, n: (gom.get(k)?.n ?? 0) + 1 });
  }
  // Xếp thứ tự khoá để hai lô của cùng một máy không khoá chéo nhau.
  const dong = [...gom].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, v]) => v);
  if (dong.length === 0) return;
  const assetId = await docAssetId(p.cookie);
  const campaign = docChienDich(p.cookie);
  const ngay = vnDateOnly(p.bayGio).toISOString().slice(0, 10);
  await db.$executeRaw`
    INSERT INTO "FamilyFunnelEvent" ("id", "deviceKey", "persistent", "feature", "event", "day", "count", "assetId", "campaign")
    VALUES ${Prisma.join(dong.map((d) => Prisma.sql`(${randomUUID()}, ${p.deviceKey}, ${p.persistent}, ${d.tinhNang}, ${d.ten}, ${ngay}::date, ${d.n}, ${assetId}, ${campaign})`))}
    ON CONFLICT ("deviceKey", "feature", "event", "day") DO UPDATE SET
      "count" = "FamilyFunnelEvent"."count" + EXCLUDED."count",
      "assetId" = COALESCE("FamilyFunnelEvent"."assetId", EXCLUDED."assetId"),
      "campaign" = COALESCE("FamilyFunnelEvent"."campaign", EXCLUDED."campaign")`;
  // Quay lại CHỈ tính cho khách đã đồng ý: máy từng được ghi ở một ngày TRƯỚC hôm nay (một trong hai bộ đếm). Mỗi máy tối đa một dòng một ngày.
  if (p.persistent && p.ds.some((s) => SU_KIEN_XEM.includes(s.ten))) {
    await db.$executeRaw`
      INSERT INTO "FamilyFunnelEvent" ("id", "deviceKey", "persistent", "feature", "event", "day", "count", "assetId", "campaign")
      SELECT ${randomUUID()}, ${p.deviceKey}, true, 'chung', 'return_visit', ${ngay}::date, 1, ${assetId}, ${campaign}
      WHERE EXISTS (SELECT 1 FROM "FamilyFunnelEvent" WHERE "deviceKey" = ${p.deviceKey} AND "day" < ${ngay}::date)
         OR EXISTS (SELECT 1 FROM "FamilyGiftUsage" WHERE "deviceKey" = ${p.deviceKey} AND "firstDay" < ${ngay}::date)
      ON CONFLICT ("deviceKey", "feature", "event", "day") DO NOTHING`;
  }
}

/**
 * Cho server action / route khác nối. `gift_granted` cho bộ quà nhận bằng tài khoản (kể cả nút trong Cổng, nơi trình duyệt không báo). `cookie` = header `cookie` của CHÍNH yêu cầu đó. Khách chưa đồng ý cookie phân tích, hoặc máy chưa có mã ⇒ bỏ qua, KHÔNG sinh mã mới
 * (nơi gọi không đặt được cookie thì mã mới là một «máy» ma). Không bao giờ ném.
 */
export async function ghiSuKienMayChu(ten: SuKienMayChu | "gift_granted", tinhNang: TinhNangSuKien, cookie: string | null): Promise<void> {
  try {
    const ma = docMaMay(cookie);
    if (!isGocGiaDinhV2Enabled() || !ma || docDongYPhanTich(cookie) !== true) return;
    await ghiVaoPheu({ ds: [{ ten, tinhNang }], deviceKey: khoaMay(ma, getSigningSecret()), persistent: true, cookie, bayGio: new Date() });
  } catch (e) {
    console.error("[goc-gia-dinh] su-kien may chu:", maLoiAnToan(e));
  }
}

/**
 * Như `ghiSuKienMayChu` nhưng tự đọc cookie của yêu cầu đang chạy và ghi SAU phản hồi — một dòng ở nơi gọi. Không bao giờ ném; ngoài phạm vi yêu cầu
 * (script, test gọi thẳng) hoặc máy chưa có mã ⇒ không làm gì. ⚠️ Cookie máy chỉ sống trên host công khai: gọi từ tên miền riêng của Cổng / quản trị thì bỏ qua.
 */
export async function henGhiSuKien(ten: SuKienMayChu | "gift_granted", tinhNang: TinhNangSuKien): Promise<void> {
  try {
    const cookie = (await headers()).get("cookie");
    if (!docMaMay(cookie ?? null)) return;
    after(() => ghiSuKienMayChu(ten, tinhNang, cookie ?? null));
  } catch {
    /* đo lường không bao giờ được làm hỏng luồng của phụ huynh */
  }
}
