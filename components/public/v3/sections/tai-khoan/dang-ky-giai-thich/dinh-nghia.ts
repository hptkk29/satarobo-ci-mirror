import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { DangKyGiaiThich } from "./index";

export const khoiDangKyGiaiThich = dinhNghiaKhoi({
  key: "pub.tai-khoan.dang-ky-giai-thich",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    buoc: z.array(z.strictObject({ tieuDe: z.string().min(1).max(80), moTa: z.string().min(1).max(260) })).min(2).max(5),
    nhanKichHoat: z.string().min(1).max(40),
    hrefKichHoat: duongDan,
    nhanTuVan: z.string().min(1).max(40),
    hrefTuVan: duongDan,
    nhanDangNhap: z.string().min(1).max(80),
    hrefDangNhap: duongDan,
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: DangKyGiaiThich,
});
