// @vitest-environment jsdom
/**
 * [XTO] Trang xem trước onboarding PH (M3): cổng giống `xem-truoc-email`; 3 màn × Desktop/Mobile cạnh nhau; dữ liệu giả; KHÔNG DB/phiên/action; id ô nhập không trùng.
 */
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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

describe("[XTO-01] cổng", () => {
  it("cờ V2 tắt ⇒ notFound", () => {
    co.v2 = false;
    expect(() => Page()).toThrow("NEXT_NOT_FOUND");
  });
  it("môi trường PROD thật (không chặn email) ⇒ notFound dù cờ bật", () => {
    co.chan = false;
    expect(() => Page()).toThrow("NEXT_NOT_FOUND");
  });
  it("cả hai điều kiện sai ⇒ notFound", () => {
    co.v2 = false;
    co.chan = false;
    expect(() => Page()).toThrow("NEXT_NOT_FOUND");
  });
  it("cờ bật + không phải PROD ⇒ hiển thị; noindex", () => {
    render(<Page />);
    expect(screen.getByText("Xem trước onboarding phụ huynh")).toBeTruthy();
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});

describe("[XTO-02] 3 màn × 2 khổ", () => {
  it("mỗi màn hiện đủ khung Desktop 960 và Mobile 375", () => {
    render(<Page />);
    for (const ten of [/1 · Đổi mật khẩu/, /2 · Hoàn thiện hồ sơ/, /3 · Hộp quà/]) {
      fireEvent.click(screen.getByRole("button", { name: ten }));
      expect(screen.getByTestId("khung-desktop").style.width).toBe("960px");
      expect(screen.getByTestId("khung-mobile").style.width).toBe("375px");
    }
  });
  it("màn 1: hai bản form đổi mật khẩu, có nhãn xem trước, id ô nhập KHÔNG trùng", () => {
    render(<Page />);
    expect(screen.getAllByTestId("onboarding-doi-mat-khau")).toHaveLength(2);
    expect(screen.getAllByTestId("onboarding-xem-truoc-nhan")).toHaveLength(2);
    const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("màn 2: hai bản hồ sơ gia đình với dữ liệu giả, id không trùng, nhãn gắn đúng ô của khung mình", () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: /2 · Hoàn thiện hồ sơ/ }));
    expect(screen.getAllByTestId("onboarding-ho-so-gia-dinh")).toHaveLength(2);
    const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    const mobile = within(screen.getByTestId("khung-mobile"));
    expect((mobile.getByLabelText("Họ và tên ba/mẹ") as HTMLInputElement).value).toBe("Nguyễn Thị Mẫu");
    expect(mobile.getAllByTestId("onboarding-dong-con")).toHaveLength(2);
  });
  it("màn 3: hộp quà giả; Desktop 2 cột, Mobile 1 cột", () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: /3 · Hộp quà/ }));
    const ds = screen.getAllByTestId("onboarding-kho-qua-mau");
    expect(ds).toHaveLength(2);
    expect(within(screen.getByTestId("khung-desktop")).getByRole("list").className).toContain("grid-cols-2");
    expect(within(screen.getByTestId("khung-mobile")).getByRole("list").className).toContain("grid-cols-1");
  });
});

describe("[XTO-03] không có tác dụng phụ", () => {
  it("«Lưu và tiếp tục» ở màn 2 chỉ báo «đã bấm xong», không chuyển trang; «Để sau» trỏ nội bộ #", async () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: /2 · Hoàn thiện hồ sơ/ }));
    const mobile = within(screen.getByTestId("khung-mobile"));
    expect(mobile.getByTestId("onboarding-de-sau").getAttribute("href")).toBe("#xem-truoc");
    fireEvent.click(mobile.getByText("Lưu và tiếp tục"));
    await waitFor(() => expect(screen.getByTestId("xt-ghi").textContent).toContain("không lưu gì"));
  });
  it("màn 1: gửi mật khẩu khớp ⇒ chỉ báo giả, không gọi mạng", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<Page />);
    const khung = within(screen.getByTestId("khung-mobile"));
    fireEvent.change(khung.getByLabelText(/^Mật khẩu mới/), { target: { value: "MatKhauMau#2026" } });
    fireEvent.change(khung.getByLabelText(/Nhập lại/), { target: { value: "MatKhauMau#2026" } });
    fireEvent.click(khung.getByRole("button", { name: /đổi mật khẩu|tiếp tục|lưu/i }));
    await waitFor(() => expect(screen.getByTestId("xt-ghi").textContent).toContain("không lưu gì"));
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
  it("tệp trang/bộ xem trước/dữ liệu mẫu không import DB, phiên, action hay auth", () => {
    const dir = "app/(public)/goc-gia-dinh/xem-truoc-onboarding/";
    for (const t of ["page.tsx", "bo-xem-truoc.tsx", "du-lieu-mau.ts"]) {
      const src = readFileSync(dir + t, "utf8");
      const imports = src.split("\n").filter((l) => /^\s*import\b/.test(l)).join("\n");
      expect(imports, t).not.toMatch(/@\/lib\/db|@\/lib\/auth\b|"@\/lib\/auth"|_actions|next-auth|server-only|prisma/);
    }
    expect(readFileSync(dir + "page.tsx", "utf8")).not.toMatch(/searchParams|cookies\(|headers\(/);
  });
});
