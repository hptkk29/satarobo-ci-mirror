/**
 * [HTL-L01..L04] Nhãn khối lớp của khoá online — Figma 324:14905 («Lớp 4–5 · 12 tháng · 890.000đ»).
 * Một hàm dùng cho tiêu đề trang khoá và dòng «Lớp» ở Tổng quan, để hai nơi không lệch nhau.
 */
import { describe, expect, it } from "vitest";
import { nhanLop } from "./hien-thi";

describe("nhanLop", () => {
  it("🔴 [HTL-L01] có cả hai đầu ⇒ «Lớp 4–5» (gạch nối en)", () => {
    expect(nhanLop(4, 5)).toBe("Lớp 4–5");
  });
  it("🔴 [HTL-L02] chỉ có đầu dưới ⇒ «Lớp 4»; hai đầu bằng nhau ⇒ «Lớp 4»", () => {
    expect(nhanLop(4, null)).toBe("Lớp 4");
    expect(nhanLop(4, 4)).toBe("Lớp 4");
  });
  it("[HTL-L03] không đặt lớp ⇒ null (không in «Lớp —» vào tiêu đề)", () => {
    expect(nhanLop(null, null)).toBeNull();
    expect(nhanLop(null, 5)).toBeNull();
  });
  it("[HTL-L04] lớp 0 hoặc âm không hợp lệ ⇒ null (cột là số nguyên nhưng không có lớp 0)", () => {
    expect(nhanLop(0, 5)).toBeNull();
  });
});
