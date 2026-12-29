/**
 * «Cùng một máy» của hai bộ đếm ẩn danh (`FamilyGiftUsage`, `FamilyFunnelEvent`) — MỘT nơi viết để hai bảng cùng khoá máy.
 * Cookie `sr_ggd_tb` là mã NGẪU NHIÊN (90 ngày, không gia hạn); DB chỉ giữ HMAC một chiều của nó. Không đọc cookie nào mang lead hay phiên đăng nhập.
 */
import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import type { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { COOKIE_GIOI_THIEU } from "@/lib/affiliate/theo-doi-cong-khai";
import { chuanHoaToken } from "@/lib/affiliate/token";
import { docCookieHeader } from "@/lib/disc/tien-trinh/phien";
import { docDongYPhanTich } from "../su-kien";

const COOKIE_MAY = "sr_ggd_tb";
const TUOI_COOKIE_MAY_GIAY = 90 * 24 * 3600;

/** Mã máy trong cookie; thiếu / sai dạng ⇒ null. */
export function docMaMay(cookie: string | null): string | null {
  const ma = docCookieHeader(cookie, COOKIE_MAY);
  return ma !== null && /^[0-9a-f]{32}$/.test(ma) ? ma : null;
}
const sinhMaMay = () => randomBytes(16).toString("hex");
export const khoaMay = (ma: string, khoa: string) => createHmac("sha256", khoa).update(`ggd-thiet-bi:${ma}`).digest("hex").slice(0, 32);
/** Khoá của mã TẠM do trình duyệt gửi: tiền tố khác `khoaMay` nên gửi mã của một máy thật cũng không trùng được khoá máy đó. */
const khoaLuot = (ma: string, khoa: string) => createHmac("sha256", khoa).update(`ggd-luot:${ma}`).digest("hex").slice(0, 32);

export function datCookieMay(res: NextResponse, ma: string): void {
  res.cookies.set(COOKIE_MAY, ma, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: TUOI_COOKIE_MAY_GIAY });
}

/** Mã tạm trong thân yêu cầu của cả hai bộ đếm. */
export const luotSchema = z.string().regex(/^[0-9a-f]{32}$/).optional();

/**
 * LUẬT COOKIE duy nhất của cả hai bộ đếm. null = KHÔNG được ghi gì:
 *  - TỪ CHỐI ⇒ null, dù có mã tạm hay cookie máy cũ;
 *  - CHƯA CHỌN ⇒ khoá của mã tạm `luot`; thiếu mã ⇒ null; không đọc cookie máy;
 *  - ĐỒNG Ý ⇒ khoá của cookie máy, bỏ qua `luot`; máy chưa có mã ⇒ `maMoi` để nơi gọi đặt cookie SAU khi ghi xong.
 */
export function nhanDienMay(cookie: string | null, luot: string | undefined, khoa: string): { deviceKey: string; persistent: boolean; maMoi: string | null } | null {
  const dongY = docDongYPhanTich(cookie);
  if (dongY === false) return null;
  if (dongY === null) return luot ? { deviceKey: khoaLuot(luot, khoa), persistent: false, maMoi: null } : null;
  const maCu = docMaMay(cookie);
  const ma = maCu ?? sinhMaMay();
  return { deviceKey: khoaMay(ma, khoa), persistent: true, maMoi: maCu ? null : ma };
}

/** Link aff đang gắn trên máy (cookie httpOnly do `/r/:token` đặt, dạng `token.mốc`). Lạ / hỏng ⇒ null. */
export async function docAssetId(cookie: string | null): Promise<string | null> {
  const token = chuanHoaToken(docCookieHeader(cookie, COOKIE_GIOI_THIEU)?.split(".")[0]);
  return token ? ((await db.affiliateTrackingAsset.findUnique({ where: { publicToken: token }, select: { id: true } }))?.id ?? null) : null;
}
