import "server-only";

import { SATA_ROBO_PHONE } from "@/lib/locations";
import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { khoiKeuGoi } from "../sections/chung/keu-goi/dinh-nghia";
import {
  khoiGioiThieuCauChuyen,
  khoiGioiThieuCoSo,
  khoiGioiThieuDau,
  khoiGioiThieuDoiNgu,
  khoiGioiThieuGiaTri,
  khoiGioiThieuNgoaiGio,
  khoiGioiThieuTamNhin,
} from "../sections/gioi-thieu/dinh-nghia";

/**
 * Trang `/ve-chung-toi` (PS-v3 B2 · Figma SRD·06, khung 225:272573). Chữ là nội dung thương hiệu của V2 (`app/(public)/ve-chung-toi/noi-dung.tsx`) — chép nguyên văn, không có số liệu bán hàng;
 * hệ thống cơ sở + pháp nhân đọc từ `lib/locations` qua binding `gioi-thieu.co-so`. Ảnh chỉ dùng mã V2 đã dùng cho nhóm «Về chúng tôi» (lưới `[PUB3-GT-03]`);
 * khung «Ảnh thật SataRobo · founder» của Figma = ảnh V2 của từng người. Không chép «Trụ sở» của Figma (hồ sơ BCT) — nhãn «Địa chỉ» như V2.
 */
/** `vt` = khoá vị trí D2 (admin thay ảnh riêng chỗ này, không đụng chỗ khác dùng cùng mã). */
const anh = (id: string, vt: string) => ({ loai: "thiet-ke", id, vt }) as const;

