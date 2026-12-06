import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { HoiDap } from "./index";

export const khoiHoiDap = dinhNghiaKhoi({
  key: "pub.chung.hoi-dap",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tieuDe: z.string().min(1).max(100),
    moTa: z.string().max(300).optional(),
    cauHoi: z
      .array(z.strictObject({ hoi: z.string().min(1).max(160), dap: z.string().min(1).max(1200) }))
      .min(1)
      .max(12),
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: HoiDap,
});
