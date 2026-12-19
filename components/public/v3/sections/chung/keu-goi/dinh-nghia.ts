import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../truong";
import { KeuGoi } from "./index";

export const khoiKeuGoi = dinhNghiaKhoi({
  key: "pub.chung.keu-goi",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    bienThe: z.enum(["gon", "kem-anh"]),
    tieuDe: z.string().min(1).max(100),
    moTa: z.string().max(300).optional(),
    hanhDong: z
      .array(z.strictObject({ nhan: z.string().min(1).max(40), href: duongDan, kieu: z.enum(["chinh", "phu"]) }))
      .min(1)
      .max(2)
      .refine((ds) => ds.filter((h) => h.kieu === "chinh").length <= 1, "Chỉ một hành động chính"),
    anh: anhRef.optional(),
    anhAlt: z.string().min(1).max(160).optional(),
    ghiChu: z.string().max(160).optional(),
  })
  .superRefine((p, ctx) => {
    if (p.bienThe === "kem-anh") {
      if (!p.anh) ctx.addIssue({ code: "custom", message: "Biến thể kem-anh bắt buộc có ảnh", path: ["anh"] });
      else if (!p.anhAlt) ctx.addIssue({ code: "custom", message: "Có ảnh thì bắt buộc anhAlt (WCAG 1.1.1)", path: ["anhAlt"] });
    } else if (p.anh || p.anhAlt) {
      ctx.addIssue({ code: "custom", message: "Biến thể gon không nhận ảnh", path: [p.anh ? "anh" : "anhAlt"] });
    }
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: KeuGoi,
});
