import "server-only";

/** PS-v3 — DTO binding LIÊN HỆ (zod strictObject). Số điện thoại, email, cơ sở, giờ mở cửa đọc từ `lib/locations` (REPO THẮNG như V2), không gõ cứng trong props. */
import { z } from "zod";

const chuoi = (n: number) => z.string().max(n);
const dongGio = z.strictObject({ ngay: chuoi(80), gio: chuoi(80) });

export const lienHeDto = z.strictObject({
  /** «Phản hồi trong vòng 30 phút trong giờ làm việc (…)». */
  phanHoi: chuoi(200),
  /** «8:00 – 21:00 · Thứ 3 – Chủ nhật» (kênh gọi điện). */
  gioLamViec: chuoi(120),
  dienThoai: chuoi(40),
  dienThoaiTho: chuoi(20),
  zaloHref: chuoi(200),
  email: chuoi(120),
  mangXaHoi: z.array(z.strictObject({ ma: z.enum(["facebook", "youtube"]), nhan: chuoi(40), href: chuoi(200) })).max(4),
  coSo: z
    .array(
      z.strictObject({
        ma: chuoi(10),
        nhan: chuoi(40),
        ten: chuoi(120),
        diaChi: chuoi(200),
        quan: chuoi(80),
        moTa: chuoi(240).nullable(),
        gio: z.array(dongGio).min(1).max(4),
        hrefBanDo: chuoi(400),
        /** `nhung` = đích iframe Google Maps (null ⇒ không nhúng); `chiDuong` = link chỉ đường. Chỉ dựng từ `ban-do.ts` (host cố định). */
        banDo: z.strictObject({ nhung: z.string().startsWith("https://www.google.com/maps?").max(600).nullable(), chiDuong: z.string().startsWith("https://www.google.com/maps/dir/").max(600) }),
      }),
    )
    .min(1)
    .max(6),
});
export type LienHeDto = z.infer<typeof lienHeDto>;
