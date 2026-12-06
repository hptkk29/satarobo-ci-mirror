/**
 * Dữ liệu hai món «Lịch 30 ngày» và «Bộ thẻ hoạt động» (bộ quà «Con lớn lên mỗi ngày»). Hoạt động chơi tại nhà, không phải lời khuyên y khoa.
 * Test `[GGD-SK-*]` đếm lại số lượng và kiểm đủ trường.
 */

export const NHOM_HOAT_DONG = ["Vận động", "Đọc sách", "Sáng tạo", "Tư duy", "STEM", "Trò chuyện"] as const;
export type NhomHoatDong = (typeof NHOM_HOAT_DONG)[number];

export type NgayHoatDong = { ngay: number; nhom: NhomHoatDong; ten: string; lam: string };

const n = (ngay: number, nhom: NhomHoatDong, ten: string, lam: string): NgayHoatDong => ({ ngay, nhom, ten, lam });

export const LICH_30_NGAY: readonly NgayHoatDong[] = [
  n(1, "Trò chuyện", "Ba điều hôm nay", "Mỗi người kể một điều vui, một điều khó và một điều muốn thử."),
  n(2, "Vận động", "Làm theo tôi", "Thay phiên nghĩ một động tác, cả nhà làm theo."),
  n(3, "Đọc sách", "Con chọn truyện", "Con chọn cuốn sách, người lớn đọc to và dừng lại hỏi con đoán đoạn sau."),
  n(4, "Sáng tạo", "Vẽ ngôi nhà mơ ước", "Vẽ chung một ngôi nhà, mỗi người thêm một căn phòng."),
  n(5, "Tư duy", "Đoán đồ vật", "Một người nghĩ một đồ vật trong nhà, người khác hỏi câu có/không để đoán."),
  n(6, "STEM", "Chìm hay nổi", "Đoán trước rồi thả vài đồ vật không hỏng vì nước vào chậu; người lớn ở cạnh."),
  n(7, "Vận động", "Dạo quanh xóm", "Cùng đi bộ và đếm xem gặp bao nhiêu loại cây."),
  n(8, "Trò chuyện", "Chuyện ngày ba mẹ còn nhỏ", "Người lớn kể một kỷ niệm hồi bằng tuổi con, con hỏi thêm."),
  n(9, "Đọc sách", "Đổi cái kết", "Đọc một truyện quen rồi cùng nghĩ ra cái kết khác."),
  n(10, "Sáng tạo", "Rối tất tay", "Làm nhân vật từ tất cũ và diễn một đoạn ngắn."),
  n(11, "Tư duy", "Xếp theo quy luật", "Xếp dãy nút, nắp chai theo quy luật rồi đố người khác xếp tiếp. Để xa bé hay cho đồ vào miệng."),
  n(12, "STEM", "Tháp giấy", "Dùng giấy và băng dính dựng tháp cao nhất có thể đặt được một cuốn sách mỏng."),
  n(13, "Vận động", "Nhảy ô trên sàn", "Dán băng dính thành các ô, nhảy theo thứ tự cả nhà đặt ra. Dọn sàn trước, không đi tất trơn."),
  n(14, "Trò chuyện", "Lời cảm ơn", "Mỗi người nói một lời cảm ơn cụ thể với một người trong nhà."),
  n(15, "Đọc sách", "Đọc ngoài trang sách", "Cùng đọc nhãn, biển báo, thực đơn và giải nghĩa từ mới."),
  n(16, "Sáng tạo", "Dàn nhạc trong bếp", "Dùng hộp nhựa, thìa gỗ gõ một nhịp rồi đố cả nhà gõ lại. Không dùng đồ thuỷ tinh."),
  n(17, "Tư duy", "Kho báu theo bản đồ", "Vẽ sơ đồ một căn phòng, đánh dấu chỗ giấu đồ để người khác tìm."),
  n(18, "STEM", "Đo mọi thứ", "Đoán rồi đo chiều dài bàn, cửa, giày bằng thước dây và ghi lại."),
  n(19, "Vận động", "Chuyền bóng đếm số", "Chuyền bóng mềm, mỗi lần bắt đọc số tiếp theo, rơi thì đếm lại."),
  n(20, "Trò chuyện", "Nếu là con thì sao", "Đặt một tình huống ở lớp và cùng nghĩ vài cách xử lý."),
  n(21, "Đọc sách", "Góc đọc yên tĩnh", "Cả nhà cùng ngồi đọc, mỗi người một cuốn, rồi kể một ý vừa đọc."),
  n(22, "Sáng tạo", "Tranh từ lá rụng", "Nhặt lá, cành khô dưới đất để dán thành tranh. Không hái cây, rửa tay sau khi nhặt."),
  n(23, "Tư duy", "Nhớ khay đồ", "Bày vài món lên khay, nhìn một lúc, che lại, bớt một món và đoán món vừa mất."),
  n(24, "STEM", "Robot nghe lệnh", "Một người làm robot chỉ đi theo lệnh «tiến, quay trái, quay phải»; người kia ra lệnh để robot đến đích."),
  n(25, "Vận động", "Đường đua vượt chướng ngại", "Dùng gối, ghế thấp làm đường chạy bò, bước qua. Người lớn kiểm tra đồ chắc và không có cạnh sắc."),
  n(26, "Trò chuyện", "Kế hoạch cuối tuần", "Mỗi người đề xuất một việc, cả nhà bàn và cùng chọn."),
  n(27, "Đọc sách", "Con làm người kể", "Con kể lại một truyện bằng tranh cho cả nhà nghe, không cần đúng từng chữ."),
  n(28, "Sáng tạo", "Thiệp tự làm", "Làm một tấm thiệp tặng người thân và nói vì sao tặng."),
  n(29, "Tư duy", "Chuỗi từ nối tiếp", "Chọn một chủ đề, lần lượt kể thêm một từ không trùng."),
  n(30, "STEM", "Pha màu mới", "Dùng màu nước, mỗi lần pha hai màu, đoán trước màu sẽ ra rồi vẽ lại và đặt tên cho màu mới. Không cho màu vào miệng."),
];

