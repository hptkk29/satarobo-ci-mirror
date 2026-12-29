import { describe, expect, it } from "vitest";
import { tenLoiChao } from "./ten-loi-chao";

describe("[FA-TEN-CHAO-01] tên trong lời chào PH chưa có bé", () => {
  it("họ tên đã lưu ở hồ sơ thắng tên phiên (phiên còn giữ email cũ)", () => {
    expect(tenLoiChao({ hoTenHoSo: " Phụ huynh QA ", tenPhien: "qa451@example.invalid" })).toBe("Phụ huynh QA");
  });
  it("chưa lưu hồ sơ ⇒ tên phiên; không có gì ⇒ «Phụ huynh»", () => {
    expect(tenLoiChao({ hoTenHoSo: "", tenPhien: "Lan" })).toBe("Lan");
    expect(tenLoiChao({ hoTenHoSo: null, tenPhien: "   " })).toBe("Phụ huynh");
    expect(tenLoiChao({ hoTenHoSo: undefined, tenPhien: undefined })).toBe("Phụ huynh");
  });
});
