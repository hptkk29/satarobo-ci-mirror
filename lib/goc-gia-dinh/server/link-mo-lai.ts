/**
 * LINK MỞ LẠI QUÀ (OD-07). Token CHỈ chứa danh sách bộ quà + hạn + HMAC-SHA256 — không SĐT, không tên, không leadId, không kết quả.
 * Ai có link thì mở được TÀI LIỆU CHUNG của bộ quà (cùng mức «cổng mềm» của thẻ `sr_qua`); link không mở được hồ sơ DISC cá nhân nào.
 * Miền ký riêng (`qua.mo.v1.`) ⇒ giá trị cookie không dùng được làm link và ngược lại. THUẦN: khoá và đồng hồ được TIÊM.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { HAN_LINK_MO_LAI_NGAY } from "../han-link-mo-lai";
import { NGUON_QUA, type NguonQua } from "../hop-dong";
import type { BoTrongThe } from "../the-qua";

export { HAN_LINK_MO_LAI_NGAY };
export const DUONG_DAN_MO_LAI = "/goc-gia-dinh/qua/mo";
export const DUONG_DAN_LINK_KHONG_DUNG = "/goc-gia-dinh/qua/link-khong-dung";
const TRAN_DO_DAI = 300;

type Noi = { v: 1; g: NguonQua[]; e: number };
const ky = (payload: string, khoa: string) => createHmac("sha256", khoa).update(`qua.mo.v1.${payload}`).digest();

/** `tranHet` (giây) = hạn tối đa của link — bắt buộc khi link dựng từ bộ vốn mở bằng link (không vượt hạn gốc). */
export function kyLinkMoLai(p: { boQua: readonly NguonQua[]; bayGio: Date; khoa: string; tranHet?: number }): string {
  const han = Math.floor(p.bayGio.getTime() / 1000) + HAN_LINK_MO_LAI_NGAY * 86_400;
  const noi: Noi = { v: 1, g: NGUON_QUA.filter((n) => p.boQua.includes(n)), e: Math.min(han, p.tranHet ?? han) };
  const payload = Buffer.from(JSON.stringify(noi)).toString("base64url");
  return `${payload}.${ky(payload, p.khoa).toString("base64url")}`;
}

/** Đường dẫn NỘI BỘ (tương đối) để người đã nhận quà sao chép. */
export function duongDanMoLai(p: { boQua: readonly NguonQua[]; bayGio: Date; khoa: string; tranHet?: number }): string {
  return `${DUONG_DAN_MO_LAI}?t=${kyLinkMoLai(p)}`;
}

/**
 * Link bày cho người đang giữ bộ `nguon`, kèm số ngày TRỌN còn dùng được (không nói quá). null = chưa nhận bộ đó, hoặc còn chưa tới
 * một ngày. Bộ mở bằng link ⇒ link mới không vượt hạn đang có; bộ từ phiếu thật ⇒ đủ 90 ngày như trước.
 */
export function linkMoLaiChoThe(nguon: NguonQua, trongThe: readonly BoTrongThe[], p: { bayGio: Date; khoa: string }): { duongDan: string; hanNgay: number } | null {
  const cua = trongThe.find((x) => x.nguon === nguon);
  if (!cua) return null;
  const luc = Math.floor(p.bayGio.getTime() / 1000);
  const tranHet = cua.tuLink ? cua.het : undefined;
  const hanNgay = Math.min(HAN_LINK_MO_LAI_NGAY, Math.floor(((tranHet ?? Number.POSITIVE_INFINITY) - luc) / 86_400));
  return hanNgay < 1 ? null : { duongDan: duongDanMoLai({ boQua: [nguon], ...p, tranHet }), hanNgay };
}

/**
 * Số ngày thẻ của bộ `nguon` trên máy đang xem còn lại, để câu «tối đa N ngày» nói đúng (QA L7-07). Máy mở bằng link: làm tròn XUỐNG,
 * cùng cách với dòng link. Máy tự để số: làm tròn LÊN (vừa nhận vẫn là 180, và «tối đa» không bao giờ thấp hơn thật).
 */
export function hanMayConLaiNgay(nguon: NguonQua, trongThe: readonly BoTrongThe[], bayGio: Date): number | undefined {
  const cua = trongThe.find((x) => x.nguon === nguon);
  if (!cua) return undefined;
  const ngay = (cua.het - Math.floor(bayGio.getTime() / 1000)) / 86_400;
  return Math.max(0, cua.tuLink ? Math.floor(ngay) : Math.ceil(ngay));
}

export type KetQuaLink = { ok: true; boQua: NguonQua[]; het: number } | { ok: false; lyDo: "HET_HAN" | "KHONG_HOP_LE" };

/** Chỉ nói «hết hạn» khi chữ ký ĐÚNG; mọi thứ khác là «không hợp lệ». */
export function docLinkMoLai(token: string | null | undefined, p: { bayGio: Date; khoa: string }): KetQuaLink {
  const sai: KetQuaLink = { ok: false, lyDo: "KHONG_HOP_LE" };
  if (!token || token.length > TRAN_DO_DAI) return sai;
  const [payload, chuKy, thua] = token.split(".");
  if (!payload || !chuKy || thua !== undefined) return sai;
  const mong = ky(payload, p.khoa);
  const co = Buffer.from(chuKy, "base64url");
  if (co.length !== mong.length || !timingSafeEqual(co, mong)) return sai;
  try {
    const noi = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Noi;
    if (noi?.v !== 1 || !Array.isArray(noi.g) || typeof noi.e !== "number") return sai;
    if (noi.e <= Math.floor(p.bayGio.getTime() / 1000)) return { ok: false, lyDo: "HET_HAN" };
    const boQua = NGUON_QUA.filter((n) => noi.g.includes(n));
    return boQua.length > 0 ? { ok: true, boQua, het: noi.e } : sai;
  } catch {
    return sai;
  }
}
