/**
 * COOKIE KÝ của tiến trình DISC — THUẦN (khoá và đồng hồ được TIÊM), dùng chung cho `sr_disc_tt` (lead) và `sr_disc_hs` (hồ sơ).
 *
 * Mỗi cookie mang MỘT mã nội bộ không đoán được (cuid của lead / của bài) + hạn + HMAC-SHA256, với MIỀN KÝ RIÊNG theo loại:
 * cookie này không bao giờ hợp lệ ở chỗ của cookie kia, và không hợp lệ ở `sr_qua` (miền `qua.v1.`). KHÔNG chứa SĐT, email, tên, vai trò.
 * Thiếu / sai chữ ký / sai loại / hết hạn ⇒ null (đóng cổng), không ném.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  COOKIE_HO_SO,
  COOKIE_QUYEN_LOI,
  COOKIE_TIEN_TRINH,
  TUOI_COOKIE_HO_SO_GIAY,
  TUOI_COOKIE_QUYEN_LOI_GIAY,
  TUOI_COOKIE_TIEN_TRINH_GIAY,
} from "./hop-dong";

/** `tt` = tiến trình DISC (lead đã qua «Đồng ý và bắt đầu») · `hs` = hồ sơ (bài) · `ql` = phiên nhận quyền lợi dùng chung (lead), DISC không nhận. */
export type LoaiPhien = "tt" | "hs" | "ql";

type Noi = { v: 1; k: LoaiPhien; i: string; e: number };

const MAU_MA = /^[A-Za-z0-9_-]{1,64}$/;

const ky = (loai: LoaiPhien, payload: string, khoa: string) => createHmac("sha256", khoa).update(`disc-${loai}.v1.${payload}`).digest();

export const TEN_COOKIE: Readonly<Record<LoaiPhien, string>> = Object.freeze({ tt: COOKIE_TIEN_TRINH, hs: COOKIE_HO_SO, ql: COOKIE_QUYEN_LOI });
export const TUOI_COOKIE_GIAY: Readonly<Record<LoaiPhien, number>> = Object.freeze({
  tt: TUOI_COOKIE_TIEN_TRINH_GIAY,
  hs: TUOI_COOKIE_HO_SO_GIAY,
  ql: TUOI_COOKIE_QUYEN_LOI_GIAY,
});

/** Ký cookie cho `ma` (leadId hoặc submissionId). */
export function kyPhien(loai: LoaiPhien, ma: string, p: { bayGio: Date; khoa: string; tuoiGiay?: number }): string {
  if (!MAU_MA.test(ma)) throw new Error("Mã phiên không hợp lệ");
  const noi: Noi = { v: 1, k: loai, i: ma, e: Math.floor(p.bayGio.getTime() / 1000) + (p.tuoiGiay ?? TUOI_COOKIE_GIAY[loai]) };
  const payload = Buffer.from(JSON.stringify(noi)).toString("base64url");
  return `${payload}.${ky(loai, payload, p.khoa).toString("base64url")}`;
}

/** Mã trong cookie nếu hợp lệ, ngược lại null. */
export function docPhien(loai: LoaiPhien, cookie: string | null | undefined, p: { bayGio: Date; khoa: string }): string | null {
  if (!cookie || cookie.length > 400) return null;
  const [payload, chuKy, thua] = cookie.split(".");
  if (!payload || !chuKy || thua !== undefined) return null;
  const mong = ky(loai, payload, p.khoa);
  const co = Buffer.from(chuKy, "base64url");
  if (co.length !== mong.length || !timingSafeEqual(co, mong)) return null;
  try {
    const noi = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Noi;
    if (noi?.v !== 1 || noi.k !== loai || typeof noi.i !== "string" || !MAU_MA.test(noi.i) || typeof noi.e !== "number") return null;
    return noi.e > Math.floor(p.bayGio.getTime() / 1000) ? noi.i : null;
  } catch {
    return null;
  }
}

/** Đọc một cookie theo tên từ header `Cookie`. */
export function docCookieHeader(header: string | null, ten: string): string | null {
  if (!header) return null;
  for (const phan of header.split(";")) {
    const i = phan.indexOf("=");
    if (i > 0 && phan.slice(0, i).trim() === ten) {
      try {
        return decodeURIComponent(phan.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Tuỳ chọn cookie chung (httpOnly, SameSite=Lax, Secure ở production). */
export function tuyChonCookie(loai: LoaiPhien, production: boolean) {
  return { httpOnly: true, secure: production, sameSite: "lax" as const, path: "/", maxAge: TUOI_COOKIE_GIAY[loai] };
}
