/**
 * [ONL-AB-*] Ảnh bìa khoá Online — phần thuần (Owner 22/12/2026): khoá kho đúng một dạng, đúng khoá học; nhận dạng ảnh theo byte đầu tệp.
 */
import { describe, expect, it } from "vitest";
import { datAnhBiaSchema, laKhoaAnhBia, nhanDangAnh, taoKhoaAnhBia } from "./anh-bia";

const UUID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const KHOA = `onl/anh-bia/khoa1/${UUID}.png`;

describe("[ONL-AB-01] khoá ảnh bìa", () => {
  it("[ONL-AB-01a] máy chủ sinh đúng dạng `onl/anh-bia/<courseId>/<uuid>.<đuôi theo MIME>`", () => {
    expect(taoKhoaAnhBia("khoa1", "image/png", UUID)).toBe(KHOA);
    expect(taoKhoaAnhBia("khoa1", "image/jpeg", UUID)).toBe(`onl/anh-bia/khoa1/${UUID}.jpg`);
    expect(taoKhoaAnhBia("khoa1", "image/webp", UUID)).toBe(`onl/anh-bia/khoa1/${UUID}.webp`);
    expect(() => taoKhoaAnhBia("khoa/../x", "image/png", UUID)).toThrow();
  });

  it("[ONL-AB-01b] chỉ nhận đúng vùng + đúng khoá học; loại khoá video/bài riêng, đuôi lạ, đi ngược thư mục, URL", () => {
    expect(laKhoaAnhBia(KHOA)).toBe(true);
    expect(laKhoaAnhBia(KHOA, "khoa1")).toBe(true);
    expect(laKhoaAnhBia(KHOA, "khoa2")).toBe(false);
    for (const xau of [
      `online/video/khoa1/bai1/${UUID}.mp4`,
      `onl/anh-bia/khoa1/${UUID}.svg`,
      `onl/anh-bia/khoa1/../khoa2/${UUID}.png`,
      `onl/anh-bia/khoa1/abc.png`,
      `https://cdn.example/${KHOA}`,
      `/${KHOA}`,
      `${KHOA}?x=1`,
      `uploads/images/2026-12/a.png`,
      null,
      42,
    ]) expect(laKhoaAnhBia(xau), String(xau)).toBe(false);
  });
});

describe("[ONL-AB-02] nhận dạng ảnh theo byte đầu tệp", () => {
  const b = (...x: number[]) => new Uint8Array(x);
  const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
  it("JPEG / PNG / WebP được nhận", () => {
    expect(nhanDangAnh(b(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(nhanDangAnh(b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe("image/png");
    expect(nhanDangAnh(b(...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WEBPVP8 ")))).toBe("image/webp");
  });
  it("🔴 SVG, HTML, GIF, tệp rỗng, RIFF không phải WebP ⇒ null", () => {
    expect(nhanDangAnh(b(...ascii('<svg xmlns="http://www.w3.org/2000/svg">')))).toBeNull();
    expect(nhanDangAnh(b(...ascii("<html><script>")))).toBeNull();
    expect(nhanDangAnh(b(...ascii("GIF89a")))).toBeNull();
    expect(nhanDangAnh(b())).toBeNull();
    expect(nhanDangAnh(b(...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WAVE")))).toBeNull();
  });
});

describe("[ONL-AB-03] schema đặt / gỡ ảnh bìa", () => {
  it("nhận khoá của chính khoá học và `null` (gỡ)", () => {
    expect(datAnhBiaSchema.safeParse({ courseId: "khoa1", coverImageKey: KHOA }).success).toBe(true);
    expect(datAnhBiaSchema.safeParse({ courseId: "khoa1", coverImageKey: null }).success).toBe(true);
  });
  it("🔴 khoá ảnh của khoá học KHÁC, khoá ngoài vùng, trường thừa ⇒ từ chối", () => {
    expect(datAnhBiaSchema.safeParse({ courseId: "khoa2", coverImageKey: KHOA }).success).toBe(false);
    expect(datAnhBiaSchema.safeParse({ courseId: "khoa1", coverImageKey: "online/video/khoa1/b/x.mp4" }).success).toBe(false);
    expect(datAnhBiaSchema.safeParse({ courseId: "khoa1", coverImageKey: KHOA, name: "x" }).success).toBe(false);
  });
});
