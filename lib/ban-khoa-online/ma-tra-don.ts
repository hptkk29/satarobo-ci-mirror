/**
 * Mã tra đơn công khai: `/thanh-toan/don/<mã>` — người mua (khách vãng lai, không phiên) xem QR + trạng thái đơn của mình.
 * Mã = `<orderId>.<HMAC-SHA256 cắt 32 ký tự base64url>`; ký trên chuỗi có tiền tố phiên bản để mã không dùng lại được cho mục đích khác.
 * Không mang SĐT/tên — orderId (cuid) không phải PII, và không có chữ ký đúng thì không đoán được mã của đơn khác.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

const TIEN_TO = "onl-don-v1.";
const DAI_CHU_KY = 32;
const ID_HOP_LE = /^[a-z0-9]{10,40}$/;

const chuKy = (orderId: string, khoa: string) => createHmac("sha256", khoa).update(`${TIEN_TO}${orderId}`).digest("base64url").slice(0, DAI_CHU_KY);

export function kyMaTraDon(orderId: string, khoa: string): string {
  if (!ID_HOP_LE.test(orderId)) throw new Error("orderId không hợp lệ để ký mã tra đơn");
  return `${orderId}.${chuKy(orderId, khoa)}`;
}

/** Trả orderId nếu mã đúng chữ ký; sai dạng / sai chữ ký ⇒ null (không phân biệt hai ca — không lộ đơn có tồn tại). */
export function docMaTraDon(ma: unknown, khoa: string): string | null {
  if (typeof ma !== "string" || ma.length > 100) return null;
  const [id, ky, thua] = ma.split(".");
  if (thua !== undefined || !id || !ky || !ID_HOP_LE.test(id) || ky.length !== DAI_CHU_KY) return null;
  const a = Buffer.from(ky);
  const b = Buffer.from(chuKy(id, khoa));
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}
