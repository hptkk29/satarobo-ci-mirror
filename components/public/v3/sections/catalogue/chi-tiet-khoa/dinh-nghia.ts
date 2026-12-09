import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { ChiTietKhoa } from "./index";

export const khoiChiTietKhoa = dinhNghiaKhoi({
  key: "pub.catalogue.chi-tiet-khoa",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ duongDan: z.array(z.strictObject({ nhan: z.string().min(1).max(120), href: duongDan.optional() })).min(1).max(5), nhanTuVan: z.string().min(1).max(40), nhanHocThu: z.string().min(1).max(40), nhanDemBai: z.string().min(1).max(20), nhanKhongGia: z.string().min(1).max(40), coGioHang: z.boolean(), nhanThemGio: z.string().min(1).max(40) }),
  bindings: ["catalogue.chi-tiet"],
  locked: false,
  yeuCau: null,
  Component: ChiTietKhoa,
});
