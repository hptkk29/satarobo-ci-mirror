/**
 * THƯ VIỆN NỘI DUNG của báo cáo: môn vận động, món Việt, hoạt động gia đình. Chỉ dữ liệu, không quy tắc.
 * ⚠️ CHỜ NGƯỜI CÓ CHUYÊN MÔN DUYỆT trước khi lên PROD (`docs/goc-gia-dinh/duyet-noi-dung-suc-khoe.md`). Nguyên tắc: không môn nào được hứa tăng chiều cao;
 * không món nào mang lời hứa chữa bệnh; không calo, không khẩu phần, không ăn kiêng.
 */
import type { MaNguyenLieu } from "./nguyen-lieu";

export type MonVanDong = {
  id: string;
  ten: string;
  thich: readonly string[];
  kieu: readonly string[];
  cho: readonly string[];
  /** Phải có sẵn một trong các thứ này (trống = không cần gì). */
  can: readonly string[];
  tranh: readonly string[];
  /** Tiếp đất mạnh hoặc dồn lực lên khớp ⇒ loại khi đau khớp. */
  nhay: boolean;
  /** Gắng sức cao liên tục ⇒ loại khi hen / khó thở. */
  gangSuc: boolean;
  tuTuoi: number;
  /** Trò của trẻ: từ tuổi này trở lên không gợi ý nữa (không ghi = không trần). */
  denTuoi?: number;
  batDau: string;
  /** Lưu ý an toàn của riêng môn này. */
  anToan: string;
  /** Chữ cho người từ 18 tuổi; phần không ghi thì dùng chung. */
  lon?: { ten?: string; batDau?: string; anToan?: string };
};

