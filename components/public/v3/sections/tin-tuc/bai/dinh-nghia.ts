import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { Bai } from "./index";

const chuoi = (n: number) => z.string().min(1).max(n);

/** Thân trang `/tin-tuc/[slug]` (Figma 225:273712 / 225:277766): đầu bài · ảnh bìa · mục lục · nội dung · CTA · thẻ · tác giả · bài trước/sau. Mọi chữ của bài đọc từ binding `tin-tuc.chi-tiet`. */
export const khoiTinTucBai = dinhNghiaKhoi({
  key: "pub.tin-tuc.bai",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tacGia: chuoi(80),
    gioiThieuTacGia: chuoi(200),
    anhTacGia: anhRef,
    mucLuc: chuoi(30),
    ctaBai: z.strictObject({ tieuDe: chuoi(80), moTa: chuoi(200), nut: chuoi(40), anh: anhRef }),
    ctaBen: z.strictObject({ tieuDe: chuoi(60), moTa: chuoi(120), nut: chuoi(30), anh: anhRef }),
  }),
  bindings: ["tin-tuc.chi-tiet"],
  locked: false,
  yeuCau: null,
  Component: Bai,
});
