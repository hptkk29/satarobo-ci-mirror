import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { CoHoi } from "./index";

/** «Vì sao là thời điểm này?» (Figma): tiêu đề + các lý do có nguồn trích dẫn. Chữ do Admin nhập. Nội dung đọc từ binding `nhuong-quyen` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhuongQuyenCoHoi = dinhNghiaKhoi({
  key: "pub.nhuong-quyen.co-hoi",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["nhuong-quyen"],
  locked: false,
  yeuCau: null,
  Component: CoHoi,
});
