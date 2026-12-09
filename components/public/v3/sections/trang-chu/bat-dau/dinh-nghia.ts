import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { BatDau } from "./index";

export const khoiBatDauTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.bat-dau",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tieuDe: z.string().min(1).max(100),
    o: z
      .array(
        z.strictObject({
          nhan: z.string().min(1).max(60),
          tieuDe: z.string().min(1).max(60),
          chip: z.string().min(1).max(60),
          href: duongDan,
          anh: anhRef,
          anhAlt: z.string().min(1).max(160),
        }),
      )
      .min(1)
      .max(4),
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: BatDau,
});
