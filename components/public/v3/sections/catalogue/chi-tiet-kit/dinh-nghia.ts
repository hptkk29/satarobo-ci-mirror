import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { ChiTietKit } from "./index";

export const khoiChiTietKit = dinhNghiaKhoi({
  key: "pub.catalogue.chi-tiet-kit",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ duongDan: z.array(z.strictObject({ nhan: z.string().min(1).max(120), href: duongDan.optional() })).min(1).max(5), nhanTuVan: z.string().min(1).max(40), nhanDiem: z.string().min(1).max(40), nhanThongSo: z.string().min(1).max(40) }),
  bindings: ["catalogue.kit"],
  locked: false,
  yeuCau: null,
  Component: ChiTietKit,
});
