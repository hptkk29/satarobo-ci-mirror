import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { DiemNoiBat } from "./index";

/**
 * Hai kiểu danh sách ngắn của trang tuyển dụng: `hang` = «Làm việc ở đây thế nào?» (tiêu đề trái, các hàng phải) và `buoc` = «Cách ứng tuyển» (các bước đánh số).
 * KHÔNG hứa số ngày phản hồi (chưa có số thật — như V2).
 */
export const khoiTuyenDungDiemNoiBat = dinhNghiaKhoi({
  key: "pub.tuyen-dung.diem-noi-bat",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    bienThe: z.enum(["hang", "buoc"]),
    tieuDe: z.string().min(1).max(100),
    muc: z.array(z.strictObject({ tieuDe: z.string().min(1).max(80), moTa: z.string().min(1).max(240) })).min(2).max(6),
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: DiemNoiBat,
});
