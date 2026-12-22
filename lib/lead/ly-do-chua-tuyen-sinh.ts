/** Câu giải thích khi một thao tác tuyển sinh bị cổng «không gọi» chặn. THUẦN — màn hình (trình duyệt) và máy chủ dùng chung. */
export const LY_DO_CHUA_VAO_TUYEN_SINH =
  "Phụ huynh mới chỉ nhận quà, chưa đồng ý được tư vấn: không phân tư vấn viên, không tạo việc gọi, không đổi bước tuyển sinh (kể cả làm tay). Nếu chính phụ huynh yêu cầu tư vấn, hãy ghi nhận yêu cầu đó (kênh + lý do) trước.";

/** Bàn giao hàng loạt bỏ lại lead chưa đồng ý — phải nói ra số bị bỏ và vì sao. */
export const cauBoQua = (so: number) =>
  `${so} lead khớp bộ lọc KHÔNG được bàn giao: phụ huynh mới chỉ nhận quà, chưa đồng ý tư vấn. Các lead này vẫn đứng tên người cũ.`;

/** Khoá tài khoản tư vấn viên: lead chưa đồng ý không được chia lại. */
export const cauKhongChiaLai = (so: number) =>
  `${so} lead mới chỉ nhận quà (phụ huynh chưa đồng ý tư vấn) KHÔNG được chia lại, vẫn đứng tên tài khoản vừa khoá.`;
