/**
 * «Cùng một máy» của hai bộ đếm ẩn danh (`FamilyGiftUsage`, `FamilyFunnelEvent`) — MỘT nơi viết để hai bảng cùng khoá máy.
 * Cookie `sr_ggd_tb` là mã NGẪU NHIÊN (90 ngày, không gia hạn); DB chỉ giữ HMAC một chiều của nó. Không đọc cookie nào mang lead hay phiên đăng nhập.
 */
import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import type { NextResponse } from "next/server";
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
export function datCookieMay(res: NextResponse, ma: string): void {
  res.cookies.set(COOKIE_MAY, ma, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: TUOI_COOKIE_MAY_GIAY });
}

/**
 * LUẬT COOKIE duy nhất của cả hai bộ đếm: chỉ khách đã ĐỒNG Ý cookie phân tích mới được ghi. Chưa chọn hoặc từ chối ⇒ null = KHÔNG ghi gì, kể cả khi máy
 * còn cookie máy cũ. Máy chưa có mã ⇒ `maMoi` để nơi gọi đặt cookie SAU khi ghi xong.
 */
export function nhanDienMay(cookie: string | null, khoa: string): { deviceKey: string; maMoi: string | null } | null {
  if (docDongYPhanTich(cookie) !== true) return null;
  const maCu = docMaMay(cookie);
  const ma = maCu ?? sinhMaMay();
  return { deviceKey: khoaMay(ma, khoa), maMoi: maCu ? null : ma };
}

/** Link aff đang gắn trên máy (cookie httpOnly do `/r/:token` đặt, dạng `token.mốc`). Lạ / hỏng ⇒ null. */
export async function docAssetId(cookie: string | null): Promise<string | null> {
  const token = chuanHoaToken(docCookieHeader(cookie, COOKIE_GIOI_THIEU)?.split(".")[0]);
  return token ? ((await db.affiliateTrackingAsset.findUnique({ where: { publicToken: token }, select: { id: true } }))?.id ?? null) : null;
}
