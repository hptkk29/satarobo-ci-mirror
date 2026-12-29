// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://satarobo.vn/suc-khoe"}
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { KhoiTaiKhoanGiaDinh } from "./khoi-tai-khoan-gia-dinh";

afterEach(cleanup);

describe("KhoiTaiKhoanGiaDinh — host satarobo.vn (PROD) có cổng thật", () => {
  it("hai liên kết là URL TUYỆT ĐỐI tới host cổng (đúng đích quà, không qua /login host công khai vốn làm mất đích)", () => {
    render(<KhoiTaiKhoanGiaDinh />);
    expect(screen.getByRole("link", { name: "Mở quà trong tài khoản" }).getAttribute("href")).toBe("https://hocvien.satarobo.vn/qua-tang");
    expect(screen.getByRole("link", { name: "Kích hoạt tài khoản" }).getAttribute("href")).toBe("https://hocvien.satarobo.vn/kich-hoat");
    const href = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(href).not.toContain("/login");
    expect(href).not.toContain("/kich-hoat");
  });
});
