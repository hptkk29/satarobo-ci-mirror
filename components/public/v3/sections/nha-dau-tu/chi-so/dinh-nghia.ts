import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { ChiSo } from "./index";

/** «Bảng chỉ số quyết định» (Figma 225:275601 + mở bảng 225:282561): chỉ số, giá trị, nguồn, trạng thái xác minh. Chỉ hiển thị số Admin nhập; chưa công bố ⇒ ghi «Chưa công bố», KHÔNG ước tính. Nội dung đọc từ binding `nha-dau-tu` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhaDauTuChiSo = dinhNghiaKhoi({
  key: "pub.nha-dau-tu.chi-so",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["nha-dau-tu"],
  locked: false,
  yeuCau: null,
  Component: ChiSo,
});
