import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { QuanTri } from "./index";

/** «Hệ thống quản trị»: các module cơ sở nhận nhượng quyền được dùng. Chữ đọc từ binding `nhuong-quyen` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhuongQuyenQuanTri = dinhNghiaKhoi({
  key: "pub.nhuong-quyen.quan-tri",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["nhuong-quyen"],
  locked: false,
  yeuCau: null,
  Component: QuanTri,
});
