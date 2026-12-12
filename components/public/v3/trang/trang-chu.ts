import "server-only";

/**
 * PS-v3 — cấu hình trang CHỦ (ADR-PS-02 D-02): ghép khối theo vùng `main`, theo khung Figma «SRD · 01 · Trang chủ»
 * (Desktop 1440 / Tablet 820 / Mobile 390). Cấu hình thuần dữ liệu JSON: mọi chữ ở đây là NỘI DUNG TĨNH của khung; số, giá, địa chỉ,
 * giờ, SĐT KHÔNG nằm ở đây mà do binding `lib/public-site/bindings/trang-chu.ts` cấp từ repo.
 * Không đọc cờ / env (PS3-CO-03, GGD-KC-05): cờ V3 đọc ở `app/(public)/page.tsx`.
 *
 * Ảnh: chỉ dùng ảnh có sẵn trong `public/pub` (không nhập ảnh từ Figma, không ảnh Figma trong repo).
 */
import "../sections/trang-chu/pub3-trang-chu.css";
import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { TRIAL_SESSION_MINUTES, TRIAL_TEST_MINUTES } from "@/lib/uu-dai";
import { khoiBatDauTrangChu } from "../sections/trang-chu/bat-dau/dinh-nghia";
import { khoiCamKetTrangChu } from "../sections/trang-chu/cam-ket/dinh-nghia";
import { khoiChonKhoaTrangChu } from "../sections/trang-chu/chon-khoa/dinh-nghia";
import { khoiDangKyTrangChu } from "../sections/trang-chu/dang-ky/dinh-nghia";
import { khoiHeroTrangChu } from "../sections/trang-chu/hero/dinh-nghia";
import { khoiHoiDapTrangChu } from "../sections/trang-chu/hoi-dap/dinh-nghia";
import { khoiLoiHuaTrangChu } from "../sections/trang-chu/loi-hua/dinh-nghia";
import { khoiPopupTrangChu } from "../sections/trang-chu/popup/dinh-nghia";
import { khoiRobotTrangChu } from "../sections/trang-chu/robot/dinh-nghia";
import { khoiThiDauTrangChu } from "../sections/trang-chu/thi-dau/dinh-nghia";
import { khoiTrong90PhutTrangChu } from "../sections/trang-chu/trong-90-phut/dinh-nghia";

const HOC_THU = "/lien-he?free-trial=true";

/**
 * Câu nghiệp vụ chỉ có trong Figma, CHƯA thấy V2 hiển thị đúng câu đó ⇒ ẨN, chờ Owner xác nhận (A2, 01/12/2026):
 *  - «giảm học phí cho anh chị em ruột»: V2 chỉ hiện ưu đãi «Gói Anh/Chị/Em» qua `getPromotions` ở /khoa-hoc (components/public/khoa-hoc/trang-danh-sach.tsx:78,284;
 *    dữ liệu tĩnh components/legacy-laptrinhrobot/_data/promotions.ts:80-83) tuỳ chương trình đang bật — không phải câu cố định trên trang chủ.
 *  - «cam kết ghi trong hợp đồng học»: V2 chỉ nói «hợp đồng cam kết hoàn tiền» cho khoá Sata8 (components/public/khoa-hoc/noi-dung-khoa.ts:1600,1698,1707), không cho cam kết chung.
 * GIỮ: «hỗ trợ trả góp» — V2 đang hiển thị cho khoá 48 buổi Sata3–Sata7 (components/public/khoa-hoc/khoa-hoc-thuan.ts:43; noi-dung-khoa.ts:148-149;
 * trang-nhom.tsx:24,41), nên câu được viết đúng phạm vi đó.
 */
const HIEN_UU_DAI_ANH_CHI_EM = false;
const HIEN_CAM_KET_TRONG_HOP_DONG = false;
/** `vt` = khoá vị trí D2 (admin thay ảnh riêng chỗ này, không đụng chỗ khác dùng cùng mã). */
const anh = (id: string, vt: string) => ({ loai: "thiet-ke", id, vt }) as const;

