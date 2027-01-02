import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { KhoiGioHang } from "./index";

export const khoiGioHang = dinhNghiaKhoi({
  key: "pub.thuong-mai.gio-hang",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ coThanhToan: z.boolean(), hrefThanhToan: duongDan, hrefTuVan: duongDan }),
  bindings: ["thuong-mai.bang-gia"],
  locked: false,
  yeuCau: null,
  Component: KhoiGioHang,
});
