import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { LienQuan } from "./index";

/** «Bài viết liên quan» cuối trang chi tiết (Figma 225:273712): tối đa 3 bài cùng chuyên mục, đọc từ binding `tin-tuc.chi-tiet`. Không có bài liên quan ⇒ không vẽ gì. */
export const khoiTinTucLienQuan = dinhNghiaKhoi({
  key: "pub.tin-tuc.lien-quan",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(80) }),
  bindings: ["tin-tuc.chi-tiet"],
  locked: false,
  yeuCau: null,
  Component: LienQuan,
});
