// @vitest-environment jsdom
/**
 * [PHDK-UI-*] HF6 W4 — ActivateForm: chế độ «PH tự đăng ký» (§1) gọi ĐÚNG action đăng ký (không gọi action kích hoạt cũ), và §3 mọi lối
 * sang /login mang theo đích (callbackUrl) khi có; không có đích/không có chế độ ⇒ y như cũ. Dữ liệu GIẢ, không DB/mạng.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const M = vi.hoisted(() => ({
  push: vi.fn(),
  guiKichHoat: vi.fn(async (_s: string) => ({ ok: true, cooldownSec: 60 }) as { ok: boolean; error?: string; cooldownSec?: number }),
  kichHoat: vi.fn(async (_i: Record<string, unknown>) => ({ ok: true }) as { ok: boolean; error?: string }),
  guiDangKy: vi.fn(async (_s: string) => ({ ok: true, cooldownSec: 60 }) as { ok: boolean; error?: string; cooldownSec?: number }),
  dangKy: vi.fn(async (_i: Record<string, unknown>) => ({ ok: true }) as { ok: boolean; error?: string }),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: M.push, refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("next/image", () => ({
  default: (p: { alt?: string }) => <span data-alt={p.alt} />,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("./_actions", () => ({ requestActivationOtp: M.guiKichHoat, activateAccount: M.kichHoat }));
vi.mock("./dang-ky-actions", () => ({ requestRegisterOtp: M.guiDangKy, registerParentAccount: M.dangKy }));

import { ActivateForm } from "./activate-form";

beforeEach(() => {
  Object.defineProperty(window, "localStorage", { configurable: true, value: { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} } });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const hetCho = (c: HTMLElement) => waitFor(() => expect(c.textContent).not.toMatch(/Đang (gửi|kích hoạt|tạo)/));

async function diHet(container: HTMLElement, nutGui: string, nutXong: string) {
  const oTen = document.getElementById("kh-ten");
  if (oTen) fireEvent.change(oTen, { target: { value: "Nguyễn Thị Lan" } });
  fireEvent.change(document.getElementById("kh-id")!, { target: { value: "0905123456" } });
  fireEvent.click(container.querySelector('input[type="checkbox"]')!);
  fireEvent.click(screen.getByRole("button", { name: nutGui }));
  await waitFor(() => expect(document.getElementById("kh-mk1")).toBeTruthy());
  await hetCho(container);
  fireEvent.change(screen.getByLabelText(/\(6 số gửi qua Zalo hoặc email\)/), { target: { value: "123456" } });
  fireEvent.change(document.getElementById("kh-mk1")!, { target: { value: "matkhau-gia-1" } });
  fireEvent.change(document.getElementById("kh-mk2")!, { target: { value: "matkhau-gia-1" } });
  fireEvent.click(screen.getByRole("button", { name: nutXong }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Đến trang đăng nhập" })).toBeTruthy());
  fireEvent.click(screen.getByRole("button", { name: "Đến trang đăng nhập" }));
}

// Tài khoản PH Đợt 1: V3 có ô họ tên (gửi `hoTen`) và chữ nút theo Figma; V2 giữ nguyên chữ + tham số cũ.
const NUT = {
  v2: { mo: "chưa có tài khoản Sata Robo", dangKyXong: "Tạo tài khoản & đặt mật khẩu", kichHoatXong: "Kích hoạt & đặt mật khẩu", ten: {} },
  v3: { mo: "Dùng được cả khi con chưa học tại Sata Robo", dangKyXong: "Tạo tài khoản", kichHoatXong: "Kích hoạt tài khoản", ten: { hoTen: "Nguyễn Thị Lan" } },
} as const;

describe.each([["v2", undefined], ["v3", "v3" as const]] as const)("[PHDK-UI-01] %s — chế độ đăng ký", (t, bienThe) => {
  it("gọi requestRegisterOtp/registerParentAccount (KHÔNG gọi action kích hoạt cũ); xong ⇒ /login mang đích", async () => {
    const { container } = render(<ActivateForm bienThe={bienThe} cheDo="dang-ky" callbackUrl="/portal/qua-tang" />);
    expect(container.textContent).toContain("Tạo");
    expect(container.textContent).toContain(NUT[t].mo);
    await diHet(container, "Gửi mã xác minh", NUT[t].dangKyXong);
    expect(M.guiDangKy).toHaveBeenCalledWith("0905123456");
    expect(M.dangKy).toHaveBeenCalledWith({ identifier: "0905123456", code: "123456", password: "matkhau-gia-1", ...NUT[t].ten });
    expect(M.guiKichHoat).not.toHaveBeenCalled();
    expect(M.kichHoat).not.toHaveBeenCalled();
    expect(M.push).toHaveBeenCalledWith("/login?callbackUrl=%2Fportal%2Fqua-tang");
  });

  it("có lối về chế độ kích hoạt (mang đích), không có lối sang đăng ký", () => {
    const { container } = render(<ActivateForm bienThe={bienThe} cheDo="dang-ky" callbackUrl="/portal/qua-tang" />);
    expect(container.querySelector('[data-testid="kh-sang-dang-ky"]')).toBeNull();
    const a = container.querySelector('[data-testid="kh-sang-kich-hoat"] a') as HTMLAnchorElement;
    expect(a.getAttribute("href")).toBe("/kich-hoat?callbackUrl=%2Fportal%2Fqua-tang");
    const dn = Array.from(container.querySelectorAll("a")).find((x) => x.textContent === "Đăng nhập")!;
    expect(dn.getAttribute("href")).toBe("/login?callbackUrl=%2Fportal%2Fqua-tang");
  });
});

describe.each([["v2", undefined], ["v3", "v3" as const]] as const)("[PHDK-UI-02] %s — chế độ kích hoạt", (t, bienThe) => {
  it("cờ BẬT (cheDo=kich-hoat): vẫn action kích hoạt cũ; có lối sang đăng ký mang đích; xong ⇒ /login mang đích", async () => {
    const { container } = render(<ActivateForm bienThe={bienThe} cheDo="kich-hoat" callbackUrl="/portal/qua-tang" />);
    const a = container.querySelector('[data-testid="kh-sang-dang-ky"] a') as HTMLAnchorElement;
    expect(a.getAttribute("href")).toBe("/kich-hoat?dang-ky=1&callbackUrl=%2Fportal%2Fqua-tang");
    await diHet(container, "Gửi mã kích hoạt", NUT[t].kichHoatXong);
    expect(M.guiKichHoat).toHaveBeenCalledWith("0905123456");
    expect(M.guiDangKy).not.toHaveBeenCalled();
    expect(M.push).toHaveBeenCalledWith("/login?callbackUrl=%2Fportal%2Fqua-tang");
  });

  it("cờ TẮT (không cheDo), không đích ⇒ y như cũ: /login trần, không lối sang đăng ký", async () => {
    const { container } = render(<ActivateForm bienThe={bienThe} />);
    expect(container.querySelector('[data-testid="kh-sang-dang-ky"]')).toBeNull();
    expect(container.querySelector('[data-testid="kh-sang-kich-hoat"]')).toBeNull();
    await diHet(container, "Gửi mã kích hoạt", NUT[t].kichHoatXong);
    expect(M.push).toHaveBeenCalledWith("/login");
  });
});

describe("[PHDK-UI-03] V3 đăng ký — ô họ tên + ô tích (Tài khoản PH Đợt 1)", () => {
  it("ô tích chính sách mặc định CHƯA tích; thiếu họ tên hoặc chưa tích ⇒ không gửi được mã", () => {
    const { container } = render(<ActivateForm bienThe="v3" cheDo="dang-ky" />);
    const tich = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(tich.checked).toBe(false);
    const gui = screen.getByRole("button", { name: "Gửi mã xác minh" }) as HTMLButtonElement;
    fireEvent.change(document.getElementById("kh-id")!, { target: { value: "0905123456" } });
    fireEvent.click(tich);
    expect(gui.disabled).toBe(true); // chưa có họ tên
    fireEvent.change(document.getElementById("kh-ten")!, { target: { value: "a" } });
    expect(gui.disabled).toBe(true); // 1 ký tự
    fireEvent.change(document.getElementById("kh-ten")!, { target: { value: "Nguyễn Thị Lan" } });
    expect(gui.disabled).toBe(false);
    fireEvent.click(tich);
    expect(gui.disabled).toBe(true); // bỏ tích
  });

  it("không ô email phụ, không chọn cơ sở, không Google; chế độ kích hoạt không có ô họ tên", () => {
    const { container } = render(<ActivateForm bienThe="v3" cheDo="dang-ky" />);
    expect(container.querySelectorAll("input").length).toBe(3); // họ tên · định danh · ô tích
    expect(container.querySelector("select")).toBeNull();
    expect(container.textContent).not.toMatch(/Google|Email \(không bắt buộc\)|cơ sở/i);
    cleanup();
    render(<ActivateForm bienThe="v3" cheDo="kich-hoat" />);
    expect(document.getElementById("kh-ten")).toBeNull();
  });
});
