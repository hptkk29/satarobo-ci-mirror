import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { LoiHua } from "./index";

const hanhDong = z.strictObject({ nhan: z.string().min(1).max(40), href: duongDan });

export const khoiLoiHuaTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.loi-hua",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tieuDe: z.array(z.string().min(1).max(40)).min(1).max(4),
    doanDau: z.string().min(1).max(400),
    doanHai: z.string().min(1).max(400),
    hanhDong,
    lienKet: hanhDong,
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: LoiHua,
});
