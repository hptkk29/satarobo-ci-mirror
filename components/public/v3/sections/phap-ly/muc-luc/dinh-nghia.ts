import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { MucLuc } from "./index";

/** Trang mục lục `/chinh-sach`: khối pháp nhân (hồ sơ BCT) + danh sách trang chính sách. Dữ liệu qua binding `phap-ly.muc-luc`. */
export const khoiMucLucPhapLy = dinhNghiaKhoi({
  key: "pub.phap-ly.muc-luc",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(160), tieuDeDanhSach: z.string().min(1).max(120) }),
  bindings: ["phap-ly.muc-luc"],
  locked: true,
  yeuCau: null,
  Component: MucLuc,
});
