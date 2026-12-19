import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { LoTrinh } from "./index";

/** «Lộ trình từ ký đến khai trương»: các bước do Admin nhập. Nội dung đọc từ binding `nhuong-quyen` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhuongQuyenLoTrinh = dinhNghiaKhoi({
  key: "pub.nhuong-quyen.lo-trinh",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["nhuong-quyen"],
  locked: false,
  yeuCau: null,
  Component: LoTrinh,
});
