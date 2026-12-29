import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { Hero } from "./index";

/** Đầu trang `/nha-dau-tu` (Figma 225:275601): đường dẫn · nhãn · h1 · câu dẫn · ảnh robot/thiết bị (thay ảnh trẻ em của Figma — Owner 01/12). Chưa có nội dung từ Admin ⇒ trạng thái rỗng trung tính. Nội dung đọc từ binding `nha-dau-tu` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhaDauTuHero = dinhNghiaKhoi({
  key: "pub.nha-dau-tu.hero",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tenTrang: z.string().min(1).max(60), anh: anhRef, anhAlt: z.string().min(1).max(160) }),
  bindings: ["nha-dau-tu"],
  locked: false,
  yeuCau: null,
  Component: Hero,
});
