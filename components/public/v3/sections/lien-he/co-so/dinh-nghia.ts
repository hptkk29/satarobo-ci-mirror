import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { CoSo } from "./index";

/** «Tìm cơ sở gần nhà» (Figma 225:273185): thẻ chọn cơ sở (không JS) + chi tiết từng cơ sở. Danh sách cơ sở, giờ, địa chỉ đọc từ binding `lien-he`. */
export const khoiLienHeCoSo = dinhNghiaKhoi({
  key: "pub.lien-he.co-so",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(100), anh: anhRef, anhAlt: z.string().min(1).max(160) }),
  bindings: ["lien-he"],
  locked: false,
  yeuCau: null,
  Component: CoSo,
});
