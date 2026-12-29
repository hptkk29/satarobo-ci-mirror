/**
 * ĐƯỜNG VÀO THẲNG MODULE TRONG CỔNG từ trang giới thiệu Tủ sách / Sức khỏe (Owner 29/12/2026, AUTH-01). THUẦN + sessionStorage.
 *
 * Đích sau đăng nhập phải là trang CÔNG KHAI (host công khai PROD đưa mọi `/portal/**` về trang chủ cổng) ⇒ về `/<quà>?vao=cong`, trang đó thấy phiên
 * phụ huynh thì chuyển tiếp sang module. Không sửa `lib/auth/**`, không đổi `proxy.ts`.
 *
 * Bộ quà chỉ được ghi vào tài khoản khi CHÍNH tab này vừa bấm nút có câu báo dùng dữ liệu bên dưới; mở link `?vao=cong` người khác gửi thì chỉ chuyển trang.
 */
export type QuaVaoCong = "tu-sach" | "suc-khoe";

export const dichVaoCong = (qua: QuaVaoCong): string => `/${qua}?vao=cong`;
/** Đường module khi host không có trong bảng (máy dev). */
export const duongTrongApp = (qua: QuaVaoCong): string => `/portal/${qua}`;

const KHOA = "sata.vao-cong.v1";
const HAN_MS = 30 * 60_000;

export function danhDauVuaBam(qua: QuaVaoCong, bayGio = Date.now()): void {
  try {
    window.sessionStorage.setItem(KHOA, `${qua}:${bayGio}`);
  } catch {
    /* máy chặn lưu: vẫn vào được Cổng, chỉ không tự ghi bộ quà */
  }
}

/** Đọc MỘT lần rồi xoá. */
export function layDauVuaBam(qua: QuaVaoCong, bayGio = Date.now()): boolean {
  try {
    const v = window.sessionStorage.getItem(KHOA);
    if (v === null) return false;
    window.sessionStorage.removeItem(KHOA);
    const [q, luc] = v.split(":");
    const cach = bayGio - Number(luc);
    return q === qua && cach >= 0 && cach <= HAN_MS;
  } catch {
    return false;
  }
}
