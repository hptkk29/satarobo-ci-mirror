import { z } from "zod";
import { chuanHoaHoTen, hoTenDangKyHopLe } from "@/lib/parents/ho-ten-dang-ky";
import { canonicalPhone } from "@/lib/phone";

/** Màn «Cài đặt hồ sơ» sau khi vào bằng Google. */
export const hoSoGoogleSchema = z.object({
  hoTen: z.string({ error: "Nhập họ tên phụ huynh." }).refine(hoTenDangKyHopLe, "Nhập họ tên phụ huynh (2 đến 100 ký tự).").transform(chuanHoaHoTen),
  soDienThoai: z
    .string({ error: "Nhập số điện thoại." })
    .max(30, "Số điện thoại chưa đúng.")
    .transform((v, ctx) => {
      const so = canonicalPhone(v);
      if (so) return so;
      ctx.addIssue({ code: "custom", message: "Số điện thoại chưa đúng. Ví dụ: 0905 123 456." });
      return z.NEVER;
    }),
});
