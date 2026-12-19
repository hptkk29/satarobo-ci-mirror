import "server-only";

import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { khoiTinTucBai } from "../sections/tin-tuc/bai/dinh-nghia";
import { khoiTinTucDau } from "../sections/tin-tuc/dau/dinh-nghia";
import { khoiTinTucLienQuan } from "../sections/tin-tuc/lien-quan/dinh-nghia";
import { khoiTinTucLuoi } from "../sections/tin-tuc/luoi/dinh-nghia";
import { khoiTinTucTheoDoi } from "../sections/tin-tuc/theo-doi/dinh-nghia";

/**
 * Trang `/tin-tuc` và `/tin-tuc/[slug]` (PS-v3 B1 · Figma 225:273398 / 225:273712; tablet 225:276381, mobile 225:277475 / 225:277766).
 * Ảnh chỉ dùng mã đã ghi cho nhóm «Tin tức» trong `lib/pub-anh/vi-tri-dung.ts` (lưới `[PUB3-TT-04]`); ảnh bìa từng bài đến từ DB qua binding.
 * Chữ là nội dung thương hiệu của V2/Figma; bài, chuyên mục, ngày, thời gian đọc đọc từ DB qua binding `tin-tuc`.
 */
const anh = (id: string) => ({ loai: "thiet-ke", id }) as const;
/** D2 (Owner 05/12 mục 3): ảnh minh hoạ trong trang bài — mỗi chỗ một vị trí thay riêng. Ảnh tác giả = logo (khung chung, CỐ Ý dùng chung). */
const anhVt = (id: string, vt: string) => ({ loai: "thiet-ke", id, vt }) as const;

export const trangTinTuc = dinhNghiaTrang({
  key: "tin-tuc",
  route: "/tin-tuc",
  zones: {
    main: [
      dung(khoiTinTucDau, {
        tieuDe: "TIN TỨC",
        moTa: "Sự kiện, khoá học mới, ưu đãi và thông tin Cuộc thi Robotics – cùng những bài viết giúp ba mẹ đồng hành với con học STEM.",
        nhanTatCa: "Tất cả",
        nhanNhom: "Lọc theo chuyên mục",
      }),
      dung(khoiTinTucLuoi, { tieuDe: "Bài viết mới nhất", nhanXemThem: "Xem thêm bài viết", nhanThuGon: "Thu gọn", rong: "Chưa có bài viết nào. Ba mẹ quay lại sau nhé!" }),
      dung(khoiTinTucTheoDoi, {
        tieuDe: "KHÔNG BỎ LỠ TIN MỚI",
        moTa: "Lịch khai giảng, ưu đãi và kết quả thi đấu mới nhất từ Sata Robo.",
        nhanTheoDoi: "Theo dõi",
        ghiChu: { facebook: "Ảnh lớp học, lịch khai giảng, sự kiện", youtube: "Video thuyết trình, giải đề RoboSim", zalo: "Nhận tin ưu đãi và lịch học thử" },
      }),
    ],
  },
});

/** Trang chi tiết một bài — chữ và số liệu của bài đều từ binding `tin-tuc.chi-tiet`; props chỉ có chữ thương hiệu và ảnh minh hoạ. */
export const trangChiTietTinTuc = dinhNghiaTrang({
  key: "tin-tuc.chi-tiet",
  route: "/tin-tuc/[slug]",
  zones: {
    main: [
      dung(khoiTinTucBai, {
        tacGia: "Ban Truyền thông Sata Robo",
        gioiThieuTacGia: "Cập nhật sự kiện, khoá học và câu chuyện học viên tại Sata Robo.",
        anhTacGia: anh("7f3174f1b3c85f9cd78c9295c2624fe4"),
        mucLuc: "MỤC LỤC",
        ctaBai: {
          tieuDe: "Muốn con thử học Robotics?",
          moTa: "Buổi học thử 1-1 miễn phí – giáo viên đánh giá và gợi ý lộ trình phù hợp với con.",
          nut: "Đặt buổi học thử",
          anh: anhVt("21be53cabd4ac017cdbde87433593cfb", "tin-tuc/bai/cta-giua-bai"),
        },
        ctaBen: { tieuDe: "Học thử 1-1 miễn phí", moTa: "Con tự lắp 1 robot và cho nó chạy.", nut: "Đăng ký", anh: anhVt("214f70bfc7cb9a92126b0a2e6207c48a", "tin-tuc/bai/cta-cot-ben") },
      }),
      dung(khoiTinTucLienQuan, { tieuDe: "BÀI VIẾT LIÊN QUAN" }),
    ],
  },
});
