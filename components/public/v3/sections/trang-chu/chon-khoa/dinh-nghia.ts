import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { ChonKhoa } from "./index";

export const khoiChonKhoaTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.chon-khoa",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tieuDe: z.string().min(1).max(100),
    moTa: z.string().max(300),
    ghiChu: z.string().max(400),
    hanhDongHocThu: z.strictObject({ nhan: z.string().min(1).max(40), href: duongDan }),
    nhanXemChiTiet: z.string().min(1).max(40),
  }),
  bindings: ["trang-chu.khoa-theo-lop"],
  locked: false,
  yeuCau: null,
  Component: ChonKhoa,
});
