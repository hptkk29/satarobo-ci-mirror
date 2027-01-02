import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { lienKet } from "../../chung/truong";
import { HocThu } from "./index";

/** Props khối học thử — dùng lại ở khối CTA cuối trang chi tiết khoá (`pub.khoa-hoc.cuoi`, mặc định khi khoá không có biến thể). */
export const hocThuProps = z.strictObject({
  tieuDe: z.string().min(1).max(100),
  moTa: z.string().max(300),
  hanhDong: z
    .array(z.strictObject({ nhan: lienKet.shape.nhan, href: lienKet.shape.href, kieu: z.enum(["chinh", "phu"]) }))
    .min(1)
    .max(3),
  coSo: z.array(z.strictObject({ nhan: z.string().min(1).max(120), diaChi: z.string().max(160) })).max(4),
  ghiChu: z.string().max(200),
  anh: anhRef.optional(),
  anhAlt: z.string().max(160).optional(),
});

/** Khối «Học thử» đáy trang khoá học (Figma 246:111624). Cơ sở / giờ là hằng của `lib/locations` do cấu hình trang đưa vào props (không đổi theo yêu cầu). */
export const khoiKhoaHocHocThu = dinhNghiaKhoi({
  key: "pub.khoa-hoc.hoc-thu",
  version: 1,
  kind: "SECTION",
  props: hocThuProps,
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: HocThu,
});
