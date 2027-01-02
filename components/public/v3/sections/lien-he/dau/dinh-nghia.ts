import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { Dau } from "./index";

/** Đầu trang `/lien-he` (Figma 225:273086): đường dẫn · h1 · câu dẫn · ba kênh liên hệ · form «Đặt buổi học thử 1-1». Số điện thoại, email, giờ đọc từ binding. */
export const khoiLienHeDau = dinhNghiaKhoi({
  key: "pub.lien-he.dau",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tieuDe: z.string().min(1).max(100),
    dan: z.string().max(200),
    ghiChuZalo: z.string().max(120),
    ghiChuEmail: z.string().max(120),
    form: z.strictObject({ tieuDe: z.string().min(1).max(60), thanhCongTieuDe: z.string().max(60), nhanGuiThem: z.string().max(60) }),
  }),
  bindings: ["lien-he"],
  locked: false,
  yeuCau: null,
  Component: Dau,
});