export const MON_VAN_DONG: readonly MonVanDong[] = [
  { id: "nhay-hien-dai", ten: "Nhảy hiện đại, aerobic", thich: ["nhac"], kieu: ["nha", "ban", "mot-minh"], cho: ["trong"], can: [], tranh: [], nhay: true, gangSuc: true, tuTuoi: 4, batDau: "Chọn 3 bài nhạc quen, nhảy theo video 10–15 phút sau giờ học, 3 buổi trong tuần.", anToan: "Dọn chỗ trống, đi giày hoặc chân trần trên sàn khô, khởi động vài phút.", lon: { batDau: "Chọn 3 bài nhạc quen, nhảy theo video 10–15 phút, 3 buổi trong tuần." } },
  { id: "mua-dan-gian", ten: "Múa theo nhạc chậm", thich: ["nhac", "nhe"], kieu: ["nha", "mot-minh"], cho: ["trong"], can: [], tranh: [], nhay: false, gangSuc: false, tuTuoi: 3, batDau: "Mỗi tối một bài, người lớn làm mẫu rồi đổi vai.", anToan: "Dọn đồ dễ vấp quanh chỗ múa.", lon: { batDau: "Mỗi tối một bài, làm theo video hoặc rủ người nhà cùng múa." } },
  { id: "dap-xe", ten: "Đạp xe", thich: ["xe", "thien-nhien"], kieu: ["nha", "mot-minh", "ban"], cho: ["ngoai"], can: ["xe-dap"], tranh: [], nhay: false, gangSuc: false, tuTuoi: 4, batDau: "Chiều cuối tuần đi một vòng 20–30 phút ở công viên hoặc đường nội khu vắng xe.", anToan: "Luôn đội mũ bảo hiểm cài quai; trẻ nhỏ không ra đường có xe máy.", lon: { anToan: "Đội mũ bảo hiểm cài quai, chọn đường ít xe máy." } },
  { id: "bong-da", ten: "Bóng đá", thich: ["bong", "chay"], kieu: ["ban"], cho: ["ngoai"], can: ["bong"], tranh: ["va-cham", "thi-dau", "dong-nguoi"], nhay: true, gangSuc: true, tuTuoi: 5, batDau: "Hẹn 3–4 bạn cùng xóm, sân nhỏ, hai buổi 40 phút mỗi tuần.", anToan: "Đi giày có gai mềm, uống nước giữa giờ, tránh lúc nắng gắt.", lon: { batDau: "Hẹn nhóm quen, sân nhỏ, bắt đầu một buổi 40 phút mỗi tuần." } },
  { id: "chuyen-bong", ten: "Chuyền bóng, ném bóng vào rổ", thich: ["bong"], kieu: ["nha", "mot-minh", "ban"], cho: ["ngoai", "trong"], can: ["bong"], tranh: [], nhay: false, gangSuc: false, tuTuoi: 3, batDau: "Đặt một cái rổ, mỗi người ném 10 quả rồi lùi xa một bước.", anToan: "Dùng bóng mềm khi chơi trong nhà." },
  { id: "tiep-suc", ten: "Chạy tiếp sức, trò chơi nhóm", thich: ["chay", "bong"], kieu: ["ban", "nha"], cho: ["ngoai"], can: [], tranh: ["thi-dau", "dong-nguoi"], nhay: true, gangSuc: true, tuTuoi: 5, denTuoi: 18, batDau: "Chia hai đội, chạy tiếp sức 5 lượt ngắn, nghỉ giữa các lượt.", anToan: "Chọn sân phẳng, khởi động trước, tránh lúc nắng gắt." },
  { id: "duoi-bat", ten: "Đuổi bắt, bịt mắt bắt dê", thich: ["chay"], kieu: ["ban", "nha"], cho: ["ngoai"], can: [], tranh: [], nhay: true, gangSuc: true, tuTuoi: 3, denTuoi: 13, batDau: "15 phút ở sân sau giờ học, đổi người đuổi sau mỗi lượt.", anToan: "Chọn sân không có xe, dọn vật cứng quanh chỗ chơi." },
  { id: "nhay-day", ten: "Nhảy dây", thich: ["chay", "nhac"], kieu: ["mot-minh", "ban", "nha"], cho: ["ngoai", "trong"], can: ["day-nhay"], tranh: [], nhay: true, gangSuc: true, tuTuoi: 6, batDau: "5 lượt, mỗi lượt 30 cái, nghỉ một phút giữa các lượt.", anToan: "Đi giày êm, nhảy thấp trên nền không quá cứng." },
  { id: "cau-long", ten: "Cầu lông", thich: ["vot"], kieu: ["nha", "ban"], cho: ["ngoai", "trong"], can: ["vot"], tranh: [], nhay: true, gangSuc: true, tuTuoi: 6, batDau: "Đánh qua lại không tính điểm 20 phút, đếm xem giữ cầu được bao nhiêu nhịp.", anToan: "Khởi động cổ tay, vai; đứng xa nhau để không va vợt." },
  { id: "boi", ten: "Bơi có người hướng dẫn", thich: ["nuoc"], kieu: ["nha", "ban", "mot-minh"], cho: ["ho-boi"], can: [], tranh: ["nuoc", "dong-nguoi"], nhay: false, gangSuc: false, tuTuoi: 4, batDau: "Đăng ký lớp có thầy cô, hai buổi mỗi tuần; người lớn luôn ở trong tầm với.", anToan: "Người lớn biết bơi luôn ở trong tầm với, kể cả khi con đã biết bơi.", lon: { batDau: "Đăng ký lớp có thầy cô, hai buổi mỗi tuần.", anToan: "Bơi ở hồ có người cứu hộ, không bơi một mình." } },
  { id: "leo-treo", ten: "Leo trèo ở khu vui chơi", thich: ["khoe-kheo"], kieu: ["ban", "nha", "mot-minh"], cho: ["ngoai"], can: [], tranh: ["dong-nguoi"], nhay: true, gangSuc: false, tuTuoi: 3, denTuoi: 13, batDau: "Hai buổi mỗi tuần ở khu có nền mềm, người lớn đứng cạnh.", anToan: "Chỉ leo ở chỗ có nền mềm và đúng tuổi ghi trên bảng." },
  { id: "vuot-chuong-ngai", ten: "Đường vượt chướng ngại trong nhà", thich: ["khoe-kheo", "chay"], kieu: ["nha", "mot-minh"], cho: ["trong"], can: [], tranh: [], nhay: true, gangSuc: true, tuTuoi: 3, denTuoi: 13, batDau: "Dùng gối và ghế thấp dựng 5 chặng, bấm giờ xem lần sau có nhanh hơn không.", anToan: "Dùng đồ thấp, vững; không đặt gần cạnh bàn và cầu thang." },
  { id: "yoga", ten: "Yoga, giãn cơ", thich: ["nhe", "khoe-kheo"], kieu: ["nha", "mot-minh"], cho: ["trong"], can: [], tranh: [], nhay: false, gangSuc: false, tuTuoi: 4, batDau: "10 phút trước giờ tắm, 5 động tác con vật quen thuộc.", anToan: "Không ép giãn tới mức đau, không tập tư thế trồng chuối.", lon: { batDau: "10 phút trước giờ tắm, làm theo một video cho người mới." } },
  { id: "di-bo", ten: "Đi bộ khám phá quanh nhà", thich: ["thien-nhien", "nhe"], kieu: ["nha", "mot-minh"], cho: ["ngoai"], can: [], tranh: [], nhay: false, gangSuc: false, tuTuoi: 3, batDau: "Đi 20 phút, mỗi lần tìm đủ 5 loại lá hoặc 5 con vật.", anToan: "Đi trên vỉa hè hoặc trong công viên, nắm tay trẻ nhỏ khi qua đường.", lon: { ten: "Đi bộ quanh nhà", batDau: "Đi 20 phút sau bữa tối, ba buổi trong tuần.", anToan: "Đi trên vỉa hè hoặc trong công viên; trời tối thì mặc áo sáng màu." } },
  { id: "di-nhanh", ten: "Đi bộ nhanh", thich: ["chay", "thien-nhien"], kieu: ["mot-minh", "nha", "ban"], cho: ["ngoai"], can: [], tranh: [], nhay: false, gangSuc: false, tuTuoi: 13, batDau: "Ba buổi mỗi tuần, mỗi buổi 15–20 phút, nhanh tới mức vẫn nói được câu ngắn.", anToan: "Đi giày êm, chọn đường phẳng và sáng, đau ở đâu thì dừng." },
];

