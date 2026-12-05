import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { DanhSachCatalogue } from "./index";

export const khoiDanhSachCatalogue = dinhNghiaKhoi({
  key: "pub.catalogue.danh-sach",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    nhanDonVi: z.string().min(1).max(20),
    coBoLoc: z.boolean(),
    thongBaoLoi: z.string().min(1).max(160),
    thongBaoTrong: z.string().min(1).max(160),
    hrefThuLai: duongDan,
  }),
  bindings: ["catalogue.danh-sach"],
  locked: false,
  yeuCau: null,
  Component: DanhSachCatalogue,
});
