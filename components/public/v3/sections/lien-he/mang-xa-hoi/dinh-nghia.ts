import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { MangXaHoi } from "./index";

/** «Kết nối với Sata Robo» (Figma 225:273285): tiêu đề + hai nút mạng xã hội. Liên kết đọc từ binding `lien-he` (`lib/locations`). */
export const khoiLienHeMangXaHoi = dinhNghiaKhoi({
  key: "pub.lien-he.mang-xa-hoi",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(100), moTa: z.string().max(200) }),
  bindings: ["lien-he"],
  locked: false,
  yeuCau: null,
  Component: MangXaHoi,
});
