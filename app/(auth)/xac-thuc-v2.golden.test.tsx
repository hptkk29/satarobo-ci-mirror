// @vitest-environment jsdom
/**
 * [XT-GOLD] PS-v3 AUTH — bằng chứng «giao diện V2 KHÔNG đổi khi cờ TẮT»: bốn biểu mẫu (không truyền `bienThe`) dựng ra ĐÚNG từng byte HTML
 * đã chụp từ bản V2 trước khi thêm nhánh V3 (tệp chụp ở `__golden__/`). Thêm `bienThe="v3"` mà làm lệch bản mặc định ⇒ ĐỎ ở đây.
 * Dữ liệu GIẢ, không DB/mạng. Chụp lại có chủ đích: xoá tệp `.html` rồi chạy lại (chỉ khi Owner đổi giao diện V2).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  default: (p: any) => <span data-src={p.src} />,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next-auth/react", () => ({ signIn: vi.fn(), getSession: vi.fn() }));
vi.mock("./kich-hoat/_actions", () => ({
  requestActivationOtp: vi.fn(async () => ({ ok: true, cooldownSec: 60 })),
  activateAccount: vi.fn(async () => ({ ok: true })),
}));
// HF6 W4 — nhánh PH tự đăng ký (?dang-ky=1) dùng chung ActivateForm; action riêng phải được giả để không kéo DB/next-auth vào test giao diện.
vi.mock("./kich-hoat/dang-ky-actions", () => ({
  requestRegisterOtp: vi.fn(async () => ({ ok: true, cooldownSec: 60 })),
  registerParentAccount: vi.fn(async () => ({ ok: true })),
}));
vi.mock("./quen-mat-khau/_actions", () => ({
  requestPasswordResetOtp: vi.fn(async () => ({ ok: true, cooldownSec: 60 })),
  resetPassword: vi.fn(async () => ({ ok: true })),
}));
vi.mock("./kich-hoat/nhan-disc-actions", () => ({
  requestDiscClaimOtp: vi.fn(async () => ({ ok: true, cooldownSec: 60 })),
  claimDiscResult: vi.fn(async () => ({ ok: false, error: "x" })),
}));

import { LoginForm } from "./login/login-form";
import { ActivateForm } from "./kich-hoat/activate-form";
import { NhanDiscForm } from "./kich-hoat/nhan-disc-form";
import { ResetForm } from "./quen-mat-khau/reset-form";

afterEach(cleanup);

/** Chờ transition của Server Action (nút «Đang …») kết thúc trước khi chụp. */
const hetCho = (c: HTMLElement) => waitFor(() => expect(c.textContent).not.toMatch(/Đang (gửi|kích hoạt|đặt lại|kiểm tra)/));

const tep = (ten: string) => `./__golden__/${ten}.html`;
const chup = (c: HTMLElement) => c.innerHTML.replace(/></g, ">\n<");

describe("[XT-GOLD] V2 mặc định giữ nguyên từng byte", () => {
  it("[XT-GOLD-01] LoginForm", async () => {
    const { container } = render(<LoginForm callbackUrl="/dashboard" reason={null} loiBanDau="" />);
    await expect(chup(container)).toMatchFileSnapshot(tep("login"));
  });

  it("[XT-GOLD-02] ActivateForm: bước nhập SĐT và bước nhập mã", async () => {
    const { container } = render(<ActivateForm />);
    await expect(chup(container)).toMatchFileSnapshot(tep("kich-hoat-1"));
    fireEvent.change(container.querySelector("#kh-id")!, { target: { value: "0905123456" } });
    fireEvent.click(container.querySelector('input[type="checkbox"]')!);
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã kích hoạt" }));
    await waitFor(() => expect(container.querySelector(".otp")).toBeTruthy());
    await hetCho(container);
    await expect(chup(container)).toMatchFileSnapshot(tep("kich-hoat-2"));
  });

  it("[XT-GOLD-03] ResetForm: bước nhập tài khoản và bước nhập mã", async () => {
    const { container } = render(<ResetForm />);
    await expect(chup(container)).toMatchFileSnapshot(tep("quen-mat-khau-1"));
    fireEvent.change(container.querySelector("#qm-id")!, { target: { value: "0905123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã đặt lại" }));
    await waitFor(() => expect(container.querySelector(".otp")).toBeTruthy());
    await hetCho(container);
    await expect(chup(container)).toMatchFileSnapshot(tep("quen-mat-khau-2"));
  });

  it("[XT-GOLD-04] NhanDiscForm: bước nhập và bước xác minh", async () => {
    Object.defineProperty(window, "localStorage", { configurable: true, value: { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} } });
    const { container } = render(<NhanDiscForm />);
    await expect(chup(container)).toMatchFileSnapshot(tep("disc-1"));
    fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: "0905000111" } });
    fireEvent.change(screen.getByLabelText(/Mã nhận bài/), { target: { value: "ABCDE-23456" } });
    fireEvent.change(screen.getByLabelText(/Năm sinh của con/), { target: { value: "2015" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã xác minh" }));
    await waitFor(() => expect(screen.getByLabelText(/Mã xác minh 6 chữ số/)).toBeTruthy());
    await hetCho(container);
    await expect(chup(container)).toMatchFileSnapshot(tep("disc-2"));
  });
});
