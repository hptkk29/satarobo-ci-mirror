import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { ThongKe } from "./index";

/** Dải số liệu (Figma 225:275081, «Từ 2015 · 12 cơ sở · …»): MỌI số và chữ do Admin nhập. Nội dung đọc từ binding `nhuong-quyen` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhuongQuyenThongKe = dinhNghiaKhoi({
  key: "pub.nhuong-quyen.thong-ke",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["nhuong-quyen"],
  locked: false,
  yeuCau: null,
  Component: ThongKe,
});
