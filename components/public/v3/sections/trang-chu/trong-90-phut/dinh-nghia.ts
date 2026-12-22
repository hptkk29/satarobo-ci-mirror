import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { Trong90Phut } from "./index";

export const khoiTrong90PhutTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.trong-buoi-hoc",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tieuDe: z.string().min(1).max(100),
    moTa: z.string().max(300),
    buoc: z
      .array(z.strictObject({ ten: z.string().min(1).max(40), moTa: z.string().min(1).max(160), anh: anhRef, anhAlt: z.string().min(1).max(160) }))
      .min(2)
      .max(6),
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: Trong90Phut,
});
