/**
 * Props khối hero trang chủ — tách riêng (10/12) để `ap-cau-hinh.ts` dùng mà không tạo vòng phụ thuộc với `index.tsx` (dependency-cruiser no-circular).
 */
import type { AnhRef } from "@/lib/public-site/kieu";

export type TieuDiem = { pc: string; mb?: string };

export type HeroProps = {
  nhan: string;
  tieuDe: string[];
  moTa: string;
  anh: AnhRef;
  anhAlt: string;
  chuThichAnh: string;
  tieuDiemAnh?: TieuDiem;
  anhThem?: { anh: AnhRef; alt: string; chuThich: string; tieuDiem?: TieuDiem }[];
  anhChinhDienThoai?: 2 | 3;
  hanhDongChinh: { nhan: string; href: string };
  hanhDongPhu: { nhan: string; href: string };
};
