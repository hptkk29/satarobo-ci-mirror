import { describe, expect, it } from "vitest";
import { phanTichGhiDe } from "./ghi-de-thuan";
import { phanTichLichSu } from "./nhap-thuan";
import { khoaKhoKhiXuatBan, laAnhChayHopLe, maTepCuaGiaTriNhap, maTepNhap, nhanDangAnh, phanTichNhap, phanTichTep, dongGoiTep } from "./tep-nhap-thuan";

const H = ["cdn.satarobo.vn"];
const M = "0123456789abcdef0123456789abcdef";
const U = `/api/pub-anh/tep-nhap/${M}`;

describe("[TNT] tệp nháp riêng tư — phần thuần", () => {
  it("[TNT-01] maTepNhap chỉ nhận đúng dạng /api/pub-anh/tep-nhap/<32 hex>", () => {
    expect(maTepNhap(U)).toBe(M);
    for (const sai of [`${U}?x=1`, `${U}/`, `https://cdn.satarobo.vn${U}`, `/api/pub-anh/tep-nhap/${M.toUpperCase()}`, `/api/pub-anh/tep-nhap/${M.slice(1)}`, `/api/pub-anh/tep-nhap/../${M}`, null, undefined])
      expect(maTepNhap(sai as string)).toBeNull();
  });

  it("[TNT-02] nhanDangAnh theo byte đầu, không tin tên/kiểu", () => {
    expect(nhanDangAnh(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(nhanDangAnh(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(nhanDangAnh(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(nhanDangAnh(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(nhanDangAnh(new TextEncoder().encode("GIF89a"))).toBeNull();
    expect(nhanDangAnh(new Uint8Array())).toBeNull();
  });

  it("[TNT-03] phanTichNhap nhận URL nội bộ (chỉ cho NHÁP), kích thước phải hợp lệ", () => {
    expect(phanTichNhap(JSON.stringify({ url: U, w: 1200, h: 1600 }), H)).toEqual({ loai: "anh", anh: { url: U, w: 1200, h: 1600 } });
    expect(phanTichNhap(JSON.stringify({ url: U, w: 5, h: 1600 }), H)).toBeNull();
    expect(phanTichNhap(JSON.stringify({ macDinh: true }), H)).toEqual({ loai: "mac-dinh" });
    expect(phanTichNhap("hỏng", H)).toBeNull();
  });

  it("[TNR-04] URL nội bộ KHÔNG BAO GIỜ hợp lệ cho bản chạy / lịch sử", () => {
    expect(phanTichGhiDe(JSON.stringify({ url: U, w: 1200, h: 1600 }), H)).toBeNull();
    expect(phanTichLichSu(JSON.stringify([{ url: U, w: 1200, h: 1600, luc: "2026-12-05T00:00:00Z" }]), H)).toEqual([]);
    expect(laAnhChayHopLe(U, H)).toBe(false);
    expect(laAnhChayHopLe("https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-x-1.webp", H)).toBe(true);
  });

  it("[TNT-05] maTepCuaGiaTriNhap + đóng gói tệp", () => {
    expect(maTepCuaGiaTriNhap(JSON.stringify({ url: U, w: 1, h: 1 }))).toBe(M);
    expect(maTepCuaGiaTriNhap(JSON.stringify({ macDinh: true }))).toBeNull();
    expect(maTepCuaGiaTriNhap(null)).toBeNull();
    const t = { mime: "image/webp" as const, b64: "QUJD", luc: "2026-12-05T00:00:00Z" };
    expect(phanTichTep(dongGoiTep(t))).toEqual(t);
    expect(phanTichTep(JSON.stringify({ ...t, mime: "image/svg+xml" }))).toBeNull();
  });

  it("[TNT-06] khoá R2 khi xuất bản nằm trong uploads/images với tiền tố anh-public-", () => {
    expect(khoaKhoKhiXuatBan("lien-he/co-so/anh/cs1", "image/png", new Date("2026-12-05T00:00:00Z"), "deadbeef")).toBe("uploads/images/2026-12/anh-public-lienheco-deadbeef.png");
    expect(khoaKhoKhiXuatBan("659c303937fe76b0d2be11b04c59889e", "image/webp", new Date("2026-12-05T00:00:00Z"), "0011aabb")).toBe("uploads/images/2026-12/anh-public-659c3039-0011aabb.webp");
  });
});
