import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { TraoDoi } from "./index";

/** «Trao đổi với Sata Robo» (Figma): lời mời liên hệ + hai nút. Chữ và liên kết do Admin nhập. Nội dung đọc từ binding `nha-dau-tu` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhaDauTuTraoDoi = dinhNghiaKhoi({
  key: "pub.nha-dau-tu.trao-doi",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["nha-dau-tu"],
  locked: false,
  yeuCau: null,
  Component: TraoDoi,
});
