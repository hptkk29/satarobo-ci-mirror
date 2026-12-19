import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { KhoiThanhToanChuaMo } from "./index";

export const khoiThanhToanChuaMo = dinhNghiaKhoi({
  key: "pub.thuong-mai.thanh-toan-chua-mo",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ hrefTuVan: duongDan, hrefGio: duongDan.optional() }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: KhoiThanhToanChuaMo,
});
