// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://www.satarobo.vn/tu-sach"}
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { KhoiKhamPhaQua } from "./khoi-kham-pha-qua";

afterEach(cleanup);

describe("[HF5-W5] PROD (www.satarobo.vn): CTA «Khám phá bộ quà tặng» vào hộp quà host cổng", () => {
  it("bản gọn: nút là URL tuyệt đối https://hocvien.satarobo.vn/qua-tang (cổng tự đá /login?callbackUrl=/qua-tang khi chưa đăng nhập)", () => {
    render(<KhoiKhamPhaQua nguon="tu-sach" bien="gon" />);
    const nut = screen.getByRole("link", { name: /Khám phá bộ quà tặng/ });
    expect(nut.getAttribute("href")).toBe("https://hocvien.satarobo.vn/qua-tang");
    expect(nut.tagName).toBe("A");
  });
});
