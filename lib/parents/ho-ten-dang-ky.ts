/**
 * Tài khoản PH Đợt 1 (23/12) — ô «Họ tên phụ huynh» của màn tự đăng ký. THUẦN (chạy được ở client và server), không import gì.
 * Owner 23/12: họ tên ghi vào `User.name`; KHÔNG có ô email ở Đợt 1.
 *
 * Luật chống dò tài khoản: kiểm họ tên CHỈ theo hình thức (không tra DB) và kiểm TRƯỚC khi tiêu mã ⇒ phản hồi không phụ thuộc định danh.
 */

/** Trần độ dài (ký tự, sau khi chuẩn hoá). */
export const HO_TEN_TOI_DA = 100;
const HO_TEN_TOI_THIEU = 2;

/** Bỏ khoảng trắng hai đầu, gộp khoảng trắng liên tiếp, chuẩn Unicode NFC (gõ tiếng Việt tổ hợp vs dựng sẵn). */
export function chuanHoaHoTen(raw: string): string {
  return raw.normalize("NFC").replace(/\s+/g, " ").trim();
}

/**
 * Hợp lệ khi: là chuỗi, 2–100 ký tự sau chuẩn hoá, có ít nhất một chữ cái, không có ký tự điều khiển, không có `<` `>`
 * (họ tên hiện ở admin/portal; React đã escape, đây là lớp chặn rác thứ hai).
 */
export function hoTenDangKyHopLe(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const s = chuanHoaHoTen(raw);
  if (s.length < HO_TEN_TOI_THIEU || s.length > HO_TEN_TOI_DA) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f<>]/.test(raw)) return false;
  return /\p{L}/u.test(s);
}
