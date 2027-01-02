import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { HoiDapNq } from "./index";

/** «Câu hỏi thường gặp»: dùng lại giao diện khối hỏi đáp chung. Chữ đọc từ binding `nhuong-quyen` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhuongQuyenHoiDap = dinhNghiaKhoi({
  key: "pub.nhuong-quyen.hoi-dap",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["nhuong-quyen"],
  locked: false,
  yeuCau: null,
  Component: HoiDapNq,
});
