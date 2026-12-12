/**
 * Chữ của từng công cụ. «Việc làm thử» và «Cả nhà cùng làm» là gợi ý THÓI QUEN: không có ngưỡng, liều lượng hay lời khuyên y khoa —
 * mọi con số khuyến nghị chỉ nằm trên thẻ của động cơ (kèm nguồn).
 */
import type { MaCongCu } from "@/lib/suc-khoe/cong-cu/adapter";

export type NoiDungCongCu = {
  ten: string;
  /** Câu ba mẹ hay tự hỏi — lời mời mở công cụ ở màn đầu. Chỉ là câu HỎI: không khẳng định, không ngưỡng, không lời khuyên y khoa. */
  cauHoi: string;
  moTa: string;
  sticker: string;
  viecLam: readonly [string, string, string];
  caNha: string;
  gioiHan: string;
  /** Công cụ cho cả người lớn mà chữ gợi ý ở trên nói về «con»: người từ 18 tuổi chọn xem thì đọc bản này (không nhắc con, bé, trẻ em). */
  nguoiLon?: { viecLam: readonly [string, string, string]; caNha: string };
};

/** Gợi ý theo đúng ĐỐI TƯỢNG đang xem: người từ 18 tuổi (`nguoiLon`) không đọc câu viết cho trẻ. */
export function goiYTheoDoiTuong(nd: NoiDungCongCu, nguoiLon: boolean): { viecLam: readonly [string, string, string]; caNha: string } {
  return nguoiLon && nd.nguoiLon ? nd.nguoiLon : nd;
}