export type LoaiMon = "sang" | "man" | "rau" | "canh" | "to" | "phu";
/** Thành phần dị ứng, nhóm chất và «công thức có thứ không rõ» đều SUY từ `nl` (`./nguyen-lieu`), không khai tay ở đây. */
export type MonAn = {
  id: string;
  ten: string;
  loai: LoaiMon;
  /** Kiểu ăn (khớp câu `mon`). */
  kieu: readonly string[];
  /** ĐỦ nguyên liệu, kể cả gia vị. */
  nl: readonly MaNguyenLieu[];
  /** Mức quen thuộc ở bữa cơm gia đình Việt: 3 = rất hay gặp. Quyết định xếp hạng khi các món đều hợp. */
  quen: 1 | 2 | 3;
  /** Món sáng làm nhanh, để gợi ý thêm cho nhà có người ngủ chưa ổn. */
  nhanh?: true;
  /** Từ mấy tuổi (không ghi = từ 3 tuổi). */
  tuTuoi?: number;
  /** Lưu ý khi cho trẻ nhỏ ăn. */
  luuY?: string;
  /** Lưu ý chỉ in khi trẻ CHƯA tới tuổi này (không ghi = dưới 12). */
  luuYDuoi?: number;
  /** Đổi được nguyên liệu nào; báo cáo chỉ in thứ người này ăn được. */
  thay?: { bo: MaNguyenLieu; bang: readonly MaNguyenLieu[] };
};

