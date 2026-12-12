import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { DangKy } from "./index";

export const khoiDangKyTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.dang-ky",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tieuDe: z.string().min(1).max(100),
    moTa: z.string().max(300),
    ghiChuGui: z.string().max(200),
  }),
  bindings: ["trang-chu.co-so"],
  // Form lead + ô đồng ý chính sách bảo mật là phần pháp lý (ADR-PS-02 §3.2 dòng 5).
  locked: true,
  yeuCau: null,
  Component: DangKy,
});
