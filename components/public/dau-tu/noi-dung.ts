/**
 * Nội dung CÔNG KHAI của trang /dau-tu và của «bản giới thiệu 1 trang». Đối chiếu bộ kế hoạch V31 ngày 02/01/2027.
 * KHÔNG đưa vào đây: mức gọi vốn, tỷ lệ cổ phần, định giá, cổ tức, bội số, dự phóng doanh thu, niêm yết — chỉ trao đổi trực tiếp.
 */
export const PHIEN_BAN_NOI_DUNG = "V31";
export type NguoiDauTu = { anh: string; ten: string; vai: string; y: readonly string[] };

export const THI_TRUONG = [
  { so: "26.408", nhan: "trường phổ thông cả nước" },
  { so: "18,6 triệu", nhan: "học sinh" },
  { so: "1.183", nhan: "trường tại Đà Nẵng, 670.000 học sinh" },
] as const;

export const CHINH_SACH = [
  { moc: "12/2024", vanBan: "Nghị quyết 57", noiDung: "Ít nhất 3% ngân sách cho công nghệ và chuyển đổi số" },
  { moc: "08/2025", vanBan: "Nghị quyết 71", noiDung: "Chú trọng đầu tư phòng thực hành STEM trong trường" },
  { moc: "12/2025", vanBan: "Quyết định 3439", noiDung: "Thí điểm dạy trí tuệ nhân tạo từ lớp 1 đến lớp 12" },
  { moc: "09/2026", vanBan: "Thông tư 86", noiDung: "STEM vào trường phổ thông, kết nối với doanh nghiệp" },
] as const;

export const BO_MAY = [
  "2 cơ sở, 132 học viên đang học; mô hình đã kiểm chứng 7 tháng (tháng 6 đến 12/2026)",
  "Tỷ lệ giữ chân học viên 94,4%",
  "Hệ thống điều hành bằng AI 117 phân hệ, chạy 24/7",
  "Pháp nhân: Công ty cổ phần Công nghệ Giáo dục Sata Robo, mã số 0402301783",
  "Đã đăng ký sở hữu trí tuệ hệ thống ứng dụng; đang hoàn thiện thủ tục doanh nghiệp khoa học và công nghệ, dự kiến xong quý 2/2027",
] as const;

export const HOC_VIEN = [
  { thang: "T6", so: 62 }, { thang: "T7", so: 62 }, { thang: "T8", so: 79 }, { thang: "T9", so: 95 },
  { thang: "T10", so: 110 }, { thang: "T11", so: 126 }, { thang: "T12", so: 135 },
] as const;

export const TRU: readonly { ten: string; lam: string; diem: string; lienKet?: string }[] = [
  { ten: "Nhượng quyền", lam: "Nhượng quyền tinh gọn trung tâm Robotics và AI", diem: "Dòng tiền có ngay khi ký hợp tác", lienKet: "/nhuong-quyen" },
  { ten: "Phòng học số", lam: "Lắp trọn gói thiết bị, phần mềm, tập huấn giáo viên", diem: "Cánh cửa mở vào nhà trường" },
  { ten: "SataEdu", lam: "Phần mềm quản lý và dạy học thuê theo tháng", diem: "Biến nền tảng quản trị đang chạy thành nguồn thu" },
  { ten: "Edulio", lam: "Siêu thị học đường, cổng đưa giáo cụ vào trường", diem: "Trích 20% lợi nhuận lập quỹ khuyến học" },
  { ten: "SataGo", lam: "Trải nghiệm cho học sinh, tour nội địa cho giáo viên", diem: "Bán chéo trên kênh trường sẵn có" },
  { ten: "SATA media AI", lam: "Nội dung và truyền thông bằng AI", diem: "Trụ bổ trợ cho cả hệ sinh thái" },
  { ten: "BOSIVA", lam: "Tư vấn quản trị doanh nghiệp", diem: "Cầu nối nhà đầu tư cho hệ sinh thái Sata" },
];

export const PHAP_LY = [
  "Dự án đã được Sở Giáo dục và Đào tạo Đà Nẵng cấp phép; Sata Robo là đơn vị triển khai.",
  "Triển khai theo các quyết định của UBND thành phố Đà Nẵng và Kế hoạch 5972/KH-SGDĐT ngày 30/10/2026 của Sở.",
  "Mọi tài khoản của giáo viên, học sinh thuộc tên miền *.danang.edu.vn.",
] as const;

