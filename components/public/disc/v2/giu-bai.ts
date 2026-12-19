/**
 * MỘT câu nói bài DISC đang làm được giữ ra sao — đúng với `components/disc/may-v2.ts` (sessionStorage của tab, hạn `HAN_BAN_NHAP_GIO` giờ
 * tính từ lần ghi gần nhất; mỗi lần bấm là một lần ghi). Trang giới thiệu và màn chọn tuổi cùng đọc để không nói hai kiểu. THUẦN.
 */
import { HAN_BAN_NHAP_GIO } from "@/components/disc/ban-nhap";

export const cauGiuBaiLam = (): string =>
  `Nghỉ giữa chừng được: câu nào đã trả lời thì giữ trong tab này, mở lại trong cùng tab trong ${HAN_BAN_NHAP_GIO} giờ kể từ lần bấm gần nhất là làm tiếp. Đóng tab là mất.`;
