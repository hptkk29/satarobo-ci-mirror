/**
 * HỢP ĐỒNG «kệ sách của tài khoản» ở Tủ sách trong cổng phụ huynh (Owner 27/12/2026): yêu thích · đã mở gần đây · trang ebook đang đọc.
 * THUẦN: client và máy chủ cùng import. Bảng `FamilyLibraryItem`; ghi/đọc ở `lib/portal/ke-sach.ts`; route `POST /api/portal/tu-sach/ke-sach`.
 */
import { z } from "zod";
import { EBOOKS } from "./ebook";
import { SGK } from "./sgk";

export const LOAI_SACH = ["ebook", "sgk"] as const;
export type LoaiSach = (typeof LOAI_SACH)[number];

/** Trần số cuốn mỗi tài khoản. Đầy ⇒ lượt mở SGK cũ nhất nhường chỗ; cuốn yêu thích và ebook đang đọc không bao giờ bị xoá thay. */
export const TRAN_KE_SACH = 200;

/** Một cuốn trên kệ. Mốc giờ là ISO để đi qua ranh giới server → client. */
export type MucKeSach = { loai: LoaiSach; khoa: string; yeuThichLuc: string | null; moLuc: string | null; trang: number | null };

const SO_TRANG = new Map(EBOOKS.map((e) => [String(e.so), e.soTrang]));
const ID_SGK = new Set(SGK.map((s) => s.id));

/** Cuốn có trong danh mục thật của mã nguồn. */
export const coTrongDanhMuc = (loai: LoaiSach, khoa: string): boolean => (loai === "ebook" ? SO_TRANG.has(khoa) : ID_SGK.has(khoa));

const khoa = z.string().min(1).max(20);
export const yeuCauKeSachSchema = z
  .union([
    z.strictObject({ viec: z.literal("yeu-thich"), loai: z.enum(LOAI_SACH), khoa, bat: z.boolean() }),
    z.strictObject({ viec: z.literal("mo"), loai: z.literal("ebook"), khoa, trang: z.number().int().min(1) }),
    // SGK mở ở trang NXB: chỉ biết lúc bấm, không có trang.
    z.strictObject({ viec: z.literal("mo"), loai: z.literal("sgk"), khoa }),
  ])
  .refine((y) => coTrongDanhMuc(y.loai, y.khoa) && !(y.viec === "mo" && y.loai === "ebook" && y.trang > SO_TRANG.get(y.khoa)!));
export type YeuCauKeSach = z.infer<typeof yeuCauKeSachSchema>;

export type MaLoiKeSach = "CHUA_DANG_NHAP" | "DU_LIEU_SAI" | "QUA_NHIEU_LAN" | "KE_DAY" | "CHUA_LUU_DUOC";
export type PhanHoiKeSach = { ok: true } | { ok: false; loi: MaLoiKeSach };

/** Trang để mở lại một ebook: chưa đọc, hoặc đã tới cặp trang cuối ⇒ từ đầu. */
export function trangDocTiep(trang: number | null, soTrang: number): number {
  return trang !== null && trang > 1 && trang < soTrang - 1 ? trang : 1;
}
