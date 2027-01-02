// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
vi.mock("next/navigation", () => ({ notFound: () => notFound() }));
const co = vi.hoisted(() => ({ v2: true, chan: true }));
vi.mock("@/lib/flags", () => ({ isGocGiaDinhV2Enabled: () => co.v2 }));
vi.mock("@/lib/email/chan-gui-hoa-don", () => ({ chanGuiEmailHoaDon: () => ({ chan: co.chan }) }));

import Page, { metadata } from "./page";

beforeEach(() => {
  notFound.mockClear();
  co.v2 = true;
  co.chan = true;
});
afterEach(cleanup);

describe("[XTE-01] cổng", () => {
  it("cờ V2 tắt ⇒ notFound", () => {
    co.v2 = false;
    expect(() => Page()).toThrow("NEXT_NOT_FOUND");
  });
  it("môi trường PROD thật (không chặn email) ⇒ notFound dù cờ bật", () => {
    co.chan = false;
    expect(() => Page()).toThrow("NEXT_NOT_FOUND");
  });
  it("cờ bật + không phải PROD ⇒ hiển thị; noindex", () => {
    render(<Page />);
    expect(screen.getByText("Xem trước email Góc gia đình")).toBeTruthy();
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});

describe("[XTE-02] chuyển thư + biến thể + khổ", () => {
  it("chọn Sức khỏe cảnh báo hiện đúng tiêu đề/preheader/text; iframe srcDoc có sandbox rỗng, không script", () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: /Cảnh báo: dấu hiệu cần đi khám ngay/ }));
    expect(screen.getByTestId("xt-tieu-de").textContent).toBe("Thông tin an toàn quan trọng từ Sata Robo");
    expect(screen.getByTestId("xt-preheader").textContent).toContain("thông tin an toàn");
    expect(screen.getByTestId("xt-text").textContent).toContain("Hãy đến cơ sở y tế gần nhất."); // Owner 23/12/2026: không còn «Gọi 115»
    const f = document.querySelector("iframe")!;
    expect(f.getAttribute("sandbox")).toBe("");
    expect(f.getAttribute("srcdoc")).toContain("<!doctype html>");
    expect(f.getAttribute("srcdoc")).not.toMatch(/<script/i);
  });
  it("Desktop 600 ⇄ Mobile 375 đổi bề rộng iframe", () => {
    render(<Page />);
    const f = () => document.querySelector("iframe") as HTMLIFrameElement;
    expect(f().style.width).toBe("600px");
    fireEvent.click(screen.getByRole("button", { name: /Mobile/ }));
    expect(f().style.width).toBe("375px");
    expect(screen.getByRole("button", { name: /Mobile/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Desktop/ }));
    expect(f().style.width).toBe("600px");
  });
  it("liệt kê đủ mẫu: DISC đầy đủ/giới hạn, Sức khỏe (công cụ, cảnh báo), Tủ sách, E04, E05; mỗi mẫu chọn được và có bản text", () => {
    render(<Page />);
    for (const ten of [/DISC · báo cáo đầy đủ/, /DISC · báo cáo giới hạn/, /Sức khỏe — Giấc ngủ/, /Sức khỏe — BMI của trẻ/, /Cảnh báo: dấu hiệu cần đi khám ngay/, /Cảnh báo: nên gặp chuyên gia/, /Tủ sách · lớp 2/, /Tủ sách · lớp 4/, /Tủ sách · lớp 6/, /Tủ sách · chưa có lớp/, /Tủ sách · lớp 9/, /E04/, /E05/]) {
      fireEvent.click(screen.getByRole("button", { name: ten }));
      expect(screen.getByTestId("xt-text").textContent!.length).toBeGreaterThan(50);
    }
  });
  it("DISC: ba biến thể tài khoản — mới có mật khẩu demo, đã có KHÔNG có, không nhắc thì không có phần tài khoản", () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: /DISC · báo cáo đầy đủ/ }));
    fireEvent.click(screen.getByRole("button", { name: /PH mới được cấp tài khoản/ }));
    expect(screen.getByTestId("xt-text").textContent).toContain("MK-XXXX-DEMO");
    fireEvent.click(screen.getByRole("button", { name: /PH đã có tài khoản/ }));
    expect(screen.getByTestId("xt-text").textContent).not.toContain("MK-XXXX-DEMO");
    expect(screen.getByTestId("xt-text").textContent).toContain("không cấp tài khoản mới");
    fireEvent.click(screen.getByRole("button", { name: /Không nhắc tài khoản/ }));
    expect(screen.getByTestId("xt-text").textContent).not.toContain("Tên đăng nhập");
    expect(screen.getByTestId("xt-text").textContent).toContain("Xem các bộ quà khác");
  });
  it("có nhãn DỮ LIỆU GIẢ", () => {
    render(<Page />);
    expect(screen.getByTestId("xt-nhan-gia").textContent).toContain("DỮ LIỆU GIẢ");
  });
});
