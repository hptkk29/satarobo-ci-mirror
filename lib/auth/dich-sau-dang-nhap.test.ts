import { describe, expect, it } from "vitest";
import { DICH_MAC_DINH, dichSauDangNhap } from "./dich-sau-dang-nhap";

describe("dichSauDangNhap", () => {
  it("[DSD-01] đích nội bộ hợp lệ giữ nguyên; rỗng/không phải chuỗi ⇒ mặc định", () => {
    expect(dichSauDangNhap("/portal?a=1")).toBe("/portal?a=1");
    expect(dichSauDangNhap("/leads/123")).toBe("/leads/123");
    for (const x of [null, undefined, "", 5, ["/portal"], {}]) expect(dichSauDangNhap(x)).toBe(DICH_MAC_DINH);
  });

  it("[DSD-02] mọi cách đi ra ngoài site ⇒ mặc định", () => {
    for (const x of [
      "https://ke-xau.test",
      "//ke-xau.test",
      "/\\ke-xau.test",
      "/\t/ke-xau.test",
      "/\n/ke-xau.test",
      "/\r/ke-xau.test",
      "/a/..//ke-xau.test", // qua sanitizeCallbackUrl nhưng GỠ dấu chấm thành "//ke-xau.test"
      "javascript:alert(1)",
      "relative/path",
    ]) {
      expect(dichSauDangNhap(x), JSON.stringify(x)).toBe(DICH_MAC_DINH);
    }
  });

  it("[DSD-02b] dấu chấm mã hoá (%2e%2e) được gỡ rồi KIỂM LẠI: kết quả luôn ở trong site", () => {
    const r = dichSauDangNhap("/a/%2e%2e//ke-xau.test");
    expect(r).toMatch(/^\/(?!\/)/);
    expect(new URL(r, "https://satarobo.vn").origin).toBe("https://satarobo.vn");
  });

  it("[DSD-03] kết quả luôn ASCII, một dấu / đầu, ≤ 2048; chữ có dấu được percent-encode", () => {
    const r = dichSauDangNhap("/portal/bài tập?lớp=Đà Nẵng");
    expect(r).toBe("/portal/b%C3%A0i%20t%E1%BA%ADp?l%E1%BB%9Bp=%C4%90%C3%A0%20N%E1%BA%B5ng");
    expect(r).toMatch(/^\/(?!\/)[\x21-\x7e]*$/);
    expect(dichSauDangNhap("/" + "a".repeat(3000))).toBe(DICH_MAC_DINH);
  });

  it("[DSD-04] đích đã mã hoá được đưa lại qua hàm này vẫn nguyên (ô ẩn của biểu mẫu → POST)", () => {
    const lan1 = dichSauDangNhap("/portal/bài tập");
    expect(dichSauDangNhap(lan1)).toBe(lan1);
  });
});
