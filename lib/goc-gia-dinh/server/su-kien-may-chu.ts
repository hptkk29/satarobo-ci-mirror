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
import type { NguonQua } from "../hop-dong";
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

/** Phép ghi chung: một câu nguyên tử cho cả lô. Chỉ gọi cho khách ĐÃ đồng ý cookie phân tích ⇒ `persistent` luôn true (false chỉ còn ở dòng cũ trước 31/12/2026). Ném khi DB hỏng — nơi gọi bắt. */
export async function ghiVaoPheu(p: {
  ds: readonly { ten: TenSuKien; tinhNang: TinhNangSuKien }[];
  deviceKey: string;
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
    VALUES ${Prisma.join(dong.map((d) => Prisma.sql`(${randomUUID()}, ${p.deviceKey}, true, ${d.tinhNang}, ${d.ten}, ${ngay}::date, ${d.n}, ${assetId}, ${campaign})`))}
    ON CONFLICT ("deviceKey", "feature", "event", "day") DO UPDATE SET
      "count" = "FamilyFunnelEvent"."count" + EXCLUDED."count",
      "assetId" = COALESCE("FamilyFunnelEvent"."assetId", EXCLUDED."assetId"),
      "campaign" = COALESCE("FamilyFunnelEvent"."campaign", EXCLUDED."campaign")`;
  // Quay lại: máy từng được ghi ở một ngày TRƯỚC hôm nay (một trong hai bộ đếm). Mỗi máy tối đa một dòng một ngày.
  if (p.ds.some((s) => SU_KIEN_XEM.includes(s.ten))) {
    await db.$executeRaw`
      INSERT INTO "FamilyFunnelEvent" ("id", "deviceKey", "persistent", "feature", "event", "day", "count", "assetId", "campaign")
      SELECT ${randomUUID()}, ${p.deviceKey}, true, 'chung', 'return_visit', ${ngay}::date, 1, ${assetId}, ${campaign}
      WHERE EXISTS (SELECT 1 FROM "FamilyFunnelEvent" WHERE "deviceKey" = ${p.deviceKey} AND "day" < ${ngay}::date)
         OR EXISTS (SELECT 1 FROM "FamilyGiftUsage" WHERE "deviceKey" = ${p.deviceKey} AND "firstDay" < ${ngay}::date)
      ON CONFLICT ("deviceKey", "feature", "event", "day") DO NOTHING`;
  }
}

/** Đăng nhập xong thì quay về đâu cho biết món quà nào đã dẫn khách tới bước đăng nhập. */
const MOC_THEO_QUA: readonly TenSuKien[] = ["auth_success", "account_created"];

/** Đích sau đăng nhập → món quà đã dẫn tới lượt đó. Không phải trang của một món quà ⇒ null (không đoán). */
export function quaTuDich(dich: string | null | undefined): NguonQua | null {
  const m = /^\/(?:goc-gia-dinh\/qua\/)?(disc|suc-khoe|tu-sach)(?:[/?#]|$)/.exec(dich ?? "");
  return m ? (m[1] as NguonQua) : null;
}

/**
 * Đích của ĐÚNG lượt đăng nhập này, đọc từ yêu cầu đang chạy, không đặt thêm cookie nào:
 *  - gửi từ `/login`, `/kich-hoat` của chính host này ⇒ `callbackUrl` trên URL trang đó. Trang không mang đích ⇒ null, KHÔNG lùi về cookie: cookie có thể
 *    còn đích của một lượt Google bỏ dở;
 *  - còn lại (Google trả về) ⇒ cookie `callback-url` mà Auth.js ghi lúc bắt đầu lượt đó.
 */
export function dichCuaLuotDangNhap(h: Pick<Headers, "get">): string | null {
  try {
    const u = new URL(h.get("referer") ?? "");
    if (u.host === h.get("host") && /^\/(login|kich-hoat)\/?$/.test(u.pathname)) return u.searchParams.get("callbackUrl");
  } catch {
    /* không có hoặc hỏng ⇒ xem cookie */
  }
  const tho = /(?:^|;\s*)(?:__Secure-|__Host-)?authjs\.callback-url=([^;]*)/.exec(h.get("cookie") ?? "")?.[1];
  if (!tho) return null;
  try {
    const u = new URL(decodeURIComponent(tho), `https://${h.get("host")}`);
    return u.host === h.get("host") ? u.pathname + u.search : null;
  } catch {
    return null;
  }
}

/**
 * Cho server action / route khác nối. `gift_granted` cho bộ quà nhận bằng tài khoản (kể cả nút trong Cổng, nơi trình duyệt không báo). `cookie` = header `cookie` của CHÍNH yêu cầu đó. Khách chưa đồng ý cookie phân tích, hoặc máy chưa có mã ⇒ bỏ qua, KHÔNG sinh mã mới
 * (nơi gọi không đặt được cookie thì mã mới là một «máy» ma). Không bao giờ ném.
 */
export async function ghiSuKienMayChu(ten: SuKienMayChu | "gift_granted", tinhNang: TinhNangSuKien, cookie: string | null, qua: NguonQua | null = null): Promise<void> {
  try {
    const ma = docMaMay(cookie);
    if (!isGocGiaDinhV2Enabled() || !ma || docDongYPhanTich(cookie) !== true) return;
    await ghiVaoPheu({ ds: [{ ten, tinhNang }, ...(qua && qua !== tinhNang ? [{ ten, tinhNang: qua }] : [])], deviceKey: khoaMay(ma, getSigningSecret()), cookie, bayGio: new Date() });
  } catch (e) {
    console.error("[goc-gia-dinh] su-kien may chu:", maLoiAnToan(e));
  }
}

/**
 * Như `ghiSuKienMayChu` nhưng tự đọc cookie của yêu cầu đang chạy và ghi SAU phản hồi — một dòng ở nơi gọi. Không bao giờ ném; ngoài phạm vi yêu cầu
 * (script, test gọi thẳng) hoặc máy chưa có mã ⇒ không làm gì. Đăng nhập / tạo tài khoản ghi thêm một dòng cho món quà đã dẫn tới lượt đó. ⚠️ Cookie máy chỉ sống trên host công khai: gọi từ tên miền riêng của Cổng / quản trị thì bỏ qua.
 */
export async function henGhiSuKien(ten: SuKienMayChu | "gift_granted", tinhNang: TinhNangSuKien): Promise<void> {
  try {
    const h = await headers();
    const cookie = h.get("cookie");
    if (!docMaMay(cookie ?? null)) return;
    const qua = MOC_THEO_QUA.includes(ten) ? quaTuDich(dichCuaLuotDangNhap(h)) : null;
    after(() => ghiSuKienMayChu(ten, tinhNang, cookie ?? null, qua));
  } catch {
    /* đo lường không bao giờ được làm hỏng luồng của phụ huynh */
  }
}
