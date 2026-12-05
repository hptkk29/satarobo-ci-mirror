import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../truong";
import { DauTrang } from "./index";

export const khoiDauTrang = dinhNghiaKhoi({
  key: "pub.chung.dau-trang",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    duongDan: z.array(z.strictObject({ nhan: z.string().min(1).max(80), href: duongDan.optional() })).min(1).max(5),
    nhanNho: z.string().max(60).optional(),
    tieuDe: z.string().min(1).max(120),
    moTa: z.string().max(400).optional(),
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: DauTrang,
});
