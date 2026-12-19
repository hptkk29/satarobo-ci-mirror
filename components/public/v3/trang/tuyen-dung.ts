import "server-only";

import { SATA_ROBO_CONTACT } from "@/lib/locations";
import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { khoiKeuGoi } from "../sections/chung/keu-goi/dinh-nghia";
import { khoiTuyenDungChiTiet } from "../sections/tuyen-dung/chi-tiet/dinh-nghia";
import { khoiTuyenDungDanhSach } from "../sections/tuyen-dung/danh-sach/dinh-nghia";
import { khoiTuyenDungDiemNoiBat } from "../sections/tuyen-dung/diem-noi-bat/dinh-nghia";
import { khoiTuyenDungHero } from "../sections/tuyen-dung/hero/dinh-nghia";
import { khoiTuyenDungMotNgay } from "../sections/tuyen-dung/mot-ngay/dinh-nghia";

/**
 * Trang `/tuyen-dung` và `/tuyen-dung/[slug]` (PS-v3 B1 · Figma 225:274062 / 225:274539). Ảnh chỉ dùng mã đã ghi cho nhóm «Tuyển dụng» trong `lib/pub-anh/vi-tri-dung.ts` (lưới `[PUB3-TD-03]`).
 * Chữ là nội dung thương hiệu của V2/Figma (không phải dữ liệu giả); số liệu (vị trí, lương, hạn nộp) đọc từ DB qua binding.
 */
const EMAIL = SATA_ROBO_CONTACT.emails.recruitment;
const anh = (id: string) => ({ loai: "thiet-ke", id }) as const;
/** D2: ảnh của trang danh sách mang khoá vị trí (`lib/pub-anh/vi-tri.ts` › VI_TRI_CAU_HINH, [PAV-05] canh khớp) ⇒ admin thay riêng từng chỗ. */
const anhVt = (id: string, vt: string) => ({ loai: "thiet-ke", id, vt }) as const;

export const trangTuyenDung = dinhNghiaTrang({
  key: "tuyen-dung",
  route: "/tuyen-dung",
  zones: {
    main: [
      dung(khoiTuyenDungHero, {
        tieuDe: "GIA NHẬP\nSATA ROBO",
        moTa: "Cùng xây dựng tương lai giáo dục Robotics tại Việt Nam – nơi đam mê công nghệ và giáo dục gặp nhau.",
        anh: [
          { anh: anhVt("85fbe2407f3b02e50e40d7e94d1c1bb3", "tuyen-dung/dau/mot-buoi-hoc"), alt: "Giáo viên kèm học viên", chuThich: "Một buổi học tại Sata Robo" },
          { anh: anhVt("13da897c33250d37f7f5ee9047ef2b1b", "tuyen-dung/dau/phong-lab"), alt: "Phòng Lab Robotics" },
          { anh: anhVt("115b2c0af08632a373b177181586bc33", "tuyen-dung/dau/chuan-bi-kit"), alt: "Chuẩn bị thi đấu", chuThich: "Chuẩn bị bộ kit trước giờ học" },
        ],
      }),
      dung(khoiTuyenDungDiemNoiBat, {
        bienThe: "hang",
        tieuDe: "LÀM VIỆC\nỞ ĐÂY THẾ NÀO?",
        muc: [
          { tieuDe: "VĂN HOÁ TÍCH CỰC", moTa: "Team trẻ, năng động, học hỏi liên tục." },
          { tieuDe: "LƯƠNG CẠNH TRANH", moTa: "Lương cứng + thưởng KPI + lương tháng 13." },
          { tieuDe: "ĐÀO TẠO BÀI BẢN", moTa: "Mentor 1-1 và ngân sách cho học liệu." },
          { tieuDe: "LỘ TRÌNH THĂNG TIẾN", moTa: "Đánh giá năng lực rõ ràng, minh bạch." },
        ],
      }),
      dung(khoiTuyenDungDanhSach, { tieuDe: "VỊ TRÍ ĐANG TUYỂN", cvChuDong: "Không thấy vị trí phù hợp? Gửi CV chủ động" }),
      dung(khoiTuyenDungDiemNoiBat, {
        bienThe: "buoc",
        tieuDe: "CÁCH ỨNG TUYỂN",
        muc: [
          { tieuDe: "Chọn vị trí và nộp hồ sơ", moTa: `Gửi CV về ${EMAIL} (qua nút trên từng vị trí hoặc gửi chủ động).` },
          { tieuDe: "Nhân sự xem hồ sơ", moTa: "Bộ phận Nhân sự liên hệ khi hồ sơ phù hợp." },
          { tieuDe: "Phỏng vấn và dạy thử", moTa: "Trao đổi trực tiếp tại cơ sở; vị trí giáo viên có thêm buổi dạy thử." },
        ],
      }),
      dung(khoiTuyenDungMotNgay, {
        tieuDe: "MỘT NGÀY Ở SATA ROBO",
        moTa: "Nơi đam mê công nghệ gặp giáo dục: chuẩn bị bộ kit, đứng lớp, cùng học viên ra sân thi đấu.",
        anh: [
          { anh: anhVt("029a284702854cdb0fb142cbce5bc3fb", "tuyen-dung/mot-ngay/lap-robot"), alt: "Lớp học Robotics", chuThich: "Lắp robot cùng học viên" },
          { anh: anhVt("8fc7aaf0088b11dee2ad657e3688f291", "tuyen-dung/mot-ngay/chay-thu"), alt: "Cùng lập trình", chuThich: "Chạy thử trên sa bàn" },
          { anh: anhVt("13da897c33250d37f7f5ee9047ef2b1b", "tuyen-dung/mot-ngay/phong-lab"), alt: "Phòng Lab" },
        ],
      }),
      dung(khoiKeuGoi, {
        bienThe: "gon",
        tieuDe: "Sẵn sàng đồng hành cùng những kỹ sư nhí?",
        moTa: `Gửi CV về ${EMAIL} – chúng tôi phản hồi khi có vị trí phù hợp.`,
        hanhDong: [{ nhan: "Gửi CV ngay", href: `mailto:${EMAIL}`, kieu: "chinh" }],
      }),
    ],
  },
});

/** Trang chi tiết một vị trí — chữ và số liệu đều từ binding `tuyen-dung.chi-tiet`; props chỉ có ảnh minh hoạ. */
export const trangChiTietTuyenDung = dinhNghiaTrang({
  key: "tuyen-dung.chi-tiet",
  route: "/tuyen-dung/[slug]",
  zones: { main: [dung(khoiTuyenDungChiTiet, { anh: anh("85fbe2407f3b02e50e40d7e94d1c1bb3"), anhAlt: "Giáo viên hướng dẫn học viên lắp robot" })] },
});
