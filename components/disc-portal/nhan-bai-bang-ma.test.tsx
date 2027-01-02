// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({ gui: vi.fn(), nhan: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: M.refresh }) }));
vi.mock("@/app/(portal)/portal/disc/_actions-nhan", () => ({ guiMaNhanBaiAction: M.gui, nhanBaiBangMaAction: M.nhan }));

import { NhanBaiBangMa } from "./nhan-bai-bang-ma";

beforeEach(() => {
  M.gui.mockReset().mockResolvedValue({ ok: true, cooldownSec: 60 });
  M.nhan.mockReset().mockResolvedValue({ ok: true });
  M.refresh.mockReset();
});
afterEach(cleanup);
const go = (n: RegExp, v: string) => fireEvent.change(screen.getByLabelText(n), { target: { value: v } });
const nop = () => act(async () => void fireEvent.submit(document.querySelector("form")!));

describe("[VS-NHAN-UI] nhận bài bằng mã", () => {
  it("tài khoản chưa có SĐT ⇒ nói thật, không ô nhập", () => {
    render(<NhanBaiBangMa soChe={null} />);
    expect(document.querySelector("input,button")).toBeNull();
    expect(screen.getByText(/tài khoản này chưa có số/)).toBeTruthy();
  });
  it("gửi mã → nhập mã xác minh → nhận; không có ô SĐT; sai thì giữ ô và báo lỗi", async () => {
    render(<NhanBaiBangMa soChe="số kết thúc bằng 001" />);
    expect(document.querySelector('input[type="tel"]')).toBeNull();
    go(/Mã nhận bài/, "ABCDE-FGHJK");
    go(/Năm sinh của con/, "2016");
    await nop();
    expect(M.gui).toHaveBeenCalledTimes(1);
    expect(M.nhan).not.toHaveBeenCalled();
    go(/Mã xác minh 6 số/, "123456");
    M.nhan.mockResolvedValueOnce({ ok: false, error: "Thông tin chưa khớp." });
    await nop();
    expect(screen.getByRole("alert").textContent).toBe("Thông tin chưa khớp.");
    await nop();
    expect(M.nhan).toHaveBeenLastCalledWith({ otp: "123456", maNhan: "ABCDE-FGHJK", namSinhCon: "2016" });
    expect(screen.getByRole("status").textContent).toContain("Đã nhận bài");
    expect(M.refresh).toHaveBeenCalledTimes(1);
  });
});
