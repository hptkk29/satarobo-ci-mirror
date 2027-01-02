import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { khoaNgauNhien, kiemTraAnh } from "./kiem-tra-anh";
import { taoKhoDia } from "./local-disk-store";
import { MediaError } from "./store";

/** PNG tối thiểu hợp lệ về header: chữ ký + IHDR(w×h) — đủ cho kiểm byte, không cần giải mã. */
function png(w: number, h: number, extra = 0): Uint8Array {
  const b = new Uint8Array(33 + extra);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  b.set([0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 8);
  new DataView(b.buffer).setUint32(16, w);
  new DataView(b.buffer).setUint32(20, h);
  return b;
}
const gif = (w: number, h: number) => new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, w & 255, w >> 8, h & 255, h >> 8, 0, 0]);

/** AVIF tối thiểu về header: hộp ftyp(avif) + hộp ispe(w×h) — đủ cho kiểm byte. */
function avif(w: number, h: number): Uint8Array {
  const b = new Uint8Array(64);
  const dv = new DataView(b.buffer);
  dv.setUint32(0, 24); // size ftyp
  b.set([0x66, 0x74, 0x79, 0x70], 4); // ftyp
  b.set([0x61, 0x76, 0x69, 0x66], 8); // major brand avif
  b.set([0x61, 0x76, 0x69, 0x66], 16); // compat brand
  dv.setUint32(24, 20); // size ispe
  b.set([0x69, 0x73, 0x70, 0x65], 28); // ispe
  dv.setUint32(36, w);
  dv.setUint32(40, h);
  return b;
}

const dir = mkdtempSync(path.join(tmpdir(), "news-media-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const loi = async (fn: () => unknown): Promise<MediaError> => {
  try {
    await fn();
  } catch (e) {
    if (e instanceof MediaError) return e;
    throw e;
  }
  throw new Error("đáng lẽ phải ném MediaError");
};

describe("kiểm ảnh bằng byte", () => {
  it("nhận PNG và AVIF, đọc đúng kích thước; từ chối GIF (động)", async () => {
    const i = kiemTraAnh(png(800, 450));
    expect([i.loai, i.width, i.height, i.ext]).toEqual(["png", 800, 450, "png"]);
    const a = kiemTraAnh(avif(1200, 630));
    expect([a.loai, a.width, a.height]).toEqual(["avif", 1200, 630]);
    expect((await loi(() => kiemTraAnh(gif(10, 20)))).code).toBe("INVALID_FILE");
  });
  it("KHÔNG tin tên tệp/Content-Type: SVG, HTML, PHP, EXE giả đuôi .png đều bị từ chối", async () => {
    const enc = (s: string) => new TextEncoder().encode(s);
    for (const s of ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', "<html></html>", "<?php system($_GET[0]);", "MZ\u0090\u0000"]) {
      expect((await loi(() => kiemTraAnh(enc(s)))).code, s).toBe("INVALID_FILE");
    }
    expect((await loi(() => kiemTraAnh(new Uint8Array()))).code).toBe("INVALID_FILE");
  });
  it("chặn ảnh quá nặng và ảnh megapixel khổng lồ (bom giải nén), cả PNG lẫn AVIF", async () => {
    expect((await loi(() => kiemTraAnh(png(10, 10, 20), 30))).code).toBe("TOO_LARGE");
    expect((await loi(() => kiemTraAnh(png(9000, 9000)))).code).toBe("INVALID_FILE");
    expect((await loi(() => kiemTraAnh(avif(9000, 9000)))).code).toBe("INVALID_FILE");
  });
  it("khoá do máy chủ sinh NGẪU NHIÊN, đúng dạng, không phụ thuộc đầu vào", () => {
    const a = khoaNgauNhien("webp");
    const b = khoaNgauNhien("webp");
    expect(a).toMatch(/^news\/[0-9a-f]{2}\/[0-9a-f]{32}\.webp$/);
    expect(a).not.toBe(b);
  });
});

describe("kho ảnh đĩa cục bộ", () => {
  const store = taoKhoDia(dir);
  it("[CẤY-ĐỎ path traversal] chặn khoá đi ra ngoài thư mục gốc", async () => {
    for (const k of ["../x", "news/../../x", "/etc/passwd", "news//x", "C:\\x", "news/ab c/x", "NEWS/x", "news/..%2f..%2fx", "news/%2e%2e/x"]) {
      expect((await loi(() => store.exists(k))).code, k).toBe("INVALID_KEY");
      expect((await loi(() => store.get(k))).code, k).toBe("INVALID_KEY");
      expect((await loi(() => store.put(k, new Uint8Array([1]), "image/webp"))).code, k).toBe("INVALID_KEY");
      expect((await loi(() => store.delete(k))).code, k).toBe("INVALID_KEY");
    }
  });
  it("ghi/đọc/xoá, đếm dung lượng; get khoá không có ⇒ null", async () => {
    const key = khoaNgauNhien("webp");
    await store.put(key, new Uint8Array([1, 2, 3]), "image/webp");
    await store.put(key, new Uint8Array([9, 9, 9, 9]), "image/webp"); // ghi lại cùng khoá: không-làm-gì
    expect([...(await store.get(key))!]).toEqual([1, 2, 3]);
    expect(await store.usage("news")).toEqual({ bytes: 3, objects: 1 });
    await store.delete(key);
    expect(await store.get(key)).toBeNull();
    await store.delete(key); // xoá lại không lỗi
  });

  it("[CẤY-ĐỎ staging] tệp ghi ở staging KHÔNG đọc được từ kho cho tới khi commitStaged; discardStaged xoá hẳn; commit lặp lại không lỗi", async () => {
    const key = khoaNgauNhien("webp");
    await store.stage(key, new Uint8Array([7, 7, 7]));
    expect(await store.exists(key)).toBe(false);
    expect(await store.get(key)).toBeNull();
    const dsKho: string[] = [];
    for await (const o of store.list("news")) dsKho.push(o.key);
    expect(dsKho).not.toContain(key);
    const dsStaging: string[] = [];
    for await (const o of store.listStaged()) dsStaging.push(o.key);
    expect(dsStaging).toContain(key);
    await store.commitStaged(key);
    expect([...(await store.get(key))!]).toEqual([7, 7, 7]);
    await store.commitStaged(key); // đã chuyển rồi: không lỗi
    const k2 = khoaNgauNhien("webp");
    await store.stage(k2, new Uint8Array([1]));
    await store.discardStaged(k2);
    await store.discardStaged(k2);
    await store.commitStaged(k2).then(
      () => { throw new Error("đáng lẽ lỗi: không còn tệp staging"); },
      (e: unknown) => expect((e as { code?: string }).code).toBe("ENOENT"),
    );
    await store.delete(key);
  });
  it("[CẤY-ĐỎ path traversal] khoá staging cũng bị chặn; `.staging` không thể đặt làm khoá kho", async () => {
    for (const k of ["../x", ".staging/news/ab/x.webp", "news/../../x", "/etc/passwd"]) {
      expect((await loi(() => store.stage(k, new Uint8Array([1])))).code, k).toBe("INVALID_KEY");
      expect((await loi(() => store.commitStaged(k))).code, k).toBe("INVALID_KEY");
      expect((await loi(() => store.discardStaged(k))).code, k).toBe("INVALID_KEY");
      expect((await loi(() => store.get(k))).code, k).toBe("INVALID_KEY");
    }
  });
});
