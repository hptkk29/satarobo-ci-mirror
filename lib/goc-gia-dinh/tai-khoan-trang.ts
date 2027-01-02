import type { NutGoogle } from "@/lib/auth/goc-google";
import type { NguonQua } from "./hop-dong";

/** Máy chủ → trình duyệt (`server/tai-khoan-trang.ts`). Khách: những lối tạo tài khoản đang mở. Phụ huynh: bộ đã có trong tài khoản, thẻ trên máy còn bộ chưa gắn không. */
export type TaiKhoanTrang = { kieu: "khach"; google: NutGoogle | null; email: boolean } | { kieu: "phu-huynh"; daCo: NguonQua[]; conThe: boolean };
