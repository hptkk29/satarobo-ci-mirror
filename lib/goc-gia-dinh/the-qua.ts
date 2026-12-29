/**
 * THẺ NHẬN QUÀ: sau khi phụ huynh gửi phiếu, máy chủ đặt cookie httpOnly mang thẻ này ⇒ trang mở quà kiểm ở MÁY CHỦ (cờ ở trình duyệt chỉ là
 * lời hứa suông). Thẻ KHÔNG chứa SĐT, tên, leadId hay bất cứ dữ liệu cá nhân nào: chỉ danh sách bộ quà đã nhận + hạn + HMAC-SHA256.
 * Cổng MỀM có chủ đích: quà số là tài liệu chung, không chứa dữ liệu của gia đình nào — mục tiêu không phải DRM.
 * Bộ mở bằng LINK mang hạn riêng (hạn của link) và không bao giờ được gia hạn bởi link khác hay phiếu của bộ khác (W13/F4).
 * THUẦN: khoá và đồng hồ được TIÊM.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { NGUON_QUA, type NguonQua } from "./hop-dong";

export const COOKIE_QUA = "sr_qua";
export const TUOI_THE_QUA_GIAY = 180 * 24 * 3600;

/** `h` = hạn riêng của bộ ngắn hơn `e`; `l` = bộ mở bằng link. Thẻ từ phiếu thật không có hai trường này (y như trước). */
type Noi = { v: 1; g: NguonQua[]; e: number; h?: Partial<Record<NguonQua, number>>; l?: NguonQua[] };

/** Một bộ trong thẻ: hết hạn lúc nào (giây), và có phải mở bằng link không. */
export type BoTrongThe = { nguon: NguonQua; het: number; tuLink: boolean };

const ky = (payload: string, khoa: string) => createHmac("sha256", khoa).update(`qua.v1.${payload}`).digest();

/**
 * `boQua` = bộ được cấp MỚI (đủ tuổi thẻ); `giu` = bộ mang theo ĐÚNG hạn đang có. Trùng bộ ⇒ lấy hạn dài hơn.
 */
export function kyTheQua(p: { boQua: readonly NguonQua[]; giu?: readonly BoTrongThe[]; bayGio: Date; khoa: string; tuoiGiay?: number }): string {
  const hanMoi = Math.floor(p.bayGio.getTime() / 1000) + (p.tuoiGiay ?? TUOI_THE_QUA_GIAY);
  const gom = new Map<NguonQua, BoTrongThe>(p.boQua.map((nguon) => [nguon, { nguon, het: hanMoi, tuLink: false }]));
  for (const x of p.giu ?? []) {
    const co = gom.get(x.nguon);
    if (!co || x.het > co.het) gom.set(x.nguon, x);
  }
  const ds = NGUON_QUA.flatMap((n) => gom.get(n) ?? []);
  const e = ds.length ? Math.max(...ds.map((x) => x.het)) : hanMoi;
  const rieng = ds.filter((x) => x.het < e);
  const tuLink = ds.filter((x) => x.tuLink);
  const noi: Noi = {
    v: 1,
    g: ds.map((x) => x.nguon),
    e,
    ...(rieng.length ? { h: Object.fromEntries(rieng.map((x) => [x.nguon, x.het])) } : {}),
    ...(tuLink.length ? { l: tuLink.map((x) => x.nguon) } : {}),
  };
  const payload = Buffer.from(JSON.stringify(noi)).toString("base64url");
  return `${payload}.${ky(payload, p.khoa).toString("base64url")}`;
}

/** Danh sách bộ quà thẻ cho phép; thẻ thiếu / sai chữ ký / hết hạn ⇒ mảng RỖNG (đóng cổng). */
export function docBoQuaTrongThe(the: string | null | undefined, p: { bayGio: Date; khoa: string }): NguonQua[] {
  return docTheQua(the, p).map((x) => x.nguon);
}

/** Như trên, kèm hạn từng bộ. Chỉ trả bộ CÒN hạn. */
export function docTheQua(the: string | null | undefined, p: { bayGio: Date; khoa: string }): BoTrongThe[] {
  if (!the || the.length > 400) return [];
  const [payload, chuKy, thua] = the.split(".");
  if (!payload || !chuKy || thua !== undefined) return [];
  const mong = ky(payload, p.khoa);
  const co = Buffer.from(chuKy, "base64url");
  if (co.length !== mong.length || !timingSafeEqual(co, mong)) return [];
  try {
    const noi = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Noi;
    if (noi?.v !== 1 || !Array.isArray(noi.g) || typeof noi.e !== "number") return [];
    const luc = Math.floor(p.bayGio.getTime() / 1000);
    return NGUON_QUA.filter((n) => noi.g.includes(n)).flatMap((nguon) => {
      const het = Math.min(noi.h?.[nguon] ?? noi.e, noi.e);
      return het > luc ? [{ nguon, het, tuLink: noi.l?.includes(nguon) === true }] : [];
    });
  } catch {
    return [];
  }
}
