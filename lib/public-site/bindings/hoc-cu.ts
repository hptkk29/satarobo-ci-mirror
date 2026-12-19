import "server-only";

/**
 * PS-v3 — binding HỌC CỤ (catalogue, KHÔNG chạm tiền, KHÔNG giỏ). Đọc `ZMRoboKit` đã đăng (`isPublished`), đúng nguồn mà trang V2 `/hoc-cu` đang đọc.
 * Giá chỉ là CHUỖI `priceDisplay` do admin khai (mặc định «Liên hệ tư vấn») — KHÔNG phải số tiền, không tính, không giỏ: BCT mục 4 (hồ sơ) coi sản phẩm
 * không công khai giá + không đặt hàng được là sản phẩm phải ẩn; trang chỉ hiện khi cờ route `hoc-cu` BẬT (TEST) + `noindex`, tới khi Owner xác nhận BCT.
 * Lỗi nguồn ⇒ `{ trangThai: "loi" }`.
 */
import { cache } from "react";
import { db } from "@/lib/db";
import type { KetQua } from "./khoa-online";

export type KitDto = {
  slug: string;
  href: string;
  ten: string;
  phu: string;
  hang: string;
  dong: string;
  ma: string | null;
  moTa: string;
  moTaDai: string;
  gia: string;
  conHang: boolean;
  anh: string | null;
  diem: string[];
  dacTinh: { nhan: string; giaTri: string }[];
  thuTu: number;
};

type DongKit = {
  slug: string; title: string; subtitle: string; brand: string; series: string; code: string | null; shortDescription: string; description: string;
  priceDisplay: string; isAvailable: boolean; mainImage: string; highlights: unknown; specs: unknown;
};

const laChuoi = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const NHAN_THONG_SO: Record<string, string> = { pieces: "Số chi tiết", age: "Độ tuổi" };

export function dungKit(k: DongKit, thuTu: number): KitDto {
  const dacTinh = Object.entries((k.specs ?? {}) as Record<string, unknown>)
    .filter(([, v]) => laChuoi(v))
    .map(([ten, v]) => ({ nhan: NHAN_THONG_SO[ten] ?? ten, giaTri: v as string }));
  return {
    slug: k.slug,
    href: `/hoc-cu/${k.slug}`,
    ten: k.title,
    phu: k.subtitle,
    hang: k.brand,
    dong: k.series,
    ma: k.code,
    moTa: k.shortDescription,
    moTaDai: k.description,
    gia: k.priceDisplay,
    conHang: k.isAvailable,
    anh: k.mainImage ? k.mainImage : null,
    diem: Array.isArray(k.highlights) ? (k.highlights as unknown[]).filter(laChuoi) : [],
    dacTinh,
    thuTu,
  };
}

const CHON = { slug: true, title: true, subtitle: true, brand: true, series: true, code: true, shortDescription: true, description: true, priceDisplay: true, isAvailable: true, mainImage: true, highlights: true, specs: true } as const;

export const docDanhSachHocCu = cache(async (): Promise<KetQua<KitDto[]>> => {
  try {
    const dong = await db.zMRoboKit.findMany({ where: { isPublished: true }, orderBy: { displayOrder: "asc" }, select: CHON });
    return { trangThai: "ok", du: dong.map((k, i) => dungKit(k, i)) };
  } catch {
    return { trangThai: "loi" };
  }
});

export const docChiTietHocCu = cache(async (slug: string): Promise<KetQua<KitDto>> => {
  try {
    const k = await db.zMRoboKit.findFirst({ where: { slug, isPublished: true }, select: CHON });
    return k ? { trangThai: "ok", du: dungKit(k, 0) } : { trangThai: "khong-co" };
  } catch {
    return { trangThai: "loi" };
  }
});
