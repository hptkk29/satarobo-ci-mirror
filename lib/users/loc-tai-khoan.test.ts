import { describe, expect, it } from "vitest";
import { duongVeSauDatLai, khopTaiKhoan, trangThaiTaiKhoan } from "./loc-tai-khoan";

const tk = { phone: "84905000529", chu: ["Võ Thị Kim Phụng", null, "Phạm Phước Tân"] };

describe("lọc tài khoản", () => {
  it.each(["0905000529", "84905000529", "+84 905 000 529", "0905 000 529", "905000529", "0905"])(
    "[LTK-01] tìm theo SĐT: %s",
    (q) => expect(khopTaiKhoan(tk, q)).toBe(true),
  );
  it.each(["kim phụng", "KIM PHUNG", "phung vo", "phuoc tan", "", "  "])("[LTK-02] tìm theo chữ: '%s'", (q) =>
    expect(khopTaiKhoan(tk, q)).toBe(true),
  );
  it.each(["0905111222", "Nguyễn"])("[LTK-03] không khớp: %s", (q) => expect(khopTaiKhoan(tk, q)).toBe(false));
  it("[LTK-04] tài khoản không có SĐT vẫn tìm được, không ném lỗi", () => {
    expect(khopTaiKhoan({ phone: null, chu: ["a@b.vn"] }, "a@b")).toBe(true);
    expect(khopTaiKhoan({ phone: null, chu: ["a@b.vn"] }, "0905")).toBe(false);
  });
  it("[LTK-05] trạng thái", () => {
    expect(trangThaiTaiKhoan({ isActive: true, accountStatus: "ACTIVE" })).toBe("hoat-dong");
    expect(trangThaiTaiKhoan({ isActive: false, accountStatus: "PENDING_ACTIVATION" })).toBe("cho-kich-hoat");
    expect(trangThaiTaiKhoan({ isActive: false, accountStatus: "ACTIVE" })).toBe("da-khoa");
    expect(trangThaiTaiKhoan({ isActive: true, accountStatus: "DISABLED" })).toBe("da-khoa");
  });
  it("[LTK-06] đường về chỉ nhận giá trị đã biết", () => {
    expect(duongVeSauDatLai("phu-huynh", "84905000529")).toBe("/students/tai-khoan?status=all&q=84905000529");
    expect(duongVeSauDatLai("https://evil.example", null)).toBe("/users");
    expect(duongVeSauDatLai(undefined, null)).toBe("/users");
  });
});
