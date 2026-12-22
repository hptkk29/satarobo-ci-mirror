/**
 * Ô tìm DÙNG CHUNG cho ebook Sata Robo và sách giáo khoa (bản V2). Thuần, bỏ dấu, không phân biệt hoa thường.
 * Mọi từ gõ vào phải khớp; từ là SỐ phải khớp trọn («1» không khớp lớp 10, 11, 12).
 * KHÔNG có lọc «bộ sách»: dữ liệu SGK không có trường đó.
 */
import { EBOOKS, type Ebook } from "@/lib/tu-sach/ebook";
import { SGK, type Sgk } from "@/lib/tu-sach/sgk";

export const boDau = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();

export const tachTu = (q: string): string[] => boDau(q).split(/[^a-z0-9]+/).filter(Boolean);

function khop(van: string, tu: readonly string[]): boolean {
  const chu = boDau(van);
  const rieng = chu.split(/[^a-z0-9]+/);
  return tu.every((t) => (/^\d+$/.test(t) ? rieng.includes(t) : chu.includes(t)));
}

export const timEbook = (tu: readonly string[], ds: readonly Ebook[] = EBOOKS): Ebook[] =>
  ds.filter((e) => khop(`${e.tieuDe} ${e.phuDe} ${e.chuDe} ${e.doiTuong}`, tu));

export const timSgk = (tu: readonly string[], ds: readonly Sgk[] = SGK): Sgk[] =>
  ds.filter((b) => khop(`${b.ten} ${b.mon} ${b.tap} ${b.phu} lớp ${b.lop}`, tu));

export function timSach(q: string): { ebook: Ebook[]; sgk: Sgk[] } {
  const tu = tachTu(q);
  return tu.length ? { ebook: timEbook(tu), sgk: timSgk(tu) } : { ebook: [], sgk: [] };
}
