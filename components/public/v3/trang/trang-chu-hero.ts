/**
 * Cấu hình GỐC của hero trang chủ (tách khỏi `trang-chu.ts` ngày 10/12 để trang admin `/site-content/hero` đọc được mà không kéo CSS /
 * khối của trang công khai). Admin xuất bản cấu hình riêng thì khối hero ghép lên đây (`sections/trang-chu/hero/ap-cau-hinh.ts`);
 * chưa xuất bản / gỡ về gốc ⇒ trang dùng đúng giá trị này. Mã ảnh chỉ khai ở ĐÂY ⇒ [PUB3-ANH-01] soát được.
 * Không đọc cờ / env.
 */
import type { HeroProps } from "../sections/trang-chu/hero/kieu";

const HOC_THU = "/lien-he?free-trial=true";
/** `vt` = khoá vị trí D2 (admin thay ảnh riêng chỗ này, không đụng chỗ khác dùng cùng mã). */
const anh = (id: string, vt: string) => ({ loai: "thiet-ke", id, vt }) as const;

export const HERO_TRANG_CHU_GOC: HeroProps = {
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
};
