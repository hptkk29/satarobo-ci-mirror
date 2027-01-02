import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { HoTro } from "./index";

/** «Hỗ trợ từ chọn vị trí đến khai trương». Chữ đọc từ binding `nhuong-quyen` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhuongQuyenHoTro = dinhNghiaKhoi({
  key: "pub.nhuong-quyen.ho-tro",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["nhuong-quyen"],
  locked: false,
  yeuCau: null,
  Component: HoTro,
});
