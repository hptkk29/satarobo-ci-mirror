import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { NoiDungKhoa } from "./index";

export const khoiNoiDungKhoa = dinhNghiaKhoi({
  key: "pub.catalogue.noi-dung-khoa",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(60), nhanHocThu: z.string().min(1).max(40), nhanSauKhiMua: z.string().min(1).max(40), nhanBai: z.string().min(1).max(20) }),
  bindings: ["catalogue.chi-tiet"],
  locked: false,
  yeuCau: null,
  Component: NoiDungKhoa,
});
