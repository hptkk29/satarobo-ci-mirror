import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { DangKy } from "./index";

/** «Nhận hồ sơ hợp tác» (Figma 225:275081 + form lỗi 225:282424 / thành công 225:282534): chữ giới thiệu do Admin nhập; form gửi `POST /api/leads` với nguồn `nhuong-quyen`. Chưa có chữ từ Admin ⇒ chỉ tiêu đề trung tính. Nội dung đọc từ binding `nhuong-quyen` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhuongQuyenDangKy = dinhNghiaKhoi({
  key: "pub.nhuong-quyen.dang-ky",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDeMacDinh: z.string().min(1).max(100) }),
  bindings: ["nhuong-quyen"],
  locked: false,
  yeuCau: null,
  Component: DangKy,
});
