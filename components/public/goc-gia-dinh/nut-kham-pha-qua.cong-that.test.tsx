// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://www.satarobo.vn/tu-sach"}
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { KhoiKhamPhaQua } from "./khoi-kham-pha-qua";

afterEach(cleanup);

describe("[ĐẢO HF5 §3, Owner 19/12/2026] PROD (www.satarobo.vn): khối quà KHÔNG đưa khách sang Cổng PH", () => {
  it("bản gọn: nút «Xem các bộ quà khác» là đường nội bộ /goc-gia-dinh (không còn https://hocvien.satarobo.vn/qua-tang ⇒ không bị đá ra form đăng nhập)", () => {
    const { container } = render(<KhoiKhamPhaQua nguon="tu-sach" bien="gon" />);
    const nut = screen.getByRole("link", { name: /Xem các bộ quà khác/ });
    expect(nut.getAttribute("href")).toBe("/goc-gia-dinh");
    expect(nut.tagName).toBe("A");
    expect(container.innerHTML).not.toContain("hocvien.satarobo.vn");
  });
});