const GO_XUONG = "Gỡ hết xương trước khi cho trẻ ăn.";
export const MON_AN: readonly MonAn[] = [
  // Bữa sáng: món nào cũng phải có tinh bột VÀ chất đạm (ca `[SK-BC-13]`), không để khoai hay trái cây đứng một mình.
  { id: "banh-mi-trung", ten: "Bánh mì trứng, dưa leo", loai: "sang", kieu: ["banh"], nl: ["banh-mi", "trung", "dua-leo", "muoi", "dau-an"], quen: 3, nhanh: true },
  { id: "pho-bo", ten: "Phở bò", loai: "sang", kieu: ["nuoc"], nl: ["banh-pho", "bo", "hanh-tay", "rau-thom", "nuoc-mam", "gia-vi-tuoi"], quen: 3, thay: { bo: "bo", bang: ["ga"] } },
  { id: "bun-ga", ten: "Bún gà xé, giá đỗ", loai: "sang", kieu: ["nuoc"], nl: ["bun", "ga", "gia-do", "nuoc-mam", "gia-vi-tuoi"], quen: 3, thay: { bo: "ga", bang: ["heo"] } },
  { id: "com-trung", ten: "Cơm trứng rán, dưa leo", loai: "sang", kieu: ["com"], nl: ["gao", "trung", "dua-leo", "muoi", "dau-an"], quen: 3, nhanh: true },
  { id: "chao-ga", ten: "Cháo gà cà rốt", loai: "sang", kieu: ["nuoc"], nl: ["gao", "ga", "ca-rot", "muoi", "gia-vi-tuoi"], quen: 3, thay: { bo: "ga", bang: ["heo"] } },
  { id: "xoi-trung", ten: "Xôi trứng luộc, dưa leo", loai: "sang", kieu: ["banh"], nl: ["gao-nep", "trung", "dua-leo", "muoi"], quen: 2 },
  { id: "xoi-dau-xanh", ten: "Xôi đậu xanh", loai: "sang", kieu: ["banh"], nl: ["gao-nep", "dau-xanh", "muoi"], quen: 3 },
  { id: "chao-dau-xanh", ten: "Cháo đậu xanh bí đỏ", loai: "sang", kieu: ["nuoc"], nl: ["gao", "dau-xanh", "bi-do", "muoi"], quen: 2 },
  { id: "com-thit-bam", ten: "Cơm thịt bằm cà chua", loai: "sang", kieu: ["com"], nl: ["gao", "heo", "ca-chua", "nuoc-mam", "gia-vi-tuoi", "dau-an"], quen: 2, thay: { bo: "heo", bang: ["ga", "dau-phu"] } },
  { id: "khoai-trung", ten: "Khoai lang luộc, trứng luộc", loai: "sang", kieu: ["trai-cay"], nl: ["khoai-lang", "trung"], quen: 2, nhanh: true },

  { id: "ca-kho", ten: "Cá kho", loai: "man", kieu: ["com"], nl: ["ca", "nuoc-mam", "gia-vi-tuoi"], quen: 3, luuY: GO_XUONG },
  { id: "thit-rim", ten: "Thịt heo rim", loai: "man", kieu: ["com"], nl: ["heo", "nuoc-mam", "gia-vi-tuoi", "dau-an"], quen: 3, thay: { bo: "heo", bang: ["ga"] } },
  { id: "dau-phu-ca-chua", ten: "Đậu phụ sốt cà chua", loai: "man", kieu: ["com"], nl: ["dau-phu", "ca-chua", "muoi", "gia-vi-tuoi", "dau-an"], quen: 3 },
  { id: "trung-ran", ten: "Trứng rán cà rốt", loai: "man", kieu: ["com"], nl: ["trung", "ca-rot", "muoi", "dau-an"], quen: 3 },
  { id: "ga-kho-gung", ten: "Gà kho gừng", loai: "man", kieu: ["com"], nl: ["ga", "nuoc-mam", "gia-vi-tuoi", "dau-an"], quen: 3, luuY: GO_XUONG },
  { id: "bo-xao", ten: "Bò xào hành tây", loai: "man", kieu: ["com"], nl: ["bo", "hanh-tay", "nuoc-tuong", "gia-vi-tuoi", "dau-an"], quen: 2, thay: { bo: "bo", bang: ["heo"] } },
  { id: "tom-rim", ten: "Tôm rim", loai: "man", kieu: ["com"], nl: ["tom", "nuoc-mam", "gia-vi-tuoi", "dau-an"], quen: 2 },
  { id: "ga-luoc", ten: "Gà luộc chấm muối", loai: "man", kieu: ["com"], nl: ["ga", "muoi"], quen: 2, luuY: GO_XUONG },
  { id: "thit-luoc", ten: "Thịt heo luộc chấm muối", loai: "man", kieu: ["com"], nl: ["heo", "muoi"], quen: 2 },
  { id: "dau-do-ham", ten: "Đậu đỏ hầm cà rốt", loai: "man", kieu: ["com"], nl: ["dau-do", "ca-rot", "muoi"], quen: 1 },
  { id: "dau-xanh-nam", ten: "Nấm kho đậu xanh", loai: "man", kieu: ["com"], nl: ["dau-xanh", "nam", "muoi"], quen: 1 },

  { id: "rau-muong", ten: "Rau muống luộc", loai: "rau", kieu: ["com"], nl: ["rau-muong", "muoi"], quen: 3 },
  { id: "cai-xao", ten: "Cải xào tỏi", loai: "rau", kieu: ["com"], nl: ["cai", "muoi", "gia-vi-tuoi", "dau-an"], quen: 3 },
  { id: "dau-que", ten: "Đậu que xào tỏi", loai: "rau", kieu: ["com"], nl: ["dau-que", "muoi", "gia-vi-tuoi", "dau-an"], quen: 3 },
  { id: "bong-cai", ten: "Bông cải, cà rốt luộc", loai: "rau", kieu: ["com"], nl: ["bong-cai", "ca-rot", "muoi"], quen: 2 },
  { id: "su-su-xao", ten: "Su su xào", loai: "rau", kieu: ["com"], nl: ["su-su", "muoi", "gia-vi-tuoi", "dau-an"], quen: 2 },

  { id: "canh-bi-xanh", ten: "Canh bí xanh", loai: "canh", kieu: ["com"], nl: ["bi-xanh", "muoi"], quen: 3 },
  { id: "canh-mong-toi", ten: "Canh mồng tơi", loai: "canh", kieu: ["com"], nl: ["mong-toi", "muoi"], quen: 3 },
  { id: "canh-bi-do", ten: "Canh bí đỏ", loai: "canh", kieu: ["com"], nl: ["bi-do", "muoi"], quen: 3 },
  { id: "canh-ca-chua-trung", ten: "Canh cà chua trứng", loai: "canh", kieu: ["com"], nl: ["ca-chua", "trung", "muoi"], quen: 2 },

  { id: "mien-ga", ten: "Miến gà nấm", loai: "to", kieu: ["nuoc"], nl: ["mien", "ga", "nam", "muoi", "gia-vi-tuoi"], quen: 3 },
  { id: "bun-thit-nuong", ten: "Bún thịt nướng, rau thơm", loai: "to", kieu: ["nuoc"], nl: ["bun", "heo", "dua-leo", "rau-thom", "nuoc-mam", "dau-phong"], quen: 3, tuTuoi: 5 },
  { id: "bun-ca", ten: "Bún cá", loai: "to", kieu: ["nuoc"], nl: ["bun", "ca", "ca-chua", "rau-thom", "nuoc-mam"], quen: 3, luuY: GO_XUONG },
  { id: "chao-thit-bi-do", ten: "Cháo thịt bằm bí đỏ", loai: "to", kieu: ["nuoc"], nl: ["gao", "heo", "bi-do", "muoi"], quen: 3 },
  { id: "bun-dau-phu-nam", ten: "Bún nấm đậu phụ", loai: "to", kieu: ["nuoc"], nl: ["bun", "dau-phu", "nam", "ca-chua", "muoi"], quen: 2 },
  { id: "chao-dau-do", ten: "Cháo đậu đỏ bí đỏ", loai: "to", kieu: ["nuoc"], nl: ["gao", "dau-do", "bi-do", "muoi"], quen: 1 },

  { id: "trai-cay", ten: "Trái cây theo mùa", loai: "phu", kieu: ["trai-cay"], nl: ["qua-mua"], quen: 3, luuY: "Cắt nhỏ, bỏ hạt trước khi cho trẻ ăn.", luuYDuoi: 5 },
  { id: "sua-chua", ten: "Sữa chua", loai: "phu", kieu: [], nl: ["sua-chua"], quen: 3 },
  { id: "chuoi", ten: "Chuối chín", loai: "phu", kieu: ["trai-cay"], nl: ["chuoi"], quen: 3 },
  { id: "bap-luoc", ten: "Bắp luộc", loai: "phu", kieu: ["com"], nl: ["bap"], quen: 2 },
];

