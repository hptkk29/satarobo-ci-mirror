import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { Hero } from "./index";

/** Đầu trang `/nhuong-quyen` (Figma 225:275081): đường dẫn · nhãn · h1 · câu dẫn · hai nút · ảnh robot/thiết bị. Chưa có nội dung từ Admin ⇒ trạng thái rỗng trung tính (tên trang + «đang cập nhật»). Nội dung đọc từ binding `nhuong-quyen` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhuongQuyenHero = dinhNghiaKhoi({
  key: "pub.nhuong-quyen.hero",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tenTrang: z.string().min(1).max(60), anh: anhRef, anhAlt: z.string().min(1).max(160) }),
  bindings: ["nhuong-quyen"],
  locked: false,
  yeuCau: null,
  Component: Hero,
});
