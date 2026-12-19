import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { TheoDoi } from "./index";

/** «Không bỏ lỡ tin mới» (Figma 225:273583): ba kênh theo dõi. Liên kết và số điện thoại đọc từ binding `lien-he` (`lib/locations`); props chỉ có chữ thương hiệu. */
export const khoiTinTucTheoDoi = dinhNghiaKhoi({
  key: "pub.tin-tuc.theo-doi",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tieuDe: z.string().min(1).max(60),
    moTa: z.string().max(200),
    nhanTheoDoi: z.string().min(1).max(30),
    ghiChu: z.strictObject({ facebook: z.string().max(120), youtube: z.string().max(120), zalo: z.string().max(120) }),
  }),
  bindings: ["lien-he"],
  locked: false,
  yeuCau: null,
  Component: TheoDoi,
});
