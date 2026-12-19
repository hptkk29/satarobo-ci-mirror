import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan, lienKet } from "../truong";
import { LuoiThe } from "./index";

export const khoiLuoiThe = dinhNghiaKhoi({
  key: "pub.chung.luoi-the",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tieuDe: z.string().min(1).max(120),
    lienKet: lienKet.optional(),
    the: z
      .array(
        z.strictObject({
          href: duongDan,
          tieuDe: z.string().min(1).max(100),
          moTa: z.string().max(240).optional(),
          nhan: z.string().max(60).optional(),
          anh: anhRef.optional(),
          anhAlt: z.string().min(1).max(160).optional(),
          gia: z.string().max(40).optional(),
          giaPhu: z.string().max(40).optional(),
        })
        .refine((t) => !t.anh || !!t.anhAlt, { message: "Thẻ có ảnh thì bắt buộc anhAlt (WCAG 1.1.1)", path: ["anhAlt"] }),
      )
      .min(1)
      .max(6),
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: LuoiThe,
});
