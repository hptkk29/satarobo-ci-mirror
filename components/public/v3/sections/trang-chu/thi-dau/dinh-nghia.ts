import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { ThiDau } from "./index";

export const khoiThiDauTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.thi-dau",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    nhan: z.string().min(1).max(120),
    tieuDe: z.array(z.string().min(1).max(40)).min(1).max(3),
    moTa: z.string().min(1).max(400),
    anhLon: anhRef,
    anhLonAlt: z.string().min(1).max(160),
    anhNho: z.array(z.strictObject({ anh: anhRef, alt: z.string().min(1).max(160) })).min(1).max(2),
    lienKet: z.strictObject({ nhan: z.string().min(1).max(60), href: duongDan }),
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: ThiDau,
});
