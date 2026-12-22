// lib/media/kiem-tra-anh.ts — kiểm tệp ảnh tải lên bằng BYTE, không tin tên tệp / Content-Type (ADR-PS-01 §3.3 #3).
// THUẦN. Chỉ JPG/PNG/WebP/AVIF; từ chối SVG, GIF (động) & mọi thứ khác; đọc kích thước từ header để chặn "bom giải nén" (> 40 MP).
//
// ⚠️ GIỚI HẠN: KHÔNG mã hoá lại ảnh (thư viện `sharp` chưa là phụ thuộc trực tiếp trong package.json — thêm = hỏi Owner).
// Nghĩa là EXIF/GPS và dữ liệu thừa trong tệp gốc CHƯA bị gỡ ⇒ `lib/media/co.ts` CHẶN bật kho ảnh ở PROD cho tới khi có bước đó.
import { createHash, randomBytes } from "node:crypto";
import { MediaError } from "./store";

export const ANH_TOI_DA_BYTE = 10 * 1024 * 1024;
export const ANH_TOI_DA_MEGAPIXEL = 40;

export type LoaiAnh = "jpeg" | "png" | "webp" | "avif";
const EXT: Record<LoaiAnh, string> = { jpeg: "jpg", png: "png", webp: "webp", avif: "avif" };
const MIME: Record<LoaiAnh, string> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif" };

export type ThongTinAnh = { loai: LoaiAnh; ext: string; mime: string; width: number; height: number; bytes: number; sha256: string };

const u16be = (b: Uint8Array, o: number) => (b[o]! << 8) | b[o + 1]!;
const u32be = (b: Uint8Array, o: number) => ((b[o]! << 24) | (b[o + 1]! << 16) | (b[o + 2]! << 8) | b[o + 3]!) >>> 0;
const u16le = (b: Uint8Array, o: number) => b[o]! | (b[o + 1]! << 8);
const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));

function nhanDang(b: Uint8Array): LoaiAnh | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 8 && b[0] === 0x89 && ascii(b, 1, 3) === "PNG" && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "png";
  if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "webp";
  // AVIF = ISOBMFF: `....ftyp` + thương hiệu chính avif/avis (hoặc thương hiệu tương thích có avif).
  if (b.length >= 16 && ascii(b, 4, 4) === "ftyp") {
    const hop = ["avif", "avis"];
    if (hop.includes(ascii(b, 8, 4))) return "avif";
    const dai = Math.min(u32be(b, 0), 64);
    for (let o = 16; o + 4 <= dai; o += 4) if (hop.includes(ascii(b, o, 4))) return "avif";
  }
  return null;
}

function kichThuoc(b: Uint8Array, loai: LoaiAnh): { width: number; height: number } | null {
  switch (loai) {
    case "png":
      return b.length >= 24 && ascii(b, 12, 4) === "IHDR" ? { width: u32be(b, 16), height: u32be(b, 20) } : null;
    case "avif": {
      // Hộp `ispe` (kích thước ảnh): lấy cái LỚN NHẤT trong 256 KB đầu (ảnh chính/thumbnail) để chặn bom giải nén.
      const gioiHan = Math.min(b.length - 12, 256 * 1024);
      let tot: { width: number; height: number } | null = null;
      for (let o = 4; o < gioiHan; o++) {
        if (b[o] === 0x69 && b[o + 1] === 0x73 && b[o + 2] === 0x70 && b[o + 3] === 0x65) {
          const w = u32be(b, o + 8);
          const h = u32be(b, o + 12);
          if (w > 0 && h > 0 && (!tot || w * h > tot.width * tot.height)) tot = { width: w, height: h };
        }
      }
      return tot;
    }
    case "jpeg": {
      let o = 2;
      while (o + 9 < b.length) {
        if (b[o] !== 0xff) return null;
        const m = b[o + 1]!;
        if (m === 0xff) {
          o++;
          continue;
        }
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { height: u16be(b, o + 5), width: u16be(b, o + 7) };
        if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) {
          o += 2;
          continue;
        }
        o += 2 + u16be(b, o + 2);
      }
      return null;
    }
    case "webp": {
      const kind = ascii(b, 12, 4);
      if (kind === "VP8X" && b.length >= 30) return { width: 1 + (b[24]! | (b[25]! << 8) | (b[26]! << 16)), height: 1 + (b[27]! | (b[28]! << 8) | (b[29]! << 16)) };
      if (kind === "VP8 " && b.length >= 30) return { width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff };
      if (kind === "VP8L" && b.length >= 25 && b[20] === 0x2f) {
        const v = b[21]! | (b[22]! << 8) | (b[23]! << 16) | (b[24]! << 24);
        return { width: 1 + (v & 0x3fff), height: 1 + ((v >>> 14) & 0x3fff) };
      }
      return null;
    }
  }
}

/** Kiểm byte ảnh; ném `MediaError` nếu không đạt. */
export function kiemTraAnh(bytes: Uint8Array, toiDaByte: number = ANH_TOI_DA_BYTE): ThongTinAnh {
  if (bytes.length === 0) throw new MediaError("INVALID_FILE", "Tệp rỗng");
  if (bytes.length > toiDaByte) throw new MediaError("TOO_LARGE", `Ảnh vượt ${Math.round(toiDaByte / 1024 / 1024)} MB`);
  const loai = nhanDang(bytes);
  if (!loai) throw new MediaError("INVALID_FILE", "Chỉ nhận ảnh JPG, PNG, WebP hoặc AVIF");
  const kt = kichThuoc(bytes, loai);
  if (!kt || kt.width < 1 || kt.height < 1) throw new MediaError("INVALID_FILE", "Không đọc được kích thước ảnh");
  if ((kt.width * kt.height) / 1e6 > ANH_TOI_DA_MEGAPIXEL) throw new MediaError("INVALID_FILE", `Ảnh quá lớn (> ${ANH_TOI_DA_MEGAPIXEL} megapixel)`);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  return { loai, ext: EXT[loai], mime: MIME[loai], width: kt.width, height: kt.height, bytes: bytes.length, sha256 };
}

/** Khoá do MÁY CHỦ sinh ngẫu nhiên: `news/<2 hex>/<32 hex>.<ext>` — KHÔNG BAO GIỜ dùng tên tệp/đuôi do người gửi. Chống trùng bằng `sha256` ở DB. */
export function khoaNgauNhien(ext: string): string {
  const r = randomBytes(16).toString("hex");
  return `news/${r.slice(0, 2)}/${r}.${ext}`;
}
