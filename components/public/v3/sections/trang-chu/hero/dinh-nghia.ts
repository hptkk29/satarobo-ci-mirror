import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { Hero } from "./index";

const hanhDong = z.strictObject({ nhan: z.string().min(1).max(40), href: duongDan });
const anhHero = z.strictObject({
  anh: anhRef,
  anhAlt: z.string().min(1).max(160),
  chuThichAnh: z.string().min(1).max(80),
});

export const heroTrangChuProps = z.strictObject({
  nhan: z.string().min(1).max(120),
  tieuDe: z.array(z.string().min(1).max(40)).min(1).max(4),
  moTa: z.string().min(1).max(300),
  anh: anhRef,
  anhAlt: z.string().min(1).max(160),
  chuThichAnh: z.string().min(1).max(80),
  // Giữ ảnh chính và khoá vị trí cũ; cấu hình một ảnh vẫn hợp lệ.
  anhThem: z.array(anhHero).max(2).optional(),
  hanhDongChinh: hanhDong,
  hanhDongPhu: hanhDong,
});

export type HeroProps = z.infer<typeof heroTrangChuProps>;

export const khoiHeroTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.hero",
  version: 1,
  kind: "SECTION",
  props: heroTrangChuProps,
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: Hero,
});
