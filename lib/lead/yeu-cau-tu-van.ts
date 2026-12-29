/**
 * LỜI KHAI CỦA NHÂN VIÊN: «phụ huynh trực tiếp yêu cầu tư vấn» (đến trực tiếp, gọi tới, nhắn tin) — THUẦN (OD-04).
 * Đây là cửa dễ thành đường lách nên phải khai TƯỜNG MINH đủ ba thứ. Việc nhập lại SĐT, import, chống trùng, gộp lead KHÔNG phải lời khai.
 */
import { z } from "zod";

export const KENH_NHAN_VIEN_GHI_NHAN = {
  "den-truc-tiep": "phụ huynh đến trực tiếp",
  "goi-den": "phụ huynh gọi đến",
  "nhan-tin": "phụ huynh nhắn tin",
} as const;
export type KenhNhanVienGhiNhan = keyof typeof KENH_NHAN_VIEN_GHI_NHAN;

export const yeuCauTuVanSchema = z.object({
  /** Phải là đúng `true`: không mặc định, không suy diễn. */
  phuHuynhTrucTiepYeuCau: z.literal(true, { message: "Cần xác nhận phụ huynh trực tiếp yêu cầu được tư vấn." }),
  kenh: z.enum(["den-truc-tiep", "goi-den", "nhan-tin"], { message: "Chọn kênh phụ huynh liên hệ." }),
  lyDo: z.string().trim().min(10, "Ghi lý do / nội dung phụ huynh yêu cầu (ít nhất 10 ký tự).").max(500),
});
export type YeuCauTuVan = z.infer<typeof yeuCauTuVanSchema>;
