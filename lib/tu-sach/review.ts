/**
 * Review ngắn ở trang giới thiệu Tủ sách (Owner 29/12/2026, LIB-02). Mỗi chi tiết lấy từ CHÍNH trang sách ghi kèm số trang (đọc đủ ba cuốn ngày 29/12/2026).
 * Chỉ chọn cuốn có nội dung khớp tên sách: cuốn 17 (52 chủ đề) và 19 (bộ thẻ cảm xúc) đọc thật thấy chưa đủ như tên ⇒ không review.
 */
export type ReviewSach = {
  so: number;
  /** Một câu: sách này giúp được gì. */
  tom: string;
  /** Việc cụ thể ba mẹ làm được, kèm trang trong sách. */
  loiIch: readonly (readonly [chu: string, trang: string])[];
  mucLuc: readonly (readonly [ten: string, trang: number])[];
  trich: { chu: string; trang: number };
  /** Trang mẫu mở xem ngay. */
  trangMau: { so: number; noi: string };
};

export const REVIEW_SACH: readonly ReviewSach[] = [
  {
    so: 1,
    tom: "Mười phút trước giờ ngủ, hỏi con một câu thay cho «hôm nay học gì».",
    loiIch: [
      ["Câu hỏi chia sẵn cách hỏi cho lớp 1–2, 3–4 và 5–9", "tr. 5–8"],
      ["Mẹo đếm đến 10 trước khi gợi ý, để con tự nghĩ", "tr. 23"],
      ["Chỉ rõ lúc nào không nên hỏi và 5 sai lầm hay gặp", "tr. 24–25"],
    ],
    mucLuc: [
      ["Sáng tạo", 4],
      ["Tư duy logic", 9],
      ["Thông minh cảm xúc", 13],
      ["Kỹ năng xã hội", 16],
      ["Tình yêu khoa học", 19],
      ["Hướng dẫn cha mẹ", 23],
    ],
    trich: { chu: "Lắng nghe không chỉ là nghe - nó là hiểu, ghi nhớ, và phản hồi.", trang: 24 },
    trangMau: { so: 6, noi: "Câu 3 và cách hỏi theo từng lớp" },
  },
  {
    so: 4,
    tom: "Con đánh bạn, cãi lời, ba mẹ nói gì và làm gì để không phải quát hay phạt.",
    loiIch: [
      ["6 bước khi con đánh bạn, kèm lời nói mẫu", "tr. 5"],
      ["6 kỹ năng lắng nghe và cách cùng con tìm giải pháp", "tr. 8–9"],
      ["5 lỗi ba mẹ hay mắc và cách sửa", "tr. 13–15"],
    ],
    mucLuc: [
      ["Kỷ luật không hình phạt là gì", 3],
      ["Giáo dục thay vì hình phạt", 4],
      ["Hậu quả tự nhiên, cảnh báo trước", 6],
      ["Lắng nghe, hợp lực giải quyết", 7],
      ["Ranh giới rõ ràng, lần cơ hội", 9],
      ["Công nhận cảm xúc, làm gương, yêu thương", 11],
    ],
    trich: { chu: "Khi bạn công nhận cảm xúc, con cảm thấy được hiểu, và sẽ sẵn sàng học hành động phù hợp hơn.", trang: 11 },
    trangMau: { so: 5, noi: "6 bước xử lý khi con đánh bạn" },
  },
  {
    so: 11,
    tom: "Cuối tuần không biết cho con đi đâu, mở sách chọn một trò là đi được.",
    loiIch: [
      ["Nhiều trò chỉ cần đồ sẵn có, như kéo co bằng khăn", "tr. 5"],
      ["Gợi ý riêng cho từng mùa trong năm", "tr. 13–14"],
      ["Danh sách an toàn về nước, đường xá, thời tiết", "tr. 15"],
    ],
    mucLuc: [
      ["15 hoạt động công viên", 4],
      ["10 hoạt động biển, sông", 7],
      ["10 hoạt động vườn, đồng", 8],
      ["10 hoạt động đô thị", 10],
      ["5 hoạt động ngày mưa", 12],
      ["Lịch bốn mùa", 13],
    ],
    trich: { chu: "Hôm nay, hãy dẫn con đi ra ngoài. Có thể chỉ 30 phút ở công viên gần nhà.", trang: 18 },
    trangMau: { so: 8, noi: "Trò chơi ở bãi biển và trong vườn" },
  },
];
