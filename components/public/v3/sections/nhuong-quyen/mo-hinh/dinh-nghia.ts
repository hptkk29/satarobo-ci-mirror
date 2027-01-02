import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { MoHinh } from "./index";

/** «Mô hình trung tâm»: năm ảnh phối cảnh cố định (Owner duyệt dùng 02/01/2027). Chữ đọc từ binding `nhuong-quyen` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhuongQuyenMoHinh = dinhNghiaKhoi({
  key: "pub.nhuong-quyen.mo-hinh",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["nhuong-quyen"],
  locked: false,
  yeuCau: null,
  Component: MoHinh,
});
