import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { KhoiDatDon } from "./index";

/** Thanh toán THẬT — bước «Thông tin» (Owner 13/12/2026 mở mua khoá online). Bảng giá đọc ở server; đơn tạo qua Server Action. */
export const khoiDatDon = dinhNghiaKhoi({
  key: "pub.thuong-mai.dat-don",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ hrefGio: duongDan, hrefTuVan: duongDan, hrefDieuKhoan: duongDan }),
  bindings: ["thuong-mai.bang-gia"],
  locked: false,
  yeuCau: null,
  Component: KhoiDatDon,
});
