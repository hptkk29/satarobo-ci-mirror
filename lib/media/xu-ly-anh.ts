// lib/media/xu-ly-anh.ts — MÃ HOÁ LẠI ảnh tải lên bằng `sharp` (Owner duyệt 01/12): gỡ EXIF/GPS/ICC/thumbnail nhúng, vô hiệu tệp đa định dạng,
// xoay theo EXIF rồi bỏ EXIF, giới hạn cạnh dài, xuất WebP. KHÔNG BAO GIỜ lưu byte gốc do người dùng gửi ra vùng công khai (ADR-PS-01 §3.3 #3).
//
// Thứ tự phòng thủ: (1) `kiemTraAnh` — magic bytes + loại + kích thước byte + megapixel đọc từ header (chưa giải mã gì);
// (2) sharp với `limitInputPixels` + `failOn: "error"` + không animation; (3) tệp hỏng/giả dạng ⇒ `MediaError INVALID_FILE`.
import sharp from "sharp";
import { createHash } from "node:crypto";
import { ANH_TOI_DA_MEGAPIXEL, kiemTraAnh } from "./kiem-tra-anh";
import { MediaError } from "./store";

/**
 * Cạnh dài tối đa 1600 px: ảnh tin tức được phát TRỰC TIẾP từ kho (không qua bộ tối ưu của `next/image` — xem `lib/media/url-anh.ts` về lý do gỡ bài/tắt cờ),
 * nên đặt trần đủ nét cho màn 2× của cột nội dung 768 px nhưng không phát ảnh quá nặng cho di động.
 */
export const ANH_CANH_DAI_TOI_DA = 1600;
export const ANH_CHAT_LUONG_WEBP = 82;

export type AnhDaXuLy = { bytes: Buffer; mime: "image/webp"; ext: "webp"; width: number; height: number; sha256: string };

// ── Giới hạn số lượt sharp ĐỒNG THỜI (kiểm toán L5 #1356 mục 1) ─────────────────────────────────────────────────────────────────────────────────
// 40 MP là trần MỖI ẢNH (~160 MB RGBA khi giải mã), KHÔNG phải trần RAM của tiến trình: N lượt tải đồng thời có thể ăn N× con số đó. Semaphore dùng CHUNG cho
// admin + agent (cùng tiến trình): tối đa `songSong` lượt chạy cùng lúc, tối đa `hangCho` lượt xếp hàng; quá nữa ⇒ BUSY (503/429, thử lại sau) thay vì dồn RAM.
let gioiHan = { songSong: Math.max(1, Number(process.env.NEWS_MEDIA_SHARP_CONCURRENCY) || 2), hangCho: 16 };
let dangChay = 0;
let dinh = 0;
const hangDoi: Array<() => void> = [];

async function vaoCho(): Promise<() => void> {
  const tra = () => {
    const ke = hangDoi.shift();
    if (ke) ke(); // chuyển nguyên suất cho người đang chờ (không giảm `dangChay`)
    else dangChay--;
  };
  if (dangChay < gioiHan.songSong) {
    dangChay++;
    dinh = Math.max(dinh, dangChay);
    return tra;
  }
  if (hangDoi.length >= gioiHan.hangCho) throw new MediaError("BUSY", "Hệ thống đang xử lý nhiều ảnh — thử lại sau ít giây.");
  await new Promise<void>((xong) => hangDoi.push(xong));
  dinh = Math.max(dinh, dangChay);
  return tra;
}

/** Chỉ cho test/quan sát. */
export const thongKeSharp = () => ({ dangChay, choDoi: hangDoi.length, dinh, ...gioiHan });
export function datGioiHanSharp(g: { songSong: number; hangCho: number }): void {
  gioiHan = g;
  dinh = 0;
}

export async function xuLyAnh(goc: Uint8Array): Promise<AnhDaXuLy> {
  kiemTraAnh(goc); // ném MediaError nếu không đạt (magic, byte, megapixel) — RẺ, làm TRƯỚC khi chiếm suất sharp
  const roi = await vaoCho();
  try {
    const { data, info } = await sharp(goc, {
      limitInputPixels: ANH_TOI_DA_MEGAPIXEL * 1e6,
      failOn: "error",
      animated: false,
    })
      .rotate() // áp dụng hướng EXIF TRƯỚC khi bỏ EXIF — ảnh không bị xoay sai
      .resize({ width: ANH_CANH_DAI_TOI_DA, height: ANH_CANH_DAI_TOI_DA, fit: "inside", withoutEnlargement: true })
      .webp({ quality: ANH_CHAT_LUONG_WEBP }) // KHÔNG `.withMetadata()`/`.keepExif()`: metadata bị bỏ mặc định
      .toBuffer({ resolveWithObject: true });
    if (info.width < 1 || info.height < 1) throw new Error("kích thước rỗng");
    return { bytes: data, mime: "image/webp", ext: "webp", width: info.width, height: info.height, sha256: createHash("sha256").update(data).digest("hex") };
  } catch (e) {
    if (e instanceof MediaError) throw e;
    throw new MediaError("INVALID_FILE", "Không giải mã được ảnh (tệp hỏng hoặc không phải ảnh thật)");
  } finally {
    roi();
  }
}
