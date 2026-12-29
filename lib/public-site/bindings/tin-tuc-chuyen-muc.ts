import "server-only";

/**
 * PS-v3 — binding trang CHUYÊN MỤC và THẺ của tin tức (`/tin-tuc/category/[slug]`, `/tin-tuc/tag/[slug]`).
 * KHÔNG truy vấn: bài, tổng số bài và số trang do `page.tsx` V2 lấy (CATEGORY_DISPLAY, `?page=`, `POSTS_PER_PAGE`, `.catch`) và đã kiểm 404 TRƯỚC khi tới đây;
 * binding chỉ đổi sang DTO để khối V3 vẽ, nên logic V2 là MỘT nguồn duy nhất cho cả hai giao diện.
 */
import { z } from "zod";
import type { TinTucItem } from "@/lib/tin-tuc/thuan";
import { sangBaiDto } from "./tin-tuc";
import { baiTinTucDto } from "./tin-tuc-dto";

const chuoi = (n: number) => z.string().max(n);

export const chuyenMucTinTucDto = z.strictObject({
  /** Dòng nhỏ trên tiêu đề (V2: «Chuyên mục» / «Thẻ bài viết»). */
  nhan: chuoi(80),
  /** Tiêu đề V2 («Tin tức» / «Bài viết gắn thẻ»). */
  tieuDe: chuoi(80),
  /** Phần nhấn của tiêu đề: tên chuyên mục hoặc `#thẻ`; cũng là mục cuối đường dẫn. */
  tieuDeNhan: chuoi(200),
  moTa: chuoi(400),
  /** Câu khi không có bài (V2: «Chưa có bài viết nào trong danh mục này» / «… gắn thẻ này»). */
  rong: chuoi(120),
  /** Đường dẫn gốc để dựng `?page=` (không có `?`). */
  baseHref: chuoi(3000).regex(/^\/tin-tuc\/(category|tag)\/[^?#\s]+$/),
  /** Không giới hạn trên: `?page=999999999` ở V2 ra trang rỗng, V3 cũng phải vậy (không ném). */
  trangHienTai: z.number().int().min(1),
  tongTrang: z.number().int().min(0).max(100000),
  bai: z.array(baiTinTucDto).max(60),
});
export type ChuyenMucTinTucDto = z.infer<typeof chuyenMucTinTucDto>;

export type DauVaoChuyenMuc = Omit<ChuyenMucTinTucDto, "bai">;

/** Bài đã lấy ở `page.tsx` (một trang) + chữ V2 của đầu trang → DTO. Không chọn lại, không đổi thứ tự bài. */
export function dtoChuyenMucTinTuc(posts: TinTucItem[], dau: DauVaoChuyenMuc): ChuyenMucTinTucDto {
  // Chữ do URL quyết định (tên thẻ) được cắt cho vừa DTO thay vì ném: V2 không bao giờ nổ vì độ dài, V3 cũng không.
  const cat = (t: string, n: number) => (t.length > n ? t.slice(0, n) : t);
  // Số trang riêng cho DTO: `?page=` là số HỮU HẠN nhưng không an toàn (vd 1e30) vẫn là «trang rỗng» ở V2 (skip quá lớn ⇒ `.catch` ⇒ rỗng), nên V3 cũng phải ra trạng thái rỗng, không ném vì `z.int()`.
  const so = (n: number, nho: number) => (Number.isFinite(n) ? Math.min(Math.max(nho, Math.trunc(n)), Number.MAX_SAFE_INTEGER) : nho);
  return chuyenMucTinTucDto.parse({
    ...dau,
    trangHienTai: so(dau.trangHienTai, 1),
    tongTrang: so(dau.tongTrang, 0),
    nhan: cat(dau.nhan, 80),
    tieuDe: cat(dau.tieuDe, 80),
    tieuDeNhan: cat(dau.tieuDeNhan, 200),
    moTa: cat(dau.moTa, 400),
    rong: cat(dau.rong, 120),
    bai: posts.map((p) => sangBaiDto(p, [])),
  });
}
