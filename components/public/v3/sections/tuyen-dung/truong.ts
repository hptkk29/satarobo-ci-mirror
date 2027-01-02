import "server-only";

import { z } from "zod";
import { anhRef } from "@/lib/public-site/kieu";

/** Ảnh trong khối tuyển dụng: tham chiếu ảnh thiết kế + chữ thay thế bắt buộc (WCAG 1.1.1) + chú thích tuỳ chọn. */
export const anhCoChuThich = z.strictObject({ anh: anhRef, alt: z.string().min(1).max(160), chuThich: z.string().max(120).optional() });
export type AnhCoChuThich = z.infer<typeof anhCoChuThich>;