export const trangGioiThieu = dinhNghiaTrang({
  key: "ve-chung-toi",
  route: "/ve-chung-toi",
  zones: {
    main: [
      dung(khoiGioiThieuDau, {
        tieuDe: "KHƠI NGUỒN SÁNG TẠO –\nCHẮP CÁNH TƯƠNG LAI",
        moTa: "Sata Robo là trung tâm đào tạo STEM – Lập trình Robotics & AI cho học sinh lớp 1–8 tại Đà Nẵng, thuộc hệ sinh thái giáo dục SataWorld.",
        anh: anh("817119f3691f9cd172643974d8b5d84c", "ve-chung-toi/dau/anh-chinh"),
        anhAlt: "Ảnh ngày hội tại Sata Robo",
        chuThich: "Ngày hội Sata Robo",
        nutChinh: { nhan: "Đặt buổi học thử 1-1 miễn phí", href: "/lien-he?free-trial=true" },
        nutPhu: { nhan: "Chat Zalo", href: SATA_ROBO_PHONE.zalo },
      }),
      dung(khoiGioiThieuCauChuyen, {
        nhan: "Câu chuyện của chúng tôi",
        tieuDe: "HÀNH TRÌNH KHƠI MẦM SÁNG TẠO CHO THẾ HỆ TRẺ VIỆT NAM",
        trich: "“Trong mỗi đứa trẻ đều có một tiềm năng vô hạn, chỉ chờ được khơi dậy bằng tri thức và trải nghiệm thực tế.”",
        doanDau: "Nhiều học sinh vẫn học trong khuôn khổ lý thuyết khô khan, thiếu môi trường thực hành và sân chơi quốc tế. Sata Robo ra đời để lấp đầy khoảng trống đó:",
        ds: [
          "Chương trình Robotics & công nghệ sinh động, gắn liền với thực tiễn.",
          "Tổ chức cuộc thi từ cấp trường đến quốc tế để con được cọ xát thật.",
          "Rèn tư duy logic, sáng tạo, tinh thần hợp tác và bản lĩnh hội nhập – đúng định hướng STEM.",
        ],
        doanCuoi: "Gieo những hạt mầm trải nghiệm hôm nay, ngày mai sẽ nảy nở một thế hệ trẻ vững vàng hơn, sáng tạo hơn và nhân văn hơn.",
        anh: anh("f71e84fb731737f008e409125c96e7d5", "ve-chung-toi/cau-chuyen/hoi-truong"),
        anhAlt: "Hội trường thi đấu Robotics đông kín học sinh",
        chuThich: "Hội trường thi đấu Robotics",
      }),
      dung(khoiGioiThieuNgoaiGio, {
        tieuDe: "NGOÀI GIỜ HỌC",
        moTa: "Ngày hội, giải thi đấu và những người bạn cùng lớp – một phần của việc học ở Sata Robo.",
        anh: [
          { anh: anh("817119f3691f9cd172643974d8b5d84c", "ve-chung-toi/ngoai-gio/ngay-hoi"), alt: "Ảnh ngày hội tại Sata Robo", chuThich: "Ngày hội" },
          { anh: anh("0e5b07ed475d8ff299cd1364c7d6c4f6", "ve-chung-toi/ngoai-gio/ban-be"), alt: "Ảnh bạn bè tại Sata Robo", chuThich: "Bạn bè" },
          { anh: anh("f71e84fb731737f008e409125c96e7d5", "ve-chung-toi/ngoai-gio/dau-truong"), alt: "Ảnh đấu trường tại Sata Robo", chuThich: "Đấu trường" },
        ],
      }),
      dung(khoiGioiThieuTamNhin, {
        tieuDe: "TẦM NHÌN\nVÀ SỨ MỆNH",
        moTa: "Không chỉ dạy Robotics – Sata Robo xây dựng thế hệ trẻ tự tin, sáng tạo, gắn với sứ mệnh giáo dục quốc gia và tầm nhìn toàn cầu.",
        muc: [
          {
            nhan: "Tầm nhìn",
            noiDung: "Trở thành đơn vị tiên phong trong lĩnh vực Robotics giáo dục, kiến tạo sân chơi quốc tế và nuôi dưỡng thế hệ trẻ Việt Nam trở thành công dân toàn cầu sáng tạo, nhân văn và tự tin hội nhập.",
          },
          {
            nhan: "Sứ mệnh",
            noiDung: "Mang đến các giải pháp học tập, trải nghiệm và thi đấu Robotics hiện đại, gắn liền với thực tiễn – phát triển tư duy, khơi gợi đam mê sáng tạo và xây dựng thế hệ trẻ có trí tuệ, kỹ năng, bản lĩnh hội nhập quốc tế.",
          },
        ],
      }),
      dung(khoiGioiThieuGiaTri, {
        tieuDe: "ĐIỀU CHÚNG TÔI GIỮ VỮNG MỖI NGÀY",
        muc: [
          { ten: "SÁNG TẠO", anh: "Innovation", moTa: "Không ngừng đổi mới phương pháp giáo dục và công nghệ học tập." },
          { ten: "GẮN KẾT", anh: "Connection", moTa: "Xây dựng mối quan hệ bền chặt giữa học sinh, phụ huynh, giáo viên và đối tác giáo dục." },
          { ten: "CHÍNH TRỰC", anh: "Integrity", moTa: "Cam kết minh bạch và trung thực trong mọi hoạt động." },
          { ten: "KỶ LUẬT", anh: "Discipline", moTa: "Rèn luyện tính tự giác và kiên trì trong học tập và làm việc." },
        ],
      }),
      dung(khoiGioiThieuDoiNgu, {
        tieuDe: "NHỮNG NGƯỜI ĐỨNG SAU SATA ROBO",
        loiTrich: "“AI LÀM PHẦN LẶP LẠI.\nCON NGƯỜI LÀM PHẦN TỬ TẾ.”",
        trichDan: "— Ông Hồ Đắc Phúc",
        nguoiChinh: {
          vaiTro: "NHÀ SÁNG LẬP",
          ten: "Ông Hồ Đắc Phúc",
          chucDanh: "Founder SataWorld · Sáng lập & CEO Sata Robo",
          ds: [
            "Founder hệ sinh thái SataWorld: 10 cơ sở Satamath, 2 cơ sở Sata Robo",
            "Cựu thành viên đội Robocon ĐH Bách khoa Đà Nẵng",
            "15 năm vận hành doanh nghiệp, 11 năm ngân hàng",
            "Quản trị doanh nghiệp bằng AI (AI-First)",
          ],
          anh: anh("489df08e34c7798e26f6b4dab7d78f81", "ve-chung-toi/doi-ngu/ho-dac-phuc"),
          anhAlt: "Ông Hồ Đắc Phúc",
        },
        dongSangLap: [
          {
            vaiTro: "ĐỒNG SÁNG LẬP",
            ten: "Ông Phùng Ngọc Lợi",
            chucDanh: "Đồng sáng lập Sata Robo · Sáng lập Satamath",
            ds: [
              "Sáng lập & điều hành Học viện Toán tư duy Quốc tế Satamath",
              "Tiên phong đưa 40+ kỳ thi quốc tế về miền Trung",
              "Tác giả nhiều bộ sách Toán phát triển tư duy",
              "Cố vấn phương pháp học tập cho trẻ 5–15 tuổi",
            ],
            anh: anh("4209a2aaa97e9e1118e16cc04c820955", "ve-chung-toi/doi-ngu/phung-ngoc-loi"),
            anhAlt: "Ông Phùng Ngọc Lợi",
          },
          {
            vaiTro: "ĐỒNG SÁNG LẬP",
            ten: "Ông Nguyễn Khiêm",
            chucDanh: "Đồng sáng lập Sata Robo · Đồng sáng lập SOVA",
            ds: [
              "Giám đốc Chiến lược & Huy động vốn CTCP Công nghệ SOVA",
              "15+ năm kết nối đầu tư & tư vấn tài chính doanh nghiệp",
              "Kiến trúc hệ thống & tự động hoá",
              "Cố vấn M&A, phát triển thương vụ",
            ],
            anh: anh("104fdd55c4c6f6e2e0c60c89f0761366", "ve-chung-toi/doi-ngu/nguyen-khiem"),
            anhAlt: "Ông Nguyễn Khiêm",
          },
        ],
      }),
      dung(khoiGioiThieuCoSo, {}),
      dung(khoiKeuGoi, {
        bienThe: "kem-anh",
        tieuDe: "ĐẾN XEM CON LẮP ROBOT ĐẦU TIÊN",
        moTa: "Buổi học thử 1-1 miễn phí · 45 phút đánh giá + 90 phút thực hành cùng giáo viên.",
        hanhDong: [
          { nhan: "Đặt buổi học thử miễn phí", href: "/lien-he?free-trial=true", kieu: "chinh" },
          { nhan: "Chat Zalo", href: SATA_ROBO_PHONE.zalo, kieu: "phu" },
        ],
        anh: anh("da847c40d631e0b7a535a73c3172ac50", "ve-chung-toi/keu-goi/linh-vat"),
        anhAlt: "Linh vật Sata Robo",
      }),
    ],
  },
});
