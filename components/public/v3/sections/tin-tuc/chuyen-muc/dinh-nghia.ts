import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { ChuyenMuc } from "./index";

/**
 * Trang chuyên mục / thẻ của tin tức (`/tin-tuc/category/[slug]`, `/tin-tuc/tag/[slug]`): đường dẫn · nhãn + tiêu đề + câu dẫn · lưới bài (thẻ dùng lại của `/tin-tuc`) · phân trang `?page=`.
 * Chữ riêng của từng trang (tên chuyên mục / thẻ, số bài, câu khi rỗng) đến từ binding `tin-tuc.chuyen-muc`; props chỉ giữ chữ thương hiệu của phần điều hướng.
 */
export const khoiTinTucChuyenMuc = dinhNghiaKhoi({
  key: "pub.tin-tuc.chuyen-muc",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    nhanTrangChu: z.string().min(1).max(40),
    nhanTinTuc: z.string().min(1).max(40),
    rongPhu: z.string().min(1).max(120),
    nhanPhanTrang: z.string().min(1).max(40),
    nhanTrangTruoc: z.string().min(1).max(40),
    nhanTrangSau: z.string().min(1).max(40),
  }),
  bindings: ["tin-tuc.chuyen-muc"],
  locked: false,
  yeuCau: null,
  Component: ChuyenMuc,
});
