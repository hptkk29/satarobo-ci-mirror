import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { Dau } from "./index";

/** Đầu trang `/tin-tuc` (Figma 225:273461): đường dẫn · «TIN TỨC» · câu dẫn · tab chuyên mục (lọc bằng CSS, không JS). Chuyên mục có bài đọc từ binding. */
export const khoiTinTucDau = dinhNghiaKhoi({
  key: "pub.tin-tuc.dau",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(60), moTa: z.string().max(300), nhanTatCa: z.string().min(1).max(40), nhanNhom: z.string().min(1).max(60) }),
  bindings: ["tin-tuc.danh-sach"],
  locked: false,
  yeuCau: null,
  Component: Dau,
});
