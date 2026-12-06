import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { SoLieuTinh } from "./index";

/** Bảng số liệu theo tỉnh/thành (Figma): cột và dòng do Admin nhập, nguồn + ghi chú dưới bảng. Nội dung đọc từ binding `nhuong-quyen` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhuongQuyenSoLieuTinh = dinhNghiaKhoi({
  key: "pub.nhuong-quyen.so-lieu-tinh",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["nhuong-quyen"],
  locked: false,
  yeuCau: null,
  Component: SoLieuTinh,
});
