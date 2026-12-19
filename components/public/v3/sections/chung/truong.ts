import "server-only";

import { z } from "zod";

/**
 * Đích liên kết mà props được phép mang: đường nội bộ (đúng MỘT dấu «/» đầu), neo `#`, `tel:`, `mailto:`, `https://`.
 * Chặn `javascript:`, `data:`, `//host`, `/\host` (trình duyệt coi như `//`) và mọi chuỗi có dấu cách hay ký tự điều khiển.
 */
export const duongDan = z
  .string()
  .max(500)
  .regex(/^(\/(?![/\\])|#|tel:|mailto:|https:\/\/)[^\s\\]*$/, "Đích liên kết không được phép");

export const lienKet = z.strictObject({ nhan: z.string().min(1).max(60), href: duongDan });