export type HoatDongGiaDinh = {
  id: string;
  ten: string;
  /** Trống = ai cũng được. */
  cung: readonly string[];
  ranh: readonly string[];
  thich: readonly string[];
  can: readonly string[];
  tranh: readonly string[];
  /** Có gắng sức hoặc nhảy ⇒ loại khi có bất kỳ hạn chế vận động nào. */
  gangSuc: boolean;
  /** Hợp với thói quen nào đang có: `diu` = dịu buổi tối khi giờ ngủ chưa ổn · `roi-may` = thay một khung màn hình · `dong` = thêm vận động. */
  giup: readonly ("diu" | "roi-may" | "dong")[];
  /** Trùng ý với môn này thì không nhắc lại. */
  trungMon?: string;
  cach: string;
};

export const HOAT_DONG_GIA_DINH: readonly HoatDongGiaDinh[] = [
  { id: "nhay-cung", ten: "Mỗi tối một bài nhảy cùng {ai}", cung: ["me", "bo", "anh-chi-em", "con"], ranh: ["toi"], thich: ["nhac"], can: [], tranh: [], gangSuc: true, giup: ["dong"], cach: "Mỗi người chọn nhạc một hôm, nhảy hết đúng một bài rồi đi tắm." },
  { id: "cau-long-cung", ten: "Cầu lông với {ai}", cung: ["bo", "me", "anh-chi-em", "con"], ranh: ["cuoi-tuan"], thich: ["vot"], can: ["vot"], tranh: [], gangSuc: true, giup: ["dong"], trungMon: "cau-long", cach: "Không tính điểm, cả hai cùng giữ cầu lâu nhất có thể." },
  { id: "dap-xe-cung", ten: "Đạp xe cuối tuần cùng {ai}", cung: ["bo", "me", "anh-chi-em", "con"], ranh: ["cuoi-tuan"], thich: ["xe", "thien-nhien"], can: ["xe-dap"], tranh: [], gangSuc: true, giup: ["dong"], trungMon: "dap-xe", cach: "Chọn một điểm đến gần, ghé ăn sáng rồi về." },
  { id: "da-bong-cung", ten: "Đá bóng ở sân cùng {ai}", cung: ["bo", "me", "anh-chi-em", "con"], ranh: ["cuoi-tuan"], thich: ["bong"], can: ["bong"], tranh: ["va-cham"], gangSuc: true, giup: ["dong"], cach: "Chuyền qua lại rồi sút vào khung vẽ bằng phấn, 20 phút." },
  { id: "cho-nau", ten: "Đi chợ và nấu một món cùng {ai}", cung: ["me", "bo", "ong-ba", "con"], ranh: ["cuoi-tuan"], thich: [], can: [], tranh: [], gangSuc: false, giup: ["roi-may"], cach: "Giao một việc thật: chọn rau, nhặt rau hoặc bày mâm." },
  { id: "di-dao", ten: "Đi dạo sau bữa tối cùng {ai}", cung: ["ong-ba", "me", "bo", "anh-chi-em", "con"], ranh: ["toi"], thich: ["thien-nhien", "nhe"], can: [], tranh: [], gangSuc: false, giup: ["roi-may", "dong"], trungMon: "di-bo", cach: "15 phút quanh nhà, để điện thoại ở nhà, mỗi người kể một chuyện trong ngày." },
  { id: "cong-vien", ten: "Buổi sáng ở công viên cùng {ai}", cung: ["me", "bo", "ong-ba", "anh-chi-em", "con"], ranh: ["cuoi-tuan"], thich: ["thien-nhien", "chay", "khoe-kheo"], can: [], tranh: ["dong-nguoi"], gangSuc: false, giup: ["roi-may", "dong"], cach: "Mang nước và trái cây, chơi tự do rồi cùng nhau dọn." },
  { id: "boi-cung", ten: "Đi bơi cùng {ai}", cung: ["bo", "me", "con"], ranh: ["cuoi-tuan"], thich: ["nuoc"], can: [], tranh: ["nuoc", "dong-nguoi"], gangSuc: true, giup: ["dong"], trungMon: "boi", cach: "Hồ có người trông, người lớn luôn ở trong tầm với." },
  { id: "trong-cay", ten: "Trồng một chậu rau cùng {ai}", cung: ["ong-ba", "me", "bo", "con"], ranh: ["toi", "cuoi-tuan"], thich: ["nhe", "thien-nhien"], can: [], tranh: [], gangSuc: false, giup: ["roi-may"], cach: "Một chậu hành hoặc rau thơm, mỗi ngày tưới một lần, hái được thì cho vào canh." },
  { id: "doc-sach", ten: "Mười phút đọc sách trước giờ ngủ cùng {ai}", cung: ["me", "bo", "ong-ba", "anh-chi-em", "con"], ranh: ["toi"], thich: ["nhe"], can: [], tranh: [], gangSuc: false, giup: ["diu"], cach: "Đọc chung một chương, tắt màn hình trước đó." },
];