export type TheHoatDong = {
  ten: string;
  nhom: NhomHoatDong;
  tuoi: string;
  phut: string;
  vatLieu: string;
  buoc: readonly string[];
  anToan: string;
};

const the = (nhom: NhomHoatDong, ten: string, tuoi: string, phut: string, vatLieu: string, buoc: string[], anToan: string): TheHoatDong => ({ nhom, ten, tuoi, phut, vatLieu, buoc, anToan });

export const THE_HOAT_DONG: readonly TheHoatDong[] = [
  the("Vận động", "Bắt chước con vật", "3–6 tuổi", "10 phút", "Không cần", ["Một người gọi tên con vật.", "Cả nhà đi và kêu như con vật đó.", "Đổi người gọi."], "Dọn khoảng trống, tránh cạnh bàn và sàn trơn."),
  the("Vận động", "Đèn xanh, đèn đỏ", "4–8 tuổi", "10 phút", "Không cần", ["«Xanh» thì đi, «đỏ» thì đứng yên.", "Ai còn nhúc nhích lùi một bước.", "Người tới đích làm người hô."], "Chơi nơi xa xe cộ, có người lớn trông."),
  the("Vận động", "Đi trên đường thẳng", "3–7 tuổi", "10 phút", "Băng dính giấy", ["Dán một đường dài trên sàn.", "Đi nối gót theo đường.", "Thử đi lùi hoặc dang tay."], "Đi chân trần hoặc giày có đế bám, không đi tất trơn."),
  the("Vận động", "Ném tất vào rổ", "4–10 tuổi", "15 phút", "Tất cuộn tròn, rổ", ["Đặt rổ cách vài bước.", "Lần lượt ném tất.", "Lùi xa dần khi đã quen."], "Không ném về phía người hoặc đồ dễ vỡ."),
  the("Trò chuyện", "Truyện nối tiếp", "5–12 tuổi", "15 phút", "Không cần", ["Một người mở đầu bằng một câu.", "Mỗi người thêm một câu.", "Cùng đặt tên cho truyện."], "Để ai cũng được nói hết câu, không chê ý tưởng."),
  the("Đọc sách", "Đọc và đóng vai", "4–10 tuổi", "20 phút", "Một cuốn truyện", ["Đọc truyện cùng nhau.", "Mỗi người nhận một vai.", "Diễn lại đoạn con thích."], "Không dùng đồ nhọn hay đồ nặng làm đạo cụ."),
  the("Tư duy", "Phân loại đồ chơi", "3–6 tuổi", "15 phút", "Đồ chơi cỡ lớn, vài chiếc hộp", ["Chọn cách chia: màu, hình hoặc loại.", "Xếp đồ vào hộp.", "Đổi cách chia và làm lại."], "Không dùng vật nhỏ có thể nuốt; người lớn ngồi cùng."),
  the("Sáng tạo", "Ghép hình tự làm", "4–9 tuổi", "20 phút", "Bìa cũ, bút màu, kéo", ["Vẽ tranh lên bìa.", "Người lớn cắt thành vài mảnh lớn.", "Đổi tranh cho nhau để ghép."], "Kéo cần người lớn; cất kéo ngay sau khi cắt."),
  the("Tư duy", "Cửa hàng ở nhà", "5–10 tuổi", "25 phút", "Đồ trong nhà, giấy làm tiền giả", ["Ghi giá cho từng món.", "Một người bán, một người mua.", "Cùng tính tiền phải trả và tiền thừa."], "Không dùng đồ thuỷ tinh, thuốc hay hoá chất làm hàng."),
  the("Vận động", "Bóng bay không chạm đất", "6–12 tuổi", "10 phút", "Một quả bóng bay", ["Tung bóng lên.", "Cả nhà giữ cho bóng không rơi.", "Thêm luật: chỉ chạm bằng khuỷu tay."], "Bóng bay vỡ hoặc chưa thổi có thể gây hóc, ngạt thở. Người lớn thổi bóng và trông suốt lúc chơi; không để em nhỏ cầm bóng hay mảnh bóng; cất bóng chưa thổi xa tầm tay trẻ; bóng vỡ thì nhặt hết mảnh và vứt ngay. Có người dị ứng cao su thì đổi bóng mềm khác."),
  the("STEM", "Cầu giấy", "7–12 tuổi", "30 phút", "Giấy, băng dính, vài đồng xu", ["Kê hai chồng sách làm bờ.", "Gấp giấy làm cầu.", "Đặt từng đồng xu và so các cách gấp."], "Đồng xu là vật nhỏ: để xa em bé; người lớn trông."),
  the("STEM", "Lập trình bằng mũi tên", "6–11 tuổi", "25 phút", "Giấy kẻ ô, bút", ["Vẽ điểm đầu, đích và vài ô cấm.", "Viết dãy mũi tên để tới đích.", "Người khác chạy thử, thấy sai thì cùng sửa."], "Không có lưu ý đặc biệt; ngồi nơi đủ sáng."),
  the("STEM", "Gieo hạt đậu", "5–12 tuổi", "15 phút, theo dõi nhiều ngày", "Hạt đậu, bông, cốc nhựa, nước", ["Lót bông ẩm vào cốc.", "Đặt hạt và để nơi có ánh sáng.", "Mỗi ngày vẽ lại điều thấy."], "Hạt là vật nhỏ, không cho vào miệng; người lớn trông, rửa tay sau khi chơi."),
  the("Trò chuyện", "Phỏng vấn người thân", "8–15 tuổi", "20 phút", "Giấy, bút", ["Con nghĩ ba câu hỏi.", "Phỏng vấn một người lớn trong nhà.", "Kể lại điều bất ngờ nhất."], "Người được hỏi có quyền bỏ qua câu không muốn trả lời."),
  the("Sáng tạo", "Cùng rửa và bày rau quả", "4–10 tuổi", "20 phút", "Rau quả, chậu nước, đĩa", ["Con rửa loại rau quả mềm.", "Người lớn cắt.", "Con bày đĩa và đặt tên món."], "Dao và bếp chỉ người lớn dùng; lau sàn nếu nước đổ; cắt miếng phù hợp tuổi để tránh hóc."),
  the("Vận động", "Thử thách thăng bằng", "6–15 tuổi", "10 phút", "Không cần", ["Đứng một chân, đếm cùng nhau.", "Đổi chân.", "Thử thêm động tác tay."], "Đứng gần tường để vịn; sàn khô, không có đồ vướng."),
];
