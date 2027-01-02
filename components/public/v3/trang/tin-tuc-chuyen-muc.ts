import "server-only";

import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { khoiTinTucChuyenMuc } from "../sections/tin-tuc/chuyen-muc/dinh-nghia";

/**
 * Trang chuyên mục `/tin-tuc/category/[slug]` và trang thẻ `/tin-tuc/tag/[slug]` (PS-v3 B3 · Figma SRD·06 «Tin tức»: dùng lại masthead + lưới thẻ của 225:273398).
 * Hai trang cùng một khối; chữ riêng (tên chuyên mục / thẻ, số bài) đến từ binding `tin-tuc.chuyen-muc`. Không có ảnh viết tay: ảnh bìa từng bài đến từ DB.
 */
const props = {
  nhanTrangChu: "Trang chủ",
  nhanTinTuc: "Tin tức",
  rongPhu: "Ba mẹ quay lại sau nhé!",
  nhanPhanTrang: "Phân trang",
  nhanTrangTruoc: "Trang trước",
  nhanTrangSau: "Trang sau",
} as const;

export const trangTinTucChuyenMuc = dinhNghiaTrang({
  key: "tin-tuc.category",
  route: "/tin-tuc/category/[slug]",
  zones: { main: [dung(khoiTinTucChuyenMuc, props)] },
});

export const trangTinTucThe = dinhNghiaTrang({
  key: "tin-tuc.tag",
  route: "/tin-tuc/tag/[slug]",
  zones: { main: [dung(khoiTinTucChuyenMuc, props)] },
});