export const HANG_MUC = [
  "10.000 tài khoản Gemini và Canva Pro for Education cho giáo viên",
  "Đào tạo 10.000 giáo viên dùng Canva mức cơ bản",
  "Khung năng lực cấp độ 1, 2, 3 cho giáo viên trong năm 2027",
  "Tài khoản Google cho học sinh khi phòng học số xong hạ tầng",
] as const;

export const LO_TRINH = [
  { moc: "11/11/2026", noiDung: "Khởi động 55 trường thí điểm" },
  { moc: "30/06/2027", noiDung: "Tổng kết đánh giá" },
  { moc: "Cuối 2027–2028", noiDung: "Triển khai 200 trường" },
  { moc: "2029–2030", noiDung: "Phủ toàn bộ trường tại Đà Nẵng" },
] as const;

export const SANG_LAP: readonly NguoiDauTu[] = [
  { anh: "phuc", ten: "Hồ Đắc Phúc", vai: "Nhà sáng lập · Tổng Giám đốc", y: ["Sáng lập SataWorld: 10 cơ sở Satamath, 2 cơ sở Sata Robo", "15 năm vận hành doanh nghiệp, 11 năm ngân hàng", "Cựu thành viên đội Robocon Bách khoa Đà Nẵng"] },
  { anh: "loi", ten: "Phùng Ngọc Lợi", vai: "Đồng sáng lập · Sáng lập Satamath", y: ["Sáng lập, điều hành hệ thống Toán tư duy Satamath", "Đưa hơn 40 kỳ thi quốc tế về miền Trung", "Tác giả nhiều bộ sách Toán phát triển tư duy"] },
  { anh: "khiem", ten: "Nguyễn Khiêm", vai: "Đồng sáng lập · Chiến lược và vốn", y: ["Giám đốc Chiến lược và Huy động vốn, Công nghệ SOVA", "Hơn 15 năm kết nối đầu tư, tư vấn tài chính", "Cố vấn mua bán sáp nhập, phát triển thương vụ"] },
];

export const CHUYEN_GIA: readonly NguoiDauTu[] = [
  { anh: "ich", ten: "Vĩ Văn Ích", vai: "Chuyên gia · Nhân lực và chuỗi", y: ["Nhà huấn luyện doanh nghiệp ActionCoach", "10 năm phát triển chuỗi kinh doanh", "Từng điều hành cấp cao tại Coca-Cola, Hanes, Primes"] },
  { anh: "nhat-anh", ten: "Nguyễn Nhật Anh", vai: "Chuyên gia · Đầu tư và kết nối", y: ["12 năm tài chính ngân hàng: ACB, VPBank, NCB", "3 năm tại các quỹ đầu tư, tái cấu trúc doanh nghiệp", "Giám đốc Ban Tư vấn Đầu tư VBCI Việt Nam"] },
  { anh: "huong", ten: "Lê Mai Hương", vai: "Chuyên gia · Tài chính và niêm yết", y: ["Giám đốc Tài chính tại GreenGlobal, Softech, Skyline", "Hơn 10 năm làm hồ sơ niêm yết lên sàn chứng khoán", "Đã kết nối gần 1 triệu USD vốn cho GreenGlobal"] },
];

export const TINH_TRANG_TRU = "Trong bảy trụ, hai trụ đã có khách trả tiền; năm trụ còn lại đang trong kế hoạch triển khai.";

export const CAC_BUOC = [
  "Để lại thông tin",
  "Gặp trực tiếp Tổng Giám đốc, 60 phút",
  "Ký thoả thuận bảo mật thông tin",
  "Nhận hồ sơ chi tiết, thẩm định",
  "Quyết định hợp tác khi hai bên đã rõ quyền lợi và rủi ro",
] as const;

export const LUU_Y_PHAP_LY = "Thông tin giới thiệu để kết nối và trao đổi; không phải lời chào bán cổ phần hay chứng khoán ra công chúng, không cam kết lợi nhuận. Nội dung kế hoạch là dự định, thực tế có thể khác tuỳ tình hình vận hành.";

export const DONG_HANH = [
  { ten: "Đồng hành về vốn", mo: "Tham gia cùng hệ sinh thái Sata theo hình thức hai bên thống nhất." },
  { ten: "Góp quản trị, vận hành", mo: "Cùng ban điều hành đi nhanh hơn và chuẩn bị các vòng vốn kế tiếp." },
  { ten: "Góp kết nối", mo: "Mở quan hệ với phường, xã và nhà trường để dự án phát triển nhanh và bền vững." },
] as const;
