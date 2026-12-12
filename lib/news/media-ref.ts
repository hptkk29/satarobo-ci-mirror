// lib/news/media-ref.ts — liên kết ẢNH ↔ BÀI (NW-3). Gọi trong giao dịch lưu bài (service.ts).
//
// 1) `chuanHoaAnh`: mọi `media:<khoá>` trong khối ảnh / `coverImage` PHẢI là ảnh ĐÃ tải lên kho (có dòng NewsMedia) — khoá bịa ⇒ INVALID;
//    khối ảnh thiếu `width/height` được điền từ metadata thật (renderer dùng để giữ tỉ lệ, không nhảy bố cục).
// 2) `dongBoThamChieu`: bảng NewsMediaUse luôn bằng ĐÚNG tập ảnh mà nội dung HIỆN TẠI của bài dùng. Cổng phục vụ công khai chỉ phát ảnh có dòng ở
//    đây mà bài đang PUBLISHED ⇒ gỡ ảnh khỏi bài (hoặc gỡ bài) là ảnh ngừng được phát công khai ngay (không đợi hết cache phía máy chủ).
import type { Prisma } from "@prisma/client";
import { khoaThamChieuAnh } from "@/lib/media/khoa-anh";
import type { NewsBlock, NewsContent } from "./content-schema";
import { NewsServiceError } from "./loi";

const TIEN_TO = "media:";

/** THUẦN: các khoá kho ảnh mà bài đang dùng (khối ảnh + ảnh bìa), không trùng. */
export function layKhoaAnh(content: NewsContent, coverImage: string | null | undefined): string[] {
  const ra = new Set<string>();
  for (const b of content.blocks) if (b.type === "image" && b.src.startsWith(TIEN_TO)) ra.add(b.src.slice(TIEN_TO.length));
  if (coverImage && coverImage.startsWith(TIEN_TO)) ra.add(coverImage.slice(TIEN_TO.length));
  return [...ra];
}

export async function chuanHoaAnh(
  tx: Prisma.TransactionClient,
  content: NewsContent,
  coverImage: string | null | undefined,
): Promise<{ content: NewsContent; keys: string[] }> {
  const keys = layKhoaAnh(content, coverImage);
  if (keys.length === 0) return { content, keys };
  // Khoá từng ảnh TRƯỚC khi đọc: cron dọn ảnh mồ côi đang claim ảnh này sẽ phải chờ giao dịch lưu bài kết thúc (và ngược lại).
  await khoaThamChieuAnh(tx, keys);
  const rows = await tx.newsMedia.findMany({ where: { key: { in: keys } }, select: { key: true, width: true, height: true } });
  const theoKhoa = new Map(rows.map((r) => [r.key, r]));
  const thieu = keys.filter((k) => !theoKhoa.has(k));
  if (thieu.length > 0) {
    throw new NewsServiceError("INVALID", `Ảnh chưa được tải lên kho (khoá không tồn tại): ${thieu.slice(0, 3).join(", ")}`);
  }
  const blocks: NewsBlock[] = content.blocks.map((b) => {
    if (b.type !== "image" || !b.src.startsWith(TIEN_TO)) return b;
    const r = theoKhoa.get(b.src.slice(TIEN_TO.length))!;
    return b.width && b.height ? b : { ...b, width: r.width, height: r.height };
  });
  return { content: { ...content, blocks }, keys };
}

export async function dongBoThamChieu(tx: Prisma.TransactionClient, newsId: string, keys: string[]): Promise<void> {
  await tx.newsMediaUse.deleteMany({ where: { newsId, ...(keys.length ? { key: { notIn: keys } } : {}) } });
  if (keys.length) await tx.newsMediaUse.createMany({ data: keys.map((key) => ({ newsId, key })), skipDuplicates: true });
}
