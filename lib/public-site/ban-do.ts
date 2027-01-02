import "server-only";

/**
 * PS-v3 — BẢN ĐỒ NHÚNG trang `/liên hệ` (Owner 04/12/2026: thay khối biểu tượng bằng Google Maps thật).
 *
 * - Nhúng KHÔNG cần khoá API (`https://www.google.com/maps?q=…&output=embed`) ⇒ không chi phí, không bí mật trong mã.
 * - Địa chỉ HIỂN THỊ luôn đọc từ `lib/locations` (không đổi ở đây). Admin chỉ chỉnh CÁCH ĐẶT GHIM: chuỗi tìm (khi Google ghim lệch),
 *   mức phóng, ẩn bản đồ một cơ sở — qua `/admin/site-content`, mục «Liên hệ — Bản đồ» (JSON, kiểm bằng schema dưới đây khi lưu VÀ khi đọc).
 * - Đích iframe chỉ dựng từ hai hàm dưới (host cố định `www.google.com`) — dữ liệu admin chỉ là chuỗi tìm, không phải URL ⇒ không nhúng được trang lạ.
 */
import { z } from "zod";

export const BAN_DO_PAGE_KEY = "lien-he-ban-do";
export const BAN_DO_CONTENT_KEY = "cau-hinh";
export const ZOOM_MAC_DINH = 16;

const truyVan = z
  .string()
  .trim()
  .min(3)
  .max(200)
  .regex(/^[^<>"`\\]+$/u, "Chuỗi tìm không được chứa ký tự < > \" ` \\")
  .refine((v) => ![...v].some((c) => c.charCodeAt(0) < 32), "Chuỗi tìm không được chứa ký tự điều khiển");

export const banDoCauHinh = z.strictObject({
  /** Tắt bản đồ nhúng cả trang (chỉ còn địa chỉ + nút mở Google Maps). */
  tat: z.boolean().optional(),
  coSo: z
    .array(
      z.strictObject({
        /** Mã cơ sở trong `lib/locations` (CS1, CS2…). */
        ma: z.string().regex(/^CS\d{1,2}$/, "Mã cơ sở dạng CS1, CS2…"),
        /** Chuỗi Google Maps dùng để đặt ghim. Bỏ trống ⇒ «số nhà đường, phường/quận, thành phố» từ `lib/locations`. */
        truyVan: truyVan.optional(),
        zoom: z.number().int().min(12).max(19).optional(),
        an: z.boolean().optional(),
      }),
    )
    .max(6)
    .optional(),
});
export type BanDoCauHinh = z.infer<typeof banDoCauHinh>;

/** «211 Nguyễn Hữu Thọ, Đà Nẵng» + «Hòa Cường» ⇒ «211 Nguyễn Hữu Thọ, Hòa Cường, Đà Nẵng» (đo 04/12: có phường thì Google ghim đúng số nhà). */
export function truyVanMacDinh(diaChi: string, quan: string): string {
  const i = diaChi.lastIndexOf(",");
  if (i < 0 || !quan || diaChi.includes(quan)) return diaChi;
  return `${diaChi.slice(0, i).trim()}, ${quan}, ${diaChi.slice(i + 1).trim()}`;
}

export function srcBanDoNhung(q: string, zoom: number = ZOOM_MAC_DINH): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(q)}&hl=vi&z=${zoom}&output=embed`;
}

export function hrefChiDuong(q: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
}

/** Bản đồ của MỘT cơ sở theo cấu hình (cấu hình `null` = mặc định). `null` ⇒ cơ sở này không nhúng bản đồ. */
export function banDoChoCoSo(ch: BanDoCauHinh | null, ma: string, diaChi: string, quan: string): { nhung: string | null; chiDuong: string } {
  const rieng = ch?.coSo?.find((c) => c.ma === ma);
  const q = rieng?.truyVan ?? truyVanMacDinh(diaChi, quan);
  const nhung = ch?.tat || rieng?.an ? null : srcBanDoNhung(q, rieng?.zoom ?? ZOOM_MAC_DINH);
  return { nhung, chiDuong: hrefChiDuong(q) };
}
