import "server-only";

/** PS-v3 — DTO binding VỀ CHÚNG TÔI (zod strictObject): hệ thống cơ sở + pháp nhân đọc từ `lib/locations` (repo thắng artifact/Figma khi lệch). */
import { z } from "zod";
import { anhRef } from "../kieu";

const chuoi = (n: number) => z.string().max(n);

export const gioiThieuCoSoDto = z.strictObject({
  tieuDe: chuoi(80),
  moTa: chuoi(200),
  coSo: z
    .array(
      z.strictObject({
        nhan: chuoi(30),
        ten: chuoi(100),
        diaChi: chuoi(160),
        quan: chuoi(60),
        gio: chuoi(80),
        moTa: chuoi(200).nullable(),
        anh: anhRef.nullable(),
        banDo: chuoi(400),
      }),
    )
    .max(6),
  phapNhan: z.strictObject({ ten: chuoi(120), maSo: chuoi(40), coQuan: chuoi(120), ngayCap: chuoi(20), diaChi: chuoi(200) }),
});
export type GioiThieuCoSoDto = z.infer<typeof gioiThieuCoSoDto>;