export const NOI_DUNG: Readonly<Record<MaCongCu, NoiDungCongCu>> = {
  "giac-ngu": {
    ten: "Giấc ngủ",
    cauHoi: "Con ngủ vậy đã đủ chưa?",
    moTa: "Số giờ ngủ so với khuyến nghị theo tuổi.",
    sticker: "thu-gian",
    viecLam: [
      "Cùng nhau chọn một giờ đi ngủ và viết ra, dán ở chỗ cả nhà nhìn thấy.",
      "Sắp một chỗ để điện thoại, máy tính bảng qua đêm ở ngoài phòng ngủ.",
      "Đặt một việc quen thuộc trước khi ngủ, lặp lại mỗi tối: đánh răng, chuẩn bị đồ mai, đọc vài trang sách.",
    ],
    caNha: "Tối nay, mỗi người kể một chuyện vui trong ngày trước khi tắt đèn.",
    gioiHan: "Chỉ hỏi số giờ và vài thói quen theo trí nhớ. Không đo được chất lượng giấc ngủ và không phát hiện rối loạn giấc ngủ.",
  },
  "man-hinh": {
    ten: "Màn hình",
    cauHoi: "Con xem màn hình có nhiều quá không?",
    moTa: "Thời gian con xem giải trí và nếp dùng thiết bị.",
    sticker: "may-tinh",
    viecLam: [
      "Chọn một khung giờ cả nhà cùng cất thiết bị, ví dụ giờ ăn tối.",
      "Hỏi con đang xem gì, chơi gì, và ngồi xem cùng một lần.",
      "Chuẩn bị sẵn một hộp đồ chơi, sách, giấy màu để thay cho lúc muốn mở màn hình.",
    ],
    caNha: "Cả nhà cùng viết «luật dùng màn hình» của riêng mình, người lớn cũng ký tên.",
    gioiHan: "Chỉ ước tính giờ xem giải trí theo trí nhớ, không xét nội dung đang xem và không tính giờ học.",
  },
  "van-dong": {
    ten: "Vận động",
    cauHoi: "Tuần rồi vận động có đủ chưa?",
    moTa: "Một tuần gần đây có đủ chạy nhảy, đi lại chưa.",
    sticker: "sieu-nhan",
    viecLam: [
      "Chọn một đoạn đường ngắn trong tuần để đi bộ thay vì đi xe.",
      "Để bóng, dây nhảy ở chỗ dễ lấy.",
      "Đặt lịch một buổi vận động chung vào ngày nghỉ.",
    ],
    caNha: "Trò «làm theo tôi»: mỗi người nghĩ một động tác, cả nhà lần lượt làm theo.",
    gioiHan: "Dựa trên ước lượng về một tuần gần đây, không đo nhịp tim hay thể lực. Người có bệnh nền nên hỏi bác sĩ trước khi tăng vận động.",
  },
  "dinh-duong": {
    ten: "Dinh dưỡng",
    cauHoi: "Nếp ăn ở nhà đang thế nào?",
    moTa: "Vài câu về nếp ăn. Không cần nhớ cân nặng, chiều cao.",
    sticker: "khen",
    viecLam: [
      "Đặt sẵn đĩa trái cây đã rửa ở nơi cả nhà dễ lấy.",
      "Rót nước lọc ra bàn trước mỗi bữa ăn.",
      "Cho con chọn một loại rau khi đi chợ cùng.",
    ],
    caNha: "Cuối tuần, cả nhà cùng nấu một món có rau; con nhặt rau, người lớn dùng dao và bếp.",
    nguoiLon: {
      viecLam: ["Đặt sẵn đĩa trái cây đã rửa ở nơi cả nhà dễ lấy.", "Rót nước lọc ra bàn trước mỗi bữa ăn.", "Chọn thêm một loại rau khi đi chợ."],
      caNha: "Cuối tuần, cả nhà cùng nấu một món có rau; mỗi người nhận một phần việc vừa sức.",
    },
    gioiHan: "Chỉ hỏi vài thói quen, không tính khẩu phần hay năng lượng, không dùng để lập thực đơn cho người có bệnh hoặc dị ứng.",
  },
  bmi: {
    ten: "Cân nặng và BMI",
    cauHoi: "Cân nặng này nói lên điều gì?",
    moTa: "Cần cân nặng và chiều cao đo gần đây.",
    sticker: "tim-kiem",
    viecLam: [
      "Ghi lại số đo hôm nay cùng ngày đo để lần sau so được.",
      "Lần sau đo cùng một chiếc cân, cùng thời điểm trong ngày, mặc đồ nhẹ.",
      "Nói với con về việc ăn uống, vận động cho khoẻ, tránh bình phẩm cân nặng hay vóc dáng.",
    ],
    caNha: "Cùng đi bộ sau bữa tối và để mỗi người chọn đường đi một hôm.",
    nguoiLon: {
      viecLam: [
        "Ghi lại số đo hôm nay cùng ngày đo để lần sau so được.",
        "Lần sau đo cùng một chiếc cân, cùng thời điểm trong ngày, mặc đồ nhẹ.",
        "Chọn một thói quen ăn uống hoặc vận động vừa sức để giữ đều trong tuần; tránh bình phẩm cân nặng hay vóc dáng của mình và của người khác.",
      ],
      caNha: "Cùng đi bộ sau bữa tối và để mỗi người chọn đường đi một hôm.",
    },
    gioiHan: "BMI không phân biệt được cơ, mỡ, xương. Một lần đo không nói lên xu hướng; sai vài xen-ti-mét chiều cao làm kết quả đổi đáng kể.",
  },
  "chieu-cao": {
    ten: "Chiều cao theo tuổi",
    cauHoi: "Con cao thế nào so với tuổi?",
    moTa: "So chiều cao của con với bảng chuẩn WHO theo tuổi và giới.",
    sticker: "but-chi",
    viecLam: [
      "Đo chân trần, đứng thẳng, gót, mông, lưng chạm tường; trẻ dưới 2 tuổi đo nằm.",
      "Ghi chiều cao kèm ngày đo vào cùng một chỗ.",
      "Đo lại sau vài tháng bằng đúng cách cũ để nhìn xu hướng thay vì một con số.",
    ],
    caNha: "Đánh dấu chiều cao của cả nhà lên một tấm giấy lớn và ghi ngày.",
    gioiHan: "Thước đo ở nhà có sai số. Chiều cao phụ thuộc nhiều yếu tố (cả di truyền), một lần so không kết luận được con phát triển nhanh hay chậm.",
  },
};
