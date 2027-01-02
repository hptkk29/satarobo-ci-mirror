// @vitest-environment jsdom
/** [GGD-WOW-404] 404 khu quà: cờ V2 bật ⇒ có lời giải thích + lối đi theo cờ tính năng; cờ tắt ⇒ đúng trang 404 cũ. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/app/(public)/not-found", () => ({ default: () => <div data-testid="trang-404-cu" /> }));

import KhongMoDuocQua from "./not-found";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const lienKet = () => screen.queryAllByRole("link").map((a) => a.getAttribute("href"));

describe("[GGD-WOW-404]", () => {
  it("cờ V2 bật: giải thích, chỉ đưa tới tính năng ĐANG bật", () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    vi.stubEnv("DISC_ENABLED", "true");
    vi.stubEnv("SUC_KHOE_ENABLED", "false");
    vi.stubEnv("TU_SACH_ENABLED", "true");
    render(<KhongMoDuocQua />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Chưa có quà để mở ở đây");
    expect(lienKet()).toEqual(["/disc", "/tu-sach", "/"]);
    expect(screen.queryByTestId("trang-404-cu")).toBeNull();
  });

  it("cờ V2 tắt: y như cũ", () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    render(<KhongMoDuocQua />);
    expect(screen.getByTestId("trang-404-cu")).toBeTruthy();
    expect(screen.queryByRole("heading")).toBeNull();
  });
});
