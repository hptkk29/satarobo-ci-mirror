// FA2 W3b (F2) — bảng đường: chỉ route ảnh trang Tủ sách (công khai) bị lột Set-Cookie. Ca [W3B-12].
import { describe, expect, it } from "vitest";
import { laTuyenKhongDatCookie } from "@/lib/auth/tuyen-khong-dat-cookie";

describe("[W3B-12] laTuyenKhongDatCookie", () => {
  it.each(["/api/tu-sach/trang/2/1", "/api/tu-sach/trang/2/3", "/api/tu-sach/trang/12/40", "/api/tu-sach/trang/1/9999"])("%s ⇒ true", (p) => {
    expect(laTuyenKhongDatCookie(p)).toBe(true);
  });

  it.each([
    "/api/tu-sach/tai/2", // tải về: có kiểm quyền theo người
    "/api/tu-sach/trang/2", // thiếu số trang
    "/api/tu-sach/trang/2/3/x", // thừa đoạn
    "/api/tu-sach/trang/2/3/",
    "/api/tu-sach/trang/a/3",
    "/api/tu-sach/trang/1234/3", // số sách > 3 chữ số (route trả 404 — không cần)
    "/api/auth/csrf",
    "/api/auth/session",
    "/login",
    "/portal/qua-tang",
    "/api/disc/dia-chi",
    "/",
    "",
  ])("%j ⇒ false", (p) => {
    expect(laTuyenKhongDatCookie(p)).toBe(false);
  });

  it("đầu vào sai kiểu ⇒ false", () => {
    expect(laTuyenKhongDatCookie(undefined as unknown as string)).toBe(false);
    expect(laTuyenKhongDatCookie(null as unknown as string)).toBe(false);
  });
});
