import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { Popup } from "./index";

export const khoiPopupTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.popup",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    hocThu: z.strictObject({ tieuDe: z.string().min(1).max(60), moTa: z.string().min(1).max(300) }),
    lapThu: z.strictObject({ tieuDe: z.string().min(1).max(60), moTaMau: z.string().min(1).max(300) }),
    thanhCong: z.strictObject({ tieuDe: z.string().min(1).max(60), moTaMau: z.string().min(1).max(300), nhanDong: z.string().min(1).max(30) }),
    nhanGui: z.string().min(1).max(40),
  }),
  bindings: ["trang-chu.co-so"],
  // Hộp thoại chứa form lead + ô đồng ý chính sách bảo mật: phần pháp lý (ADR-PS-02 §3.2 dòng 5).
  locked: true,
  yeuCau: null,
  Component: Popup,
});
