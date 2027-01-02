import "server-only";

/**
 * PS-v3 — DTO binding TIN TỨC (zod strictObject). Bài đọc từ `News` đã đăng; chữ do quản trị gõ nên đi qua binding, KHÔNG qua props.
 * `noiDung` là union theo `loai` để lane C thêm `{ loai: "khoi", ... }` (blocks renderer) mà không đổi chỗ khác: hôm nay chỉ có `markdown`.
 */
import { z } from "zod";

/**
 * Số tab chuyên mục TỐI ĐA = số luật CSS `:has(#pub-tt-cm-N:checked)` trong `pub3-tin-tuc.css` (0..SO_CHUYEN_MUC_TOI_DA-1). Đủ cho mọi dữ liệu thực tế (V2 không giới hạn nhưng chuyên mục do quản trị gõ tay, vài cái);
 * vượt ⇒ bài của chuyên mục dư vẫn có ở «Tất cả» (không mất bài), chỉ thiếu tab riêng — nợ có chủ đích, ghi ở PR.
 */
export const SO_CHUYEN_MUC_TOI_DA = 40;

const chuoi = (n: number) => z.string().max(n);

export const baiTinTucDto = z.strictObject({
  slug: chuoi(200),
  tieuDe: chuoi(400),
  tomTat: chuoi(600),
  /** URL ảnh bìa quản trị tải lên (như V2) hoặc null ⇒ khung giữ chỗ có logo. Khoá ảnh bài viết chính thức chờ ADR D-12. */
  anhBia: chuoi(1000).nullable(),
  chuyenMuc: chuoi(120).nullable(),
  /** Chỉ số trong `danhSach.chuyenMuc` (bộ lọc CSS chỉ có 6 luật) hoặc -1 khi bài không thuộc tab nào. */
  chiSoChuyenMuc: z.number().int().min(-1).max(SO_CHUYEN_MUC_TOI_DA - 1),
  phutDoc: z.number().int().min(1).max(999),
  ngay: chuoi(20),
});
export type BaiTinTucDto = z.infer<typeof baiTinTucDto>;

export const danhSachTinTucDto = z.strictObject({
  /** Tối đa `SO_CHUYEN_MUC_TOI_DA` tab; ít hơn 2 chuyên mục ⇒ rỗng (không có gì để lọc). */
  chuyenMuc: z.array(z.strictObject({ nhan: chuoi(120) })).max(SO_CHUYEN_MUC_TOI_DA),
  /** MỌI bài đã đăng (V2 cũng đọc hết và cho xem đủ bằng «Xem thêm» lặp lại) — không cắt. */
  bai: z.array(baiTinTucDto),
});
export type DanhSachTinTucDto = z.infer<typeof danhSachTinTucDto>;

export const chiTietTinTucDto = z.strictObject({
  slug: chuoi(200),
  tieuDe: chuoi(400),
  tomTat: chuoi(600),
  chuyenMuc: chuoi(120).nullable(),
  ngay: chuoi(20),
  phutDoc: z.number().int().min(1).max(999),
  anhBia: chuoi(1000).nullable(),
  url: chuoi(400),
  noiDung: z.discriminatedUnion("loai", [z.strictObject({ loai: z.literal("markdown"), van: z.string().max(400_000) })]),
  mucLuc: z.array(z.strictObject({ id: chuoi(200), text: chuoi(300) })).max(60),
  tag: z.array(z.strictObject({ nhan: chuoi(120), href: chuoi(400) })).max(30),
  truoc: z.strictObject({ slug: chuoi(200), tieuDe: chuoi(400) }).nullable(),
  sau: z.strictObject({ slug: chuoi(200), tieuDe: chuoi(400) }).nullable(),
  lienQuan: z.array(baiTinTucDto).max(3),
});
export type ChiTietTinTucDto = z.infer<typeof chiTietTinTucDto>;
