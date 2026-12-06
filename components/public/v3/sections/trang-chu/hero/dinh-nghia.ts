import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { Hero } from "./index";

const hanhDong = z.strictObject({ nhan: z.string().min(1).max(40), href: duongDan });

export const khoiHeroTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.hero",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    nhan: z.string().min(1).max(120),
    tieuDe: z.array(z.string().min(1).max(40)).min(1).max(4),
    moTa: z.string().min(1).max(300),
    anh: anhRef,
    anhAlt: z.string().min(1).max(160),
    chuThichAnh: z.string().min(1).max(80),
    hanhDongChinh: hanhDong,
    hanhDongPhu: hanhDong,
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: Hero,
});
