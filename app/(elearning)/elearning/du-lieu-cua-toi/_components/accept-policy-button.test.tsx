/**
 * [APB-*] Nút xác nhận chính sách theo dõi (Figma 310:4979): phải tích «Tôi đã đọc và hiểu» thì nút mới bấm được; bấm ⇒ gọi action đúng một lần,
 * làm mới phần máy chủ và đưa người học về khoá; máy chủ từ chối ⇒ báo lỗi, KHÔNG báo đã xác nhận.
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ acc: vi.fn(), refresh: vi.fn(), error: vi.fn(), ok: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: h.refresh }) }));
vi.mock("sonner", () => ({ toast: { error: h.error, success: h.ok } }));
vi.mock("../../_actions", () => ({ acceptPolicyAction: h.acc }));

import { AcceptPolicyButton } from "./accept-policy-button";

beforeEach(() => {
  h.acc.mockReset().mockResolvedValue({ ok: true, data: {} });
  h.refresh.mockReset();
  h.error.mockReset();
  h.ok.mockReset();
});
afterEach(cleanup);

const nut = () => screen.getByRole("button", { name: "Xác nhận và bắt đầu học" }) as HTMLButtonElement;
const o = () => screen.getByLabelText("Tôi đã đọc và hiểu chính sách theo dõi học tập bản v2") as HTMLInputElement;

describe("[APB-01] cổng ô tích", () => {
  it("chưa tích ⇒ nút khoá và bấm không gọi action; tích rồi ⇒ mở; bỏ tích ⇒ khoá lại", () => {
    render(<AcceptPolicyButton version="v2" />);
    expect(nut().disabled).toBe(true);
    fireEvent.click(nut());
    expect(h.acc).not.toHaveBeenCalled();
    fireEvent.click(o());
    expect(nut().disabled).toBe(false);
    fireEvent.click(o());
    expect(nut().disabled).toBe(true);
  });
});

describe("[APB-02] xác nhận", () => {
  it("tích + bấm ⇒ action đúng một lần, làm mới trang, thông báo thành công, hiện «Về khoá của tôi»", async () => {
    render(<AcceptPolicyButton version="v2" />);
    fireEvent.click(o());
    fireEvent.click(nut());
    await waitFor(() => expect(screen.getByText(/Đã xác nhận\. Bạn học tiếp được rồi/)).toBeTruthy());
    expect(h.acc).toHaveBeenCalledTimes(1);
    expect(h.refresh).toHaveBeenCalledTimes(1);
    expect(h.ok).toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Về khoá của tôi" }).getAttribute("href")).toBe("/elearning/khoa-cua-toi");
  });
  it("máy chủ từ chối ⇒ toast lỗi, nút còn đó, KHÔNG báo đã xác nhận và KHÔNG làm mới", async () => {
    h.acc.mockResolvedValue({ ok: false, error: { message: "Phiên đã hết hạn" } });
    render(<AcceptPolicyButton version="v2" />);
    fireEvent.click(o());
    fireEvent.click(nut());
    await waitFor(() => expect(h.error).toHaveBeenCalledWith("Phiên đã hết hạn"));
    expect(screen.queryByText(/Đã xác nhận\./)).toBeNull();
    expect(h.refresh).not.toHaveBeenCalled();
    expect(nut().disabled).toBe(false);
  });
});
