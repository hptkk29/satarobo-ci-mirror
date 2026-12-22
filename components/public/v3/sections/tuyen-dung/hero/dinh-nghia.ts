import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { anhCoChuThich } from "../truong";
import { Hero } from "./index";

/** Đầu trang `/tuyen-dung` (Figma 225:274062): đường dẫn · h1 · câu dẫn · hai nút · ảnh. Số vị trí đang mở đọc từ binding. */
export const khoiTuyenDungHero = dinhNghiaKhoi({
  key: "pub.tuyen-dung.hero",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(100), moTa: z.string().max(300), anh: z.array(anhCoChuThich).min(1).max(3) }),
  bindings: ["tuyen-dung.danh-sach"],
  locked: false,
  yeuCau: null,
  Component: Hero,
});
