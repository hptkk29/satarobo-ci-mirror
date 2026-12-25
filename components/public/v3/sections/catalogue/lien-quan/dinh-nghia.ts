import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { LienQuan } from "./index";

export const khoiLienQuan = dinhNghiaKhoi({
  key: "pub.catalogue.lien-quan",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(100), loaiTru: z.string().max(120), toiDa: z.number().int().min(1).max(8) }),
  bindings: ["catalogue.danh-sach"],
  locked: false,
  yeuCau: null,
  Component: LienQuan,
});
