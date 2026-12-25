/**
 * ẢNH XEM TRƯỚC trong lời mời quà: ảnh tĩnh NHỎ chụp từ chính component món quà (`pnpm exec node scripts/goc-gia-dinh/sinh-anh-xem-truoc.mjs`).
 * 🔴 KHÔNG đưa component quà vào lời mời: `KhoiNhanQua` chạy ở trình duyệt, làm vậy là gửi nội dung sau cổng nhận quà xuống JS công khai.
 * Ảnh cắt phần đầu trang, 300×400 — đủ thấy hình dạng, không đủ để dùng thay món quà.
 *
 * Món KHÔNG có ở đây (hồ sơ dựng từ kết quả của chính bé; trò chơi) chỉ hiện bằng chữ. Món quản trị TẮT không nằm trong `boQua.mon` nên tự mất.
 * Nội dung món đổi mà chưa sinh lại ảnh ⇒ `components/public/goc-gia-dinh/xem-truoc-qua.test.tsx` đỏ.
 */
import type { MonQua, NguonQua } from "./hop-dong";

export const KICH_XEM_TRUOC = { rong: 300, cao: 400 } as const;
export const SO_ANH_TOI_DA = 3;

export const MON_CO_ANH_XEM_TRUOC: Readonly<Record<NguonQua, readonly string[]>> = {
  disc: ["cam-nang", "the-suu-tam", "hinh-nen", "14-thu-thach"],
  "suc-khoe": ["bang-thoi-quen", "lich-30-ngay", "the-hoat-dong", "thuoc-do", "cam-nang-thoi-quen"],
  "tu-sach": ["30-thu-thach", "21-stem", "robot-giay", "khong-may-tinh"],
};

/** Chụp phần thứ mấy (từ 0) khi phần đầu quá trống để làm ảnh xem trước. Khoá = `<nguon>-<id>`. */
export const PHAN_CHUP_THU: Readonly<Record<string, number>> = { "disc-14-thu-thach": 1 };

export const duongDanAnhXemTruoc = (nguon: NguonQua, id: string) => `/ggd-xem-truoc/${nguon}-${id}.webp`;

/** Tối đa ba món đang bật có ảnh (theo thứ tự danh mục) + các món còn lại. */
export function chiaMonTheoAnh(nguon: NguonQua, mon: readonly MonQua[]): { coAnh: MonQua[]; conLai: MonQua[] } {
  const coAnh = mon.filter((m) => MON_CO_ANH_XEM_TRUOC[nguon].includes(m.id)).slice(0, SO_ANH_TOI_DA);
  return { coAnh, conLai: mon.filter((m) => !coAnh.includes(m)) };
}
