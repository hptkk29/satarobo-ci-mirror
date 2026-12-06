import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { anhCoChuThich } from "../truong";
import { MotNgay } from "./index";

/** «Một ngày ở Sata Robo» — tiêu đề + câu dẫn + lưới ảnh (ảnh có sẵn trong `public/pub`, không ảnh Figma). */
export const khoiTuyenDungMotNgay = dinhNghiaKhoi({
  key: "pub.tuyen-dung.mot-ngay",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(100), moTa: z.string().max(240), anh: z.array(anhCoChuThich).min(1).max(3) }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: MotNgay,
});
