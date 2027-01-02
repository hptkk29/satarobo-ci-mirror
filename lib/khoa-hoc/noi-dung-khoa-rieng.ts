// Khối RIÊNG từng khoá trên trang chi tiết /khoa-hoc/[slug] — Figma SRD·02 (file fChBmnjM8vZX5eDOdBDg8T, 03/12/2026).
//
// Tệp này CHỈ giữ chữ thiết kế KHÔNG mang số tiền / giải thưởng / cam kết hoàn tiền. Mọi con số tiền, giải, hỗ trợ,
// điều kiện hoàn tiền, tên bài, kỹ năng… đều do binding `lib/public-site/bindings/khoa-hoc.ts` đọc từ nguồn đã công bố
// (NOI_DUNG_KHOA, roadmap-5-years qua `layHocPhan`, marketing-policy `getInternalAwards`/`getCommitments`, giá qua cổng ẩn
// học phí). Chỗ Figma khác nguồn đã công bố ⇒ theo NGUỒN (ghi ở nghiem-thu/PUBLIC-VISUAL-PARITY-REPORT.md).
// Ảnh: chỉ mã có nhóm «Khoá học» trong `lib/pub-anh/vi-tri-dung.ts` (lưới [PUB3-KH-03]), ưu tiên ảnh của chính khoá — không thêm vị trí ảnh mới.
// Ngoại lệ đã biết: bước ROBOSIM của Sata4 dùng ảnh màn RoboSim của Sata1 (Sata4 không có ảnh mô phỏng).

/** Ba chặng của Cuộc thi Sáng tạo Robotics (Figma «Mùa thi của con» 246:115258). */
export const CHANG_MUA_THI = [
  { ten: "VÒNG LOẠI", moTa: "Thi trực tuyến trên phần mềm RoboSim." },
  { ten: "CHUNG KẾT KHU VỰC", moTa: "Thi với robot thật trên sa bàn, khu vực Miền Trung." },
  { ten: "WRC", moTa: "Cơ hội tiến tới World Robot Championship." },
] as const;

export const MUA_THI = {
  tieuDe: "MÙA THI CỦA CON",
  moTa: "Cuộc thi Sáng tạo Robotics do Thành Đoàn tổ chức, Sata Robo phối hợp tổ chức cấp TP Đà Nẵng. Mỗi khoá luyện thi chuẩn bị cho một chặng cụ thể.",
} as const;

/** Chỉ số chặng (trong CHANG_MUA_THI) mà khoá luyện. */
export const CHANG_CUA_KHOA: Readonly<Record<string, readonly number[]>> = {
  sata1: [0],
  sata2: [1],
  sata8: [0],
  "combo-sata1-sata2": [0, 1],
};

/** Tiêu đề khối «Con nhận được gì» (Figma có ba biến thể). */
export const TIEU_DE_KET_QUA: Readonly<Record<string, string>> = {
  sata4: "CON SẴN SÀNG RA SÂN",
  sata6: "CON SẴN SÀNG RA SÂN",
  sata5: "CON MANG VỀ",
  sata7: "CON MANG VỀ",
};

/** Khoá có khối «N KỸ NĂNG CỐT LÕI» đứng riêng sau «Con nhận được gì» (Figma: chỉ Sata3; Sata4–7 lồng trong khối riêng). */
export const KY_NANG_DOC_LAP = new Set(["sata3"]);

/** Sata3 «Học không cần màn hình» (246:111888): ba việc trong mỗi buổi. `anh` = mã trong thuVien Sata3. */
export const SATA3_BA_VIEC = {
  tieuDe: "HỌC KHÔNG CẦN MÀN HÌNH",
  moTa: "Ba việc con làm trong mỗi buổi Sata3.",
  buoc: [
    { ten: "LẮP", moTa: "Đọc sơ đồ kỹ thuật, chọn chi tiết, dựng mô hình bằng tay.", anh: "8e84cedec6e850911465d7aafb64dbb3" },
    { ten: "RA LỆNH", moTa: "Xếp thẻ lệnh để robot chạy, quay, dừng – không cần màn hình.", anh: "a666ac3e1e338d2186c3c7704b0fa511" },
    { ten: "KỂ LẠI", moTa: "Cuối mỗi học phần, con thuyết trình sản phẩm trước ba mẹ.", anh: "0905411cbc3f291c8a60dbbeab1ab8ea" },
  ],
} as const;

