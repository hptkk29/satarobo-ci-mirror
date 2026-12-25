import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { HocThuBai } from "./index";

export const khoiHocThuBai = dinhNghiaKhoi({
  key: "pub.catalogue.hoc-thu-bai",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    nhanVeKhoa: z.string().min(1).max(40),
    nhanTuVan: z.string().min(1).max(40),
    thongBaoVideo: z.string().min(1).max(200),
    thongBaoLoi: z.string().min(1).max(160),
    nhanSauKhiMua: z.string().min(1).max(40),
  }),
  bindings: ["catalogue.chi-tiet", "catalogue.hoc-thu"],
  locked: false,
  yeuCau: null,
  Component: HocThuBai,
});
