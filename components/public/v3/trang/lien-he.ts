import "server-only";

import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { khoiLienHeCoSo } from "../sections/lien-he/co-so/dinh-nghia";
import { khoiLienHeDau } from "../sections/lien-he/dau/dinh-nghia";
import { khoiLienHeMangXaHoi } from "../sections/lien-he/mang-xa-hoi/dinh-nghia";

/**
 * Trang `/lien-he` (PS-v3 B1 · Figma 225:273023 máy tính / 225:277108 điện thoại). Ảnh cơ sở: robot/thiết bị đã ghi cho nhóm «Liên hệ» (thay ảnh lớp học có trẻ em của Figma — Owner 01/12).
 * Chữ là nội dung thương hiệu theo Figma; số điện thoại, email, cơ sở, giờ mở cửa, mạng xã hội đọc từ `lib/locations` qua binding `lien-he`.
 */
export const trangLienHe = dinhNghiaTrang({
  key: "lien-he",
  route: "/lien-he",
  zones: {
    main: [
      dung(khoiLienHeDau, {
        tieuDe: "BA MẸ CẦN TƯ VẤN?\nSATA ROBO GỌI LẠI NGAY",
        dan: "Chọn cách liên hệ thuận tiện nhất cho ba mẹ.",
        ghiChuZalo: "Nhanh nhất – tư vấn và đặt lịch học thử",
        ghiChuEmail: "Hợp tác, hoá đơn, góp ý",
        form: { tieuDe: "ĐẶT BUỔI HỌC THỬ 1-1", thanhCongTieuDe: "Cảm ơn ba mẹ!", nhanGuiThem: "Gửi thêm một bé khác" },
      }),
      dung(khoiLienHeCoSo, { tieuDe: "TÌM CƠ SỞ GẦN NHÀ", anh: { loai: "thiet-ke", id: "ae64602080af6eeebb18341c8404c4e4", vt: "lien-he/co-so/anh" }, anhAlt: "Linh vật robot Sata Robo" }),
      dung(khoiLienHeMangXaHoi, { tieuDe: "KẾT NỐI VỚI SATA ROBO", moTa: "Theo dõi để nhận lịch khai giảng, ưu đãi và kết quả thi đấu." }),
    ],
  },
});
