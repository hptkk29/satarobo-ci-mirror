import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { Luoi } from "./index";

/** Lưới bài `/tin-tuc` (Figma 225:273489 bài nổi bật + 225:273507 lưới): bài đầu = bài nổi bật, sau đó nhịp «một thẻ lớn + ba thẻ ngang» đảo bên. Bài đọc từ binding. */
export const khoiTinTucLuoi = dinhNghiaKhoi({
  key: "pub.tin-tuc.luoi",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(80), nhanXemThem: z.string().min(1).max(40), nhanThuGon: z.string().min(1).max(40), rong: z.string().min(1).max(200) }),
  bindings: ["tin-tuc.danh-sach"],
  locked: false,
  yeuCau: null,
  Component: Luoi,
});