/** Sata3 «Mô hình con sẽ lắp» (246:111911). Mô hình + chú thích từ BO_ROBOT (alpha) của trang chủ; chỉ mô hình có ảnh đã duyệt cho Sata3. */
export const SATA3_MO_HINH = {
  tieuDe: "MÔ HÌNH CON SẼ LẮP",
  moTa: "Bộ robot Alpha A + C và cảm biến siêu âm: chi tiết to, màu sáng, an toàn cho bé. 16 mô hình trong năm học: khủng long, cua, tàu cướp biển và nhiều mẫu khác.",
} as const;

/** Sata2 «Mô phỏng không phải sân thật» (246:116056). Figma chưa có ảnh thật cho cả ba mục ⇒ thẻ chữ. */
export const SATA2_THIET_BI = {
  tieuDe: "MÔ PHỎNG KHÔNG PHẢI SÂN THẬT",
  moTa: "Trên RoboSim robot chạy đúng từng milimét; trên sa bàn thật có ma sát, ánh sáng, pin yếu. Sata2 dạy con xử lý sai số giữa mô phỏng và thực tế, và tự gỡ lỗi ngay trên sân.",
  buoc: [
    { ten: "Robot Beta", moTa: "Thiết bị thi đấu chính thức của chặng chung kết." },
    { ten: "Bộ điều khiển", moTa: "Nạp chương trình từ RoboSim sang robot thật." },
    { ten: "Pin & nguồn", moTa: "Kiểm tra trước mỗi lượt chạy trên sân." },
  ],
} as const;

/** Sata4 «Từ mô phỏng ra sa bàn» (246:112587) — nền tối, mũi tên giữa các bước; lồng «8 kỹ năng cốt lõi». */
export const SATA4_MO_PHONG = {
  tieuDe: "TỪ MÔ PHỎNG RA SA BÀN",
  buoc: [
    { ten: "ROBOSIM", moTa: "Lập trình và thử trên mô phỏng trước.", anh: "659c303937fe76b0d2be11b04c59889e" },
    { ten: "ROBOT BETA", moTa: "Đưa chương trình sang robot thật, xử lý sai số.", anh: "dbdef77fa2d35499f574fa1ec71acf88" },
    { ten: "SA BÀN THI ĐẤU", moTa: "Chạy trên sa bàn, đo thời gian, sửa lỗi.", anh: "5a335391616fec91521ce26956359a45" },
  ],
} as const;

/** Sata4 «Thi đấu mỗi tháng» (246:112680): CHỈ tiêu đề + câu dẫn; số giải/bảng giải/hỗ trợ đọc từ marketing-policy. */
export const SATA4_THI_DAU = {
  tieuDe: "THI ĐẤU MỖI THÁNG",
  moTa: "Sata4 cho con đủ nền tảng tham gia Cuộc thi Sáng tạo Robotics cấp thành phố. Ngay tại trung tâm, Sata Robo Championship diễn ra hằng tháng.",
  anh: "f71e84fb731737f008e409125c96e7d5",
} as const;

/** Sata5 «Portfolio của con» (246:113957): 8 tên dự án lấy từ học phần 1 của giáo trình (không chép tay). */
export const SATA5_PORTFOLIO = {
  tieuDe: "PORTFOLIO CỦA CON",
  moTaTruoc: "Mỗi dự án kết thúc bằng một sản phẩm thật. Đây là các dự án của học phần 1",
  /** `n` = số học phần của giáo trình (không viết cứng). */
  moTaSau: (n: number) => `cả năm học con hoàn thành ${n} học phần như vậy và mang về một portfolio của riêng mình.`,
} as const;

