import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { HoiDapTrangChu } from "./index";

export const khoiHoiDapTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.hoi-dap",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tieuDe: z.string().min(1).max(100),
    moiTieuDe: z.string().min(1).max(100),
    moiMoTa: z.string().max(300),
    anh: anhRef,
    anhAlt: z.string().min(1).max(160),
    hanhDongDatLich: z.strictObject({ nhan: z.string().min(1).max(40), href: duongDan }),
    nhanZalo: z.string().min(1).max(40),
  }),
  bindings: ["trang-chu.hoi-dap", "trang-chu.co-so"],
  locked: false,
  yeuCau: null,
  Component: HoiDapTrangChu,
});
