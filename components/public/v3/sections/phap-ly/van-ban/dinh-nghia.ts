import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { VanBan } from "./index";

/** Một văn bản pháp lý (`/chinh-sach-*`, `/dieu-khoan-su-dung`, …). Props chỉ mang tiêu đề; chữ pháp lý đi qua binding `phap-ly.van-ban`. `locked`: khối pháp lý (hồ sơ BCT). */
export const khoiVanBanPhapLy = dinhNghiaKhoi({
  key: "pub.phap-ly.van-ban",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(160) }),
  bindings: ["phap-ly.van-ban"],
  locked: true,
  yeuCau: null,
  Component: VanBan,
});
