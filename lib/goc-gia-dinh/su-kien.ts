/**
 * Đo lường «Góc gia đình» — một cửa DUY NHẤT gửi sự kiện, dùng hạ tầng GA4 đang có (`gtag` chỉ tồn tại sau khi người dùng đồng ý cookie).
 *
 * 🔴 Tham số bị đóng khung bằng KIỂU: không có chỗ cho câu trả lời, kết quả DISC, nhóm tính cách, BMI, số đo, SĐT, tên, tuổi/lớp của bé.
 * Thêm tham số mới là một quyết định về quyền riêng tư — đừng nới thành `Record<string, unknown>`.
 */
import type { NguonQua } from "./hop-dong";

export const TEN_SU_KIEN = [
  "family_feature_view",
  "experience_start",
  "experience_step",
  "experience_resume",
  "experience_complete",
  "result_view",
  "gift_offer_view",
  "lead_form_open",
  "lead_submit_success",
  "lead_submit_failure",
  "consultation_consent",
  "gift_granted",
  "gift_view",
  "gift_download",
  "game_start",
  "game_complete",
  "external_book_open",
  "course_interest",
] as const;
export type TenSuKien = (typeof TEN_SU_KIEN)[number];

export type ThamSoSuKien = {
  tinhNang: NguonQua;
  /** Số thứ tự bước/màn (không phải nội dung trả lời). */
  buoc?: number;
  /** Mã món quà trong catalog. */
  monQua?: string;
  /** Mã công cụ/trò chơi, vd `giac-ngu`, `robot-nang-luong`. */
  congCu?: string;
};

type CuaSo = Window & { gtag?: (...a: unknown[]) => void };

const MA_AN_TOAN = /^[a-z0-9-]{1,40}$/;

export function ghiSuKien(ten: TenSuKien, p: ThamSoSuKien): void {
  if (typeof window === "undefined") return;
  const gtag = (window as CuaSo).gtag;
  if (typeof gtag !== "function") return;
  // Dựng lại từng khoá: đối tượng truyền vào có mang thêm trường lạ (ép kiểu) cũng không rơi xuống GA.
  const goi: Record<string, string | number> = { feature: p.tinhNang };
  if (typeof p.buoc === "number" && Number.isInteger(p.buoc) && p.buoc >= 0 && p.buoc <= 500) goi.step = p.buoc;
  if (p.monQua && MA_AN_TOAN.test(p.monQua)) goi.gift_id = p.monQua;
  if (p.congCu && MA_AN_TOAN.test(p.congCu)) goi.tool_id = p.congCu;
  try {
    gtag("event", ten, goi);
  } catch {
    /* đo lường không bao giờ được làm hỏng luồng của phụ huynh */
  }
}
