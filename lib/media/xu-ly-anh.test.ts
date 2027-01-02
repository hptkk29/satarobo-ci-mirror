import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { datGioiHanSharp, thongKeSharp, xuLyAnh } from "./xu-ly-anh";
import { MediaError } from "./store";

const loi = async (fn: () => unknown): Promise<MediaError> => {
  try {
    await fn();
  } catch (e) {
    if (e instanceof MediaError) return e;
    throw e;
  }
  throw new Error("đáng lẽ phải ném MediaError");
};

/** JPEG thật có EXIF (tác giả + GPS + hướng xoay 6 = xoay 90°) — để chứng minh sharp gỡ sạch. */
async function jpegCoExif(w = 400, h = 200): Promise<Buffer> {
  return sharp({ create: { width: w, height: h, channels: 3, background: { r: 200, g: 40, b: 40 } } })
    .jpeg()
    .withExif({
      IFD0: { Copyright: "BI-MAT-TAC-GIA" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "16/1 3/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "108/1 12/1 0/1" },
    })
    .withMetadata({ orientation: 6 }) // sharp chỉ ghi hướng xoay qua withMetadata
    .toBuffer();
}

describe("xuLyAnh (sharp): mã hoá lại + gỡ EXIF/GPS", () => {
  it("[CẤY-ĐỎ EXIF] đầu vào CÓ EXIF/GPS ⇒ đầu ra WebP KHÔNG còn EXIF; byte gốc không bao giờ được giữ", async () => {
    const goc = await jpegCoExif();
    const metaGoc = await sharp(goc).metadata();
    expect(metaGoc.exif).toBeDefined(); // chứng minh đầu vào thật sự có EXIF
    expect(goc.toString("latin1")).toContain("BI-MAT-TAC-GIA");

    const r = await xuLyAnh(goc);
    const meta = await sharp(r.bytes).metadata();
    expect([r.mime, r.ext, meta.format]).toEqual(["image/webp", "webp", "webp"]);
    expect(meta.exif).toBeUndefined();
    expect(meta.icc).toBeUndefined();
    expect(r.bytes.toString("latin1")).not.toContain("BI-MAT-TAC-GIA");
    expect(r.bytes.equals(goc)).toBe(false);
    expect(r.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
  it("áp hướng EXIF TRƯỚC khi bỏ EXIF (ảnh 400×200 hướng 6 ⇒ 200×400)", async () => {
    const r = await xuLyAnh(await jpegCoExif(400, 200));
    expect([r.width, r.height]).toEqual([200, 400]);
  });
  it("thu nhỏ về cạnh dài tối đa 1600, không phóng to ảnh nhỏ", async () => {
    const lon = await sharp({ create: { width: 5000, height: 1000, channels: 3, background: "#fff" } }).png().toBuffer();
    const r = await xuLyAnh(lon);
    expect([r.width, r.height]).toEqual([1600, 320]);
    const nho = await sharp({ create: { width: 100, height: 50, channels: 3, background: "#fff" } }).png().toBuffer();
    expect((await xuLyAnh(nho)).width).toBe(100);
  });
  it("nhận PNG, WebP, AVIF thật; mọi đầu ra đều WebP", async () => {
    const base = sharp({ create: { width: 64, height: 64, channels: 4, background: { r: 0, g: 128, b: 255, alpha: 0.5 } } });
    for (const [ten, buf] of [
      ["png", await base.clone().png().toBuffer()],
      ["webp", await base.clone().webp().toBuffer()],
      ["avif", await base.clone().avif().toBuffer()],
    ] as const) {
      const r = await xuLyAnh(buf);
      expect(r.ext, ten).toBe("webp");
      expect(r.width, ten).toBe(64);
    }
  });
  it("[CẤY-ĐỎ magic bytes giả] đúng chữ ký PNG nhưng thân là rác / là SVG / là script ⇒ INVALID_FILE (không phải 500)", async () => {
    const chuKy = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ihdr = Buffer.alloc(25);
    ihdr.writeUInt32BE(13, 0);
    ihdr.write("IHDR", 4, "ascii");
    ihdr.writeUInt32BE(100, 8);
    ihdr.writeUInt32BE(100, 12);
    const gia = Buffer.concat([chuKy, ihdr, Buffer.from("<script>alert(1)</script>".repeat(10))]);
    expect((await loi(() => xuLyAnh(gia))).code).toBe("INVALID_FILE");
    expect((await loi(() => xuLyAnh(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>')))).code).toBe("INVALID_FILE");
    expect((await loi(() => xuLyAnh(Buffer.from("GIF89a;")))).code).toBe("INVALID_FILE");
  });
  it("[CẤY-ĐỎ magic bytes] định dạng THẬT nhưng ngoài danh sách cho phép (GIF, TIFF, SVG thật) bị từ chối dù sharp đọc được", async () => {
    const goc = () => sharp({ create: { width: 32, height: 32, channels: 3, background: "#123456" } });
    const gif = await goc().gif().toBuffer();
    const tiff = await goc().tiff().toBuffer();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="red"/></svg>');
    expect((await loi(() => xuLyAnh(gif))).code).toBe("INVALID_FILE");
    expect((await loi(() => xuLyAnh(tiff))).code).toBe("INVALID_FILE");
    expect((await loi(() => xuLyAnh(svg))).code).toBe("INVALID_FILE");
  });
  it("header khai 20000×20000 ⇒ bị chặn TRƯỚC khi giải mã (bom giải nén)", async () => {
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#000" } }).png().toBuffer();
    png.writeUInt32BE(20000, 16);
    png.writeUInt32BE(20000, 20);
    expect((await loi(() => xuLyAnh(png))).code).toBe("INVALID_FILE");
  });

  it("[CẤY-ĐỎ semaphore] 10 lượt xử lý ĐỒNG THỜI nhưng không bao giờ có quá `songSong` lượt sharp chạy cùng lúc (trần RAM, không chỉ trần mỗi ảnh)", async () => {
    datGioiHanSharp({ songSong: 2, hangCho: 50 });
    const buf = await sharp({ create: { width: 600, height: 400, channels: 3, background: "#456" } }).png().toBuffer();
    const kq = await Promise.all(Array.from({ length: 10 }, () => xuLyAnh(buf)));
    expect(kq.length).toBe(10);
    const t = thongKeSharp();
    expect(t.dinh).toBeLessThanOrEqual(2);
    expect(t.dinh).toBeGreaterThanOrEqual(1);
    expect([t.dangChay, t.choDoi]).toEqual([0, 0]); // xong hết là trả hết suất
    datGioiHanSharp({ songSong: 2, hangCho: 16 });
  });
  it("hàng chờ đầy ⇒ BUSY (không dồn RAM); các lượt đã nhận vẫn xong và suất được trả lại", async () => {
    datGioiHanSharp({ songSong: 1, hangCho: 1 });
    const buf = await sharp({ create: { width: 1200, height: 900, channels: 3, background: "#789" } }).png().toBuffer();
    const kq = await Promise.allSettled(Array.from({ length: 6 }, () => xuLyAnh(buf)));
    const busy = kq.filter((r) => r.status === "rejected" && (r.reason as { code?: string }).code === "BUSY").length;
    expect(busy).toBeGreaterThanOrEqual(3); // 1 chạy + 1 chờ, còn lại bị từ chối
    expect(kq.filter((r) => r.status === "fulfilled").length).toBeGreaterThanOrEqual(2);
    expect([thongKeSharp().dangChay, thongKeSharp().choDoi]).toEqual([0, 0]);
    datGioiHanSharp({ songSong: 2, hangCho: 16 });
  });
  it("ảnh hỏng KHÔNG làm rò suất sharp (finally trả suất)", async () => {
    datGioiHanSharp({ songSong: 1, hangCho: 4 });
    const chuKy = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ihdr = Buffer.alloc(25);
    ihdr.writeUInt32BE(13, 0);
    ihdr.write("IHDR", 4, "ascii");
    ihdr.writeUInt32BE(40, 8);
    ihdr.writeUInt32BE(40, 12);
    const gia = Buffer.concat([chuKy, ihdr, Buffer.from("rac".repeat(50))]);
    for (let i = 0; i < 3; i++) expect((await loi(() => xuLyAnh(gia))).code).toBe("INVALID_FILE");
    expect(thongKeSharp().dangChay).toBe(0);
    datGioiHanSharp({ songSong: 2, hangCho: 16 });
  });
});