/** Sata5 «Tư duy kỹ sư» (246:113974) — nền tím; mô tả = tóm tắt HP4 của giáo trình + danh sách kỹ năng V2. */
export const SATA5_TU_DUY = { tieuDe: "TƯ DUY KỸ SƯ", nhanKyNang: (n: number) => `${n} kỹ năng cốt lõi` } as const;

/** Sata6 «Từ sa bàn ra đấu trường» (246:113306) + «8 kỹ năng thi đấu cấp cao» (246:113323) + «Hướng tới quốc gia và WRC» (246:113340). */
export const SATA6_DAU_TRUONG = {
  tieuDe: "TỪ SA BÀN RA ĐẤU TRƯỜNG",
  moTa: "Lớp thi đấu cấp cao cho học viên đã vững nền tảng Beta.",
  buoc: [
    { ten: "PID & SAI SỐ", moTa: "Dò line chuyên sâu bằng PID, kiểm soát sai số cảm biến." },
    { ten: "TỐI ƯU HÀNH TRÌNH", moTa: "Rút ngắn thời gian từng nhiệm vụ trên sa bàn chuẩn." },
    { ten: "ÁP LỰC THI ĐẤU", moTa: "Tổng duyệt với thời gian thật, lỗi thực chiến và chiến thuật dự phòng." },
  ],
  anh: "115b2c0af08632a373b177181586bc33",
} as const;
export const SATA6_KY_NANG = {
  tieuDe: (n: number) => `${n} KỸ NĂNG THI ĐẤU CẤP CAO`,
  moTa: "Từ thuật toán PID đến bản lĩnh thi đấu – những gì một tuyển thủ cấp quốc gia cần.",
} as const;
export const SATA6_QUOC_GIA = {
  tieuDe: "HƯỚNG TỚI QUỐC GIA VÀ WRC",
  moTa: "Sata6 chuẩn bị cho đấu trường quốc gia và các thách thức quốc tế như WRC – World Robot Championship.",
  anh: "4e64fe8d1416507464a6f0265d287e76",
} as const;

/** Số đếm trong tiêu đề (Sata5, Sata6, Sata7) lấy từ giáo trình (số học phần, số dự án, số kỹ năng) — không viết cứng «8»/«BỐN». */
const SO_CHU: Readonly<Record<number, string>> = { 2: "HAI", 3: "BA", 4: "BỐN" };

/** Sata7 «Bốn học phần, một capstone» (246:114593) + «8 dự án đầu tiên» (246:114614) + «Từ cảm biến đến AI» (246:114633). */
export const SATA7_CAPSTONE = {
  /** `n` = số học phần hiển thị, lấy từ giáo trình (tối đa bốn). */
  tieuDe: (n: number) => `${SO_CHU[n] ?? n} HỌC PHẦN, MỘT CAPSTONE`,
  moTa: (n: number) =>
    `Mỗi học phần là một bài toán của đô thị thông minh. Đến học phần ${n}, con đưa AI thị giác máy tính vào robot và bảo vệ dự án cuối khoá trước giáo viên và ba mẹ – như một sinh viên kỹ thuật.`,
} as const;
export const SATA7_DU_AN = { tieuDe: (n: number) => `${n} DỰ ÁN ĐẦU TIÊN`, anh: "0f72f010d69f5bd7650a9e5a4f2a072a" } as const;
export const SATA7_AI = { tieuDe: "TỪ CẢM BIẾN ĐẾN TRÍ TUỆ NHÂN TẠO", moTa: (n: number) => `${n} kỹ năng cốt lõi của năm cuối lộ trình Lập trình Robot.` } as const;