export const trangTrangChu = dinhNghiaTrang({
  key: "trang-chu",
  route: "/",
  zones: {
    main: [
      dung(khoiHeroTrangChu, {
        nhan: "Lớp Robotics cho học sinh lớp 1 đến lớp 8 tại Đà Nẵng",
        tieuDe: ["SATA ROBO –", "ĐÀO TẠO TÀI NĂNG", "CÔNG NGHỆ TƯƠNG LAI"],
        moTa: "Con học theo chương trình và bộ robot ZMROBO, tự lắp và tự lập trình robot của mình. Buổi học thử đầu tiên miễn phí.",
        anh: anh("4e64fe8d1416507464a6f0265d287e76", "trang-chu/hero/anh-chinh"),
        anhAlt: "Vòng chung kết Cuộc thi Sáng tạo Robotics",
        chuThichAnh: "Vòng chung kết Cuộc thi Sáng tạo Robotics",
        // Owner 07/12: ảnh chính căn ĐÁY (học viên nhận giấy khen nằm ở 2/3 dưới ảnh; căn 35% cũ chỉ thấy trần nhà) + 2 ảnh xoay.
        tieuDiemAnh: { pc: "50% 100%", mb: "50% 100%" },
        anhChinhDienThoai: 3,
        anhThem: [
          // Chỉ ảnh đã duyệt cho nhóm «Trang chủ» (lib/pub-anh/vi-tri-dung.ts, [PUB3-ANH-01]); ảnh dọc ⇒ căn vào mặt + robot.
          { anh: anh("115b2c0af08632a373b177181586bc33", "trang-chu/hero/anh-2"), alt: "Học viên cầm robot chuẩn bị chạy thử trên sa bàn", chuThich: "Chạy thử robot trên sa bàn thi đấu", tieuDiem: { pc: "50% 30%", mb: "50% 30%" } },
          { anh: anh("0adb05dbf41a4b9e492350b8a32cbf8a", "trang-chu/hero/anh-3"), alt: "Hai học viên vui mừng nhận chứng nhận", chuThich: "Học viên nhận chứng nhận Cuộc thi Sáng tạo Robotics", tieuDiem: { pc: "50% 25%", mb: "50% 25%" } },
        ],
        hanhDongChinh: { nhan: "Đăng ký học thử", href: HOC_THU },
        hanhDongPhu: { nhan: "Xem các khoá học", href: "/khoa-hoc" },
      }),
      dung(khoiLoiHuaTrangChu, {
        tieuDe: ["MỘT BUỔI.", "MỘT ROBOT", "CHẠY ĐƯỢC."],
        doanDau: "Con đang học rất nhiều môn, nhiều đến mức quá tải. Nhưng thế giới công nghệ thay đổi mỗi ngày — liệu con có bị bỏ lại phía sau nếu không được đầu tư phát triển tư duy công nghệ ngay hôm nay?",
        doanHai: "Mỗi buổi 90 phút, lớp không quá 12 bạn. Con tự lắp, tự lập trình và mang về một robot chạy được. Ba mẹ được ngồi xem cùng con ở buổi học thử.",
        hanhDong: { nhan: "Đăng ký học thử", href: HOC_THU },
        lienKet: { nhan: "Xem một buổi học", href: "#trong-90-phut" },
      }),
      dung(khoiChonKhoaTrangChu, {
        tieuDe: "CON ĐANG HỌC LỚP MẤY?",
        moTa: "Chọn lớp để xem khoá phù hợp, bộ robot con sẽ dùng và học phí.",
        ghiChu: [
          "Mỗi tháng 4 buổi, mỗi học phần 12 buổi.",
          "Khoá 48 buổi hỗ trợ trả góp theo tháng.",
          HIEN_UU_DAI_ANH_CHI_EM ? "Giảm học phí cho anh chị em ruột." : "",
          `Chưa rõ con hợp lớp nào thì buổi học thử có ${TRIAL_TEST_MINUTES} phút kiểm tra đầu vào.`,
        ]
          .filter(Boolean)
          .join(" "),
        hanhDongHocThu: { nhan: "Đăng ký học thử", href: HOC_THU },
        nhanXemChiTiet: "Xem chi tiết khoá",
      }),
      dung(khoiBatDauTrangChu, {
        tieuDe: "BẮT ĐẦU TỪ ĐÂU",
        o: [
          { nhan: "Lớp 1 đến lớp 4", tieuDe: "LẮP RÁP VÀ RA LỆNH", chip: "Bộ Alpha và Beta", href: "/khoa-hoc", anh: anh("a666ac3e1e338d2186c3c7704b0fa511", "trang-chu/bat-dau/lop-1-4"), anhAlt: "Mô hình khủng long của bộ robot Alpha" },
          { nhan: "Lớp 5 đến lớp 8", tieuDe: "AI, CAMERA VÀ THI ĐẤU", chip: "Bộ Intel và Beta", href: "/khoa-hoc", anh: anh("adf64e0aa6eb46054b9ac6dc4bc2d038", "trang-chu/bat-dau/lop-5-8"), anhAlt: "Mô hình xe đua F1 của bộ robot Intel" },
        ],
      }),
      dung(khoiTrong90PhutTrangChu, {
        tieuDe: "TRONG 90 PHÚT",
        moTa: "Hết mỗi học phần 12 buổi, con giới thiệu robot của mình cho ba mẹ.",
        buoc: [
          { ten: "LẮP RÁP", moTa: "Đọc sơ đồ, chọn chi tiết, dựng mô hình.", anh: anh("a666ac3e1e338d2186c3c7704b0fa511", "trang-chu/trong-90-phut/lap-rap"), anhAlt: "Mô hình khủng long của bộ robot Alpha" },
          { ten: "LẬP TRÌNH", moTa: "Giáo viên ngồi cạnh từng bạn.", anh: anh("85fbe2407f3b02e50e40d7e94d1c1bb3", "trang-chu/trong-90-phut/lap-trinh"), anhAlt: "Giáo viên kèm học viên lập trình" },
          { ten: "CHẠY THỬ", moTa: "Sai thì tự tìm lỗi và sửa.", anh: anh("905ff0dd9c6dc83a67626cb74cc37dd2", "trang-chu/trong-90-phut/chay-thu"), anhAlt: "Xe tránh vật cản của bộ robot Beta" },
          { ten: "THUYẾT TRÌNH", moTa: "Giới thiệu robot cho ba mẹ.", anh: anh("0aeacc0ed1538886eb1414e95b12be57", "trang-chu/trong-90-phut/thuyet-trinh"), anhAlt: "Học viên khoe robot trong buổi tổng kết học phần" },
        ],
      }),
      dung(khoiRobotTrangChu, {
        tieuDe: "ROBOT CON SẼ LẮP",
        moTa: "Con học trên ba bộ robot ZMROBO: Alpha, Beta và Intel, mỗi bộ dành cho một độ tuổi. Chọn mô hình con thích để đăng ký buổi lắp thử.",
        nhanLapThu: "Lắp thử",
        hrefLapThu: HOC_THU,
      }),
      dung(khoiThiDauTrangChu, {
        nhan: "Cuộc thi Sáng tạo Robotics TP Đà Nẵng",
        tieuDe: ["HỌC XONG,", "RA SÂN THI ĐẤU"],
        moTa: "Sata Robo cùng Thành Đoàn Đà Nẵng tổ chức cuộc thi. Học viên luyện đề trên RoboSim, phần mềm cuộc thi dùng, rồi chạy thử trên sa bàn thật trước ngày thi.",
        anhLon: anh("3baf3bfe1445c597a9ac1cf30f4ef9b3", "trang-chu/thi-dau/anh-lon"),
        anhLonAlt: "Lễ trao giải Cuộc thi Sáng tạo Robotics TP Đà Nẵng 2026",
        anhNho: [
          { anh: anh("0adb05dbf41a4b9e492350b8a32cbf8a", "trang-chu/thi-dau/chung-nhan-doi"), alt: "Hai học viên vui mừng nhận chứng nhận" },
          { anh: anh("8688393802f9254473968dfd4a65ba7f", "trang-chu/thi-dau/chung-nhan-btc"), alt: "Học viên nhận chứng nhận cùng ban tổ chức" },
        ],
        lienKet: { nhan: "Xem tin về cuộc thi", href: "/tin-tuc" },
      }),
      dung(khoiCamKetTrangChu, {
        nhan: "Sata Robo cam kết với ba mẹ",
        muc: [
          { tieuDe: "HOÀN 100% HỌC PHÍ", moTa: "nếu sau buổi học đầu tiên con không thích." },
          { tieuDe: "LỚP TỐI ĐA 12 HỌC VIÊN", moTa: "để giáo viên kèm được từng bạn." },
          { tieuDe: "HỌC VÀ THI TRÊN MỘT PHẦN MỀM", moTa: "con luyện trên RoboSim, đúng phần mềm của cuộc thi." },
          { tieuDe: "THUYẾT TRÌNH CUỐI MỖI HỌC PHẦN", moTa: "có quay video gửi ba mẹ." },
        ],
        chuThich: HIEN_CAM_KET_TRONG_HOP_DONG ? "Các cam kết này được ghi trong hợp đồng học." : "",
      }),
      dung(khoiHoiDapTrangChu, {
        tieuDe: "BA MẸ THƯỜNG HỎI",
        moiTieuDe: "MUỐN BIẾT CON HỢP LỚP NÀO?",
        moiMoTa: "Buổi học thử có 45 phút kiểm tra đầu vào và 90 phút học 1 kèm 1 cùng giáo viên. Ba mẹ được ngồi xem cùng con.",
        anh: anh("85fbe2407f3b02e50e40d7e94d1c1bb3", "trang-chu/hoi-dap/anh"),
        anhAlt: "Giáo viên hướng dẫn học viên lắp robot",
        hanhDongDatLich: { nhan: "Đặt lịch học thử", href: HOC_THU },
        nhanZalo: "Nhắn Zalo",
      }),
      dung(khoiDangKyTrangChu, {
        tieuDe: "ĐĂNG KÝ HỌC THỬ MIỄN PHÍ",
        moTa: "Ba mẹ để lại số điện thoại, tư vấn viên sẽ gọi lại trong khoảng 30 phút (trong giờ mở cửa) để hẹn lịch học thử.",
        ghiChuGui: "Gửi thông tin nghĩa là ba mẹ đồng ý để Sata Robo gọi điện tư vấn.",
      }),
      dung(khoiPopupTrangChu, {
        hocThu: { tieuDe: "ĐĂNG KÝ HỌC THỬ", moTa: `Buổi học thử miễn phí: ${TRIAL_TEST_MINUTES} phút kiểm tra đầu vào và ${TRIAL_SESSION_MINUTES} phút học 1 kèm 1.` },
        lapThu: { tieuDe: "ĐĂNG KÝ LẮP THỬ", moTaMau: "Con được lắp thử mô hình {moHinh} (bộ {bo}) cùng giáo viên." },
        thanhCong: { tieuDe: "ĐÃ NHẬN ĐĂNG KÝ", moTaMau: "Tư vấn viên sẽ gọi ba mẹ trong khoảng 30 phút ({gio}) để hẹn lịch.", nhanDong: "Đóng" },
        nhanGui: "Gửi đăng ký",
      }),
    ],
  },
});
