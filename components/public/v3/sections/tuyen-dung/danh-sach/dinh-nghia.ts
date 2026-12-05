import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { DanhSach } from "./index";

/** «Vị trí đang tuyển»: danh sách JobPosting OPEN (binding) + bộ lọc hình thức / cơ sở bằng CSS (radio, không JS) + khối «Gửi CV chủ động». */
export const khoiTuyenDungDanhSach = dinhNghiaKhoi({
  key: "pub.tuyen-dung.danh-sach",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(100), cvChuDong: z.string().min(1).max(100) }),
  bindings: ["tuyen-dung.danh-sach"],
  locked: false,
  yeuCau: null,
  Component: DanhSach,
});
