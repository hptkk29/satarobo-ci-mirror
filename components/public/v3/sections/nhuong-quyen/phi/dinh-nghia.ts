import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { Phi } from "./index";

/** Bảng chính sách phí theo gói (Figma 225:275081 + gói 225:282327): CHỈ hiển thị số Admin nhập — không tự tính, không máy tính phí (chạm tiền). Nội dung đọc từ binding `nhuong-quyen` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhuongQuyenPhi = dinhNghiaKhoi({
  key: "pub.nhuong-quyen.phi",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ nhanCotDau: z.string().min(1).max(40) }),
  bindings: ["nhuong-quyen"],
  locked: false,
  yeuCau: null,
  Component: Phi,
});
