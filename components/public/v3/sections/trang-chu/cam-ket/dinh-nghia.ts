import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { CamKet } from "./index";

export const khoiCamKetTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.cam-ket",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    nhan: z.string().min(1).max(80),
    muc: z.array(z.strictObject({ tieuDe: z.string().min(1).max(60), moTa: z.string().min(1).max(160) })).min(1).max(6),
    chuThich: z.string().max(160),
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: CamKet,
});
