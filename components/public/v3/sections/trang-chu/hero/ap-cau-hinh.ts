/**
 * Ghép cấu hình hero do admin xuất bản (`lib/pub-anh/hero-thuan.ts`) lên cấu hình gốc trong mã — hàm THUẦN, khối hero và trang admin cùng gọi.
 *
 * Luật:
 *  - Không có cấu hình admin ⇒ y hệt cấu hình gốc (ảnh chính + `anhThem`, `anhChinhDienThoai`).
 *  - Cấu hình admin chỉ chọn trong các ô ảnh MÀ CẤU HÌNH GỐC ĐÃ KHAI (khoá `vt` → mã ảnh lấy từ cấu hình gốc). Ô lạ ⇒ bỏ qua; bỏ hết ⇒ về gốc.
 *    Vì vậy admin không thể đưa mã ảnh ngoài nhóm «Trang chủ» lên hero ([PUB3-ANH-01] vẫn chỉ cần soát cấu hình gốc).
 *  - Slide đầu (máy tính) là ảnh LCP; slide đầu trên điện thoại (`dauDienThoai` > 1) tải ngay — xem `index.tsx`.
 */
import type { CauHinhHero } from "@/lib/pub-anh/hero-thuan";
import type { HeroProps } from "./kieu";

type TieuDiem = { pc: string; mb?: string };
export type SlideHien = { id: string; vt?: string; alt: string; chuThich: string; tieuDiem?: TieuDiem };
export type HeroHien = {
  nhan: string;
  tieuDe: string[];
  moTa: string;
  hanhDongChinh: { nhan: string; href: string };
  hanhDongPhu: { nhan: string; href: string };
  slides: SlideHien[];
  /** Slide (đếm từ 1, chỉ 2 hoặc 3) đứng đầu trên điện thoại; vắng ⇒ giống máy tính. */
  chinhMb?: 2 | 3;
};

/** Điểm căn mặc định khi cấu hình gốc không khai — cùng giá trị dự phòng của CSS (`center 35%`). */
export const TIEU_DIEM_MAC_DINH = "50% 35%";

export function slidesGoc(p: HeroProps): SlideHien[] {
  const ra: SlideHien[] = [];
  if (p.anh.loai === "thiet-ke") ra.push({ id: p.anh.id, vt: p.anh.vt, alt: p.anhAlt, chuThich: p.chuThichAnh, tieuDiem: p.tieuDiemAnh });
  for (const a of p.anhThem ?? []) if (a.anh.loai === "thiet-ke") ra.push({ id: a.anh.id, vt: a.anh.vt, alt: a.alt, chuThich: a.chuThich, tieuDiem: a.tieuDiem });
  return ra;
}

function chinhMbHopLe(n: number | undefined, soSlide: number): 2 | 3 | undefined {
  return (n === 2 || n === 3) && n <= soSlide ? n : undefined;
}

export function heroHien(p: HeroProps, cfg: CauHinhHero | null): HeroHien {
  const goc = slidesGoc(p);
  const coBan = { nhan: p.nhan, tieuDe: p.tieuDe, moTa: p.moTa, hanhDongChinh: p.hanhDongChinh, hanhDongPhu: p.hanhDongPhu };
  const macDinh: HeroHien = { ...coBan, slides: goc, chinhMb: chinhMbHopLe(p.anhChinhDienThoai, goc.length) };
  if (!cfg) return macDinh;
  const theoVt = new Map(goc.filter((s) => s.vt).map((s) => [s.vt!, s]));
  const slides: SlideHien[] = [];
  for (const s of cfg.slides) {
    const g = theoVt.get(s.vt);
    if (g) slides.push({ id: g.id, vt: s.vt, alt: s.alt, chuThich: s.chuThich, tieuDiem: s.tieuDiem });
  }
  if (slides.length === 0) return macDinh;
  return {
    nhan: cfg.nhan,
    tieuDe: cfg.tieuDe,
    moTa: cfg.moTa,
    hanhDongChinh: cfg.hanhDongChinh,
    hanhDongPhu: cfg.hanhDongPhu,
    slides,
    chinhMb: chinhMbHopLe(cfg.dauDienThoai, slides.length),
  };
}

/** Cấu hình gốc dưới dạng cấu hình admin — điền sẵn form admin khi chưa có bản nào. Ô ngoài HERO_VT không có trong form. */
export function cauHinhTuGoc(p: HeroProps, oHopLe: readonly string[]): CauHinhHero {
  const slides = slidesGoc(p)
    .filter((s): s is SlideHien & { vt: CauHinhHero["slides"][number]["vt"] } => !!s.vt && oHopLe.includes(s.vt))
    .map((s) => ({ vt: s.vt, alt: s.alt, chuThich: s.chuThich, tieuDiem: { pc: s.tieuDiem?.pc ?? TIEU_DIEM_MAC_DINH, mb: s.tieuDiem?.mb ?? s.tieuDiem?.pc ?? TIEU_DIEM_MAC_DINH } }));
  return {
    nhan: p.nhan,
    tieuDe: [...p.tieuDe],
    moTa: p.moTa,
    hanhDongChinh: { ...p.hanhDongChinh },
    hanhDongPhu: { ...p.hanhDongPhu },
    slides,
    dauDienThoai: chinhMbHopLe(p.anhChinhDienThoai, slides.length) ?? 1,
  };
}