/** Sata8 «Điều kiện hoàn học phí» (mức % đọc từ nguồn) (246:117357): ba điều kiện viết lại từ `NOI_DUNG_KHOA.sata8.hocPhan[0].ketQua` — lưới [PUB3-KH-08h] buộc khớp nguồn. */
/** Đối chiếu nguồn đã công bố: NOI_DUNG_KHOA.sata8 (hocPhan.ketQua/tomTat, faqs) + cam kết 6 (marketing-policy) — không thêm điều kiện mới. */
export const SATA8_DIEU_KIEN = {
  tieuDe: "ĐIỀU KIỆN HOÀN {PT} HỌC PHÍ*",
  moTa: "Đủ cả ba điều kiện dưới đây thì Sata Robo hoàn {PT} học phí gói. Quyền lợi hoàn tiền ghi rõ bằng văn bản trước khi đăng ký gói.",
  muc: [
    { ten: "Đi đủ 5 buổi", moTa: "Có mặt đủ cả 5 buổi của lộ trình bảo chứng." },
    { ten: "Hoàn thành E-learning", moTa: "Hoàn thành bài E-learning được giao." },
    { ten: "Không vượt vòng loại", moTa: "Kết quả vòng loại chưa đạt." },
  ],
  ghiChu: "* Gói dành cho học viên đã học Sata1 hoặc vượt bài kiểm tra đầu vào. Hoàn tiền theo hợp đồng cam kết.",
} as const;

// Combo «Một lần đăng ký, trọn mùa thi» (246:116707) CHƯA làm: Figma so «học lẻ 5.440.000đ ↔ combo 4.690.000đ» nhưng ghi
// «tiết kiệm 704.000đ», còn courses-pricing định nghĩa tiết kiệm = 4.690.000 − 3.986.000 — chờ Owner chốt cách trình bày giá.

/**
 * Khối CTA cuối trang theo khoá (Figma: «ĐĂNG KÝ TRƯỚC MÙA THI» 246:115816 ở Sata1/2/8/Combo — nền tối;
 * «CON HỢP CẤP NÀO?» 246:113051 ở Sata4–7 — dải gọn). Sata3 dùng khối «Cho con thử một buổi» mặc định của trang (không có mục ở đây).
 * Câu «45 phút đánh giá đầu vào» là câu đã công bố (trang danh sách khoá, header, trang chủ). Nút dẫn tới cùng đích popup/tư vấn của trang.
 */
export type CuoiTrang = { tieuDe: string; moTa: string; nen: "toi" | "gon"; nutChinh: string };
const TRUOC_MUA_THI: CuoiTrang = {
  tieuDe: "ĐĂNG KÝ TRƯỚC MÙA THI",
  moTa: "Giáo viên đánh giá năng lực của con trong buổi học thử 1-1 và gợi ý khoá phù hợp: Sata1, Sata2, Combo hay Sata8.",
  nen: "toi",
  nutChinh: "Đăng ký học thử 1-1",
};
const HOP_CAP: CuoiTrang = {
  tieuDe: "CON HỢP CẤP NÀO?",
  moTa: "Buổi học thử 1-1 có 45 phút đánh giá đầu vào – giáo viên gợi ý cấp độ phù hợp.",
  nen: "gon",
  nutChinh: "Đăng ký học thử",
};
export const CUOI_TRANG: Readonly<Record<string, CuoiTrang>> = {
  sata1: TRUOC_MUA_THI,
  sata2: TRUOC_MUA_THI,
  sata8: TRUOC_MUA_THI,
  "combo-sata1-sata2": TRUOC_MUA_THI,
  sata4: HOP_CAP,
  sata5: HOP_CAP,
  sata6: HOP_CAP,
  sata7: HOP_CAP,
};

/**
 * Hero «Phòng thi» của Sata1 (Figma 246:115131): nền tối, không ảnh, đồng hồ «mm:00» bên phải. CHỈ chữ khung — số phút đọc từ bài
 * «Thi thử N phút» trong giáo trình của khoá (binding). Chú thích theo NGUỒN (bài thi thử trong lộ trình), không theo câu Figma
 * «bài thi vòng loại» vì repo không có nguồn nêu thời lượng bài thi chính thức.
 */
export const PHONG_THI: Readonly<Record<string, { nhan: string; moTa: string }>> = {
  sata1: { nhan: "THỜI GIAN THI THỬ", moTa: "phút cho bài thi thử trên RoboSim trong lộ trình" },
};
