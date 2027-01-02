// Chữ của hai trang nhóm /khoa-hoc/laptrinhrobot và /khoa-hoc/luyenthirobosim — MỘT nguồn cho thân V2 (`components/public/khoa-hoc/trang-nhom.tsx`), thân V3
// (binding `lib/public-site/bindings/khoa-hoc.ts`) và JSON-LD FAQPage của cả hai (PS-v3 B2). Không có số tiền: học phí đọc từ DB qua `khoa-hoc-loader`.

export const CAU_HOI_LAP_TRINH: [string, string][] = [
  ["Con chưa biết gì về robot có học được không?", "Được. Giáo viên đánh giá đầu vào trong buổi học thử 1-1 và xếp con vào cấp độ phù hợp."],
  ["Mỗi lớp có bao nhiêu học viên?", "Lớp nhỏ, tối đa 12 học viên để giáo viên theo sát từng bạn."],
  ["Ba mẹ theo dõi việc học của con thế nào?", "Giáo viên gửi nhận xét sau mỗi buổi; cuối mỗi 12 buổi con thuyết trình sản phẩm trước ba mẹ."],
  ["Học phí có trả góp được không?", "Có. Khoá chuyên sâu 48 buổi hỗ trợ trả góp theo tháng – tư vấn viên gửi phương án chi tiết."],
  ["Nếu học thử không hợp thì sao?", "Buổi học thử 1-1 hoàn toàn miễn phí. Sau buổi học đầu tiên, nếu ba mẹ không hài lòng, Sata Robo hoàn 100% học phí."],
];

export const CAU_HOI_ONLINE: [string, string][] = [
  ["Cần biết lập trình trước không?", "Không cần – xem video là làm theo được."],
  ["Lớp 5 chọn R1 hay R2?", "Chọn R1, theo bảng đề vòng loại."],
  ["Đổi bảng được không?", "Được, miễn phí trong 7 ngày đầu."],
  ["Có cần mua robot thật không?", "Không. Chỉ cần laptop cài RoboSim."],
  ["Học theo lịch cố định không?", "Không. Video xem bất cứ lúc nào, khuyến nghị 2–3 buổi/tuần."],
];

export const CAM_KET_LAP_TRINH = [
  "Lớp nhỏ, tối đa 12 học viên",
  "Hoàn 100% học phí nếu không hài lòng sau buổi đầu",
  "Nhận xét sau mỗi buổi học",
  "Demo sản phẩm cho ba mẹ mỗi 12 buổi",
  "Trả góp 0% cho khoá 48 buổi",
  "Học phí niêm yết rõ ràng, đã gồm VAT",
];

export const DAN_LAP_TRINH = "Một lộ trình 5 năm cho con từ 6 đến 13 tuổi: mỗi năm một cấp độ, từ lắp ráp cơ khí đến robot dùng trí tuệ nhân tạo – học tại 2 cơ sở ở Đà Nẵng.";
export const DAN_ONLINE = "Học online mọi lúc: 18 buổi video kèm thực hành trên RoboSim, đi từ nền tảng đến giải đề thật và phản xạ 180 phút – không cần mua robot.";
