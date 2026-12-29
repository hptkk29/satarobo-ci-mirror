// @vitest-environment jsdom
/** Màn «Xác minh số điện thoại» sau khi vào bằng Google: cổng của hai action và biểu mẫu. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const M = vi.hoisted(() => ({ phien: vi.fn(), hocSinh: vi.fn(), so: vi.fn(), xacNhan: vi.fn(), gui: vi.fn(), rate: vi.fn(), chuyen: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ chuyenPhienSang: M.chuyen }));
vi.mock("@/lib/portal/phien-mien-phi", () => ({ docPhienMienPhi: M.phien }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: M.hocSinh }));
vi.mock("@/lib/auth/xac-minh-google", () => ({ docSoCanXacMinhGoogle: M.so, xacNhanSdtGoogle: M.xacNhan }));
vi.mock("@/lib/parents/xac-minh-sdt", () => ({ guiMaXacMinhSdt: M.gui }));
vi.mock("@/lib/parents/xac-minh-sdt-prisma", () => ({ taoXacMinhSdtDeps: () => ({}) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: M.rate }));
vi.mock("@/lib/audit/headers", () => ({ getRequestMetadata: async () => ({ ip: "203.0.113.7" }) }));
vi.mock("@/lib/settings/service", () => ({ getSetting: async () => 60 }));

import { guiMaGoogleAction, xacNhanGoogleAction } from "./_actions";
import { XacMinhGoogleForm } from "./xac-minh-form";

const xacNhan = () => xacNhanGoogleAction({ soDienThoai: "0905123456", ma: "123456" });
beforeEach(() => {
  vi.clearAllMocks();
  M.phien.mockResolvedValue({ ok: true, userId: "u-phien" });
  M.hocSinh.mockResolvedValue(false);
  M.so.mockResolvedValue("84905123456");
  M.rate.mockResolvedValue({ success: true });
  M.gui.mockResolvedValue({ ok: true, cooldownSec: 60 });
  M.xacNhan.mockResolvedValue({ ok: true, daGop: false });
  M.chuyen.mockResolvedValue(true);
});
afterEach(cleanup);

describe("[GG-XM-01] cổng action", () => {
  it.each([
    ["không phiên / cờ tắt", () => M.phien.mockResolvedValue({ ok: false, loai: "CO_TAT" })],
    ["chế độ học sinh", () => M.hocSinh.mockResolvedValue(true)],
    ["không phải tài khoản Google chưa có số", () => M.so.mockResolvedValue(null)],
    ["quá trần IP", () => M.rate.mockResolvedValue({ success: false })],
  ])("🔴 %s ⇒ không gửi mã, không xác nhận", async (_t, dat) => {
    dat();
    expect((await guiMaGoogleAction("0905123456")).ok).toBe(false);
    expect((await xacNhan()).ok).toBe(false);
    expect(M.gui).not.toHaveBeenCalled();
    expect(M.xacNhan).not.toHaveBeenCalled();
  });
  it("`userId` lấy từ PHIÊN; lỗi hệ thống ⇒ câu chung, không ném", async () => {
    await guiMaGoogleAction("0905123456");
    expect(M.gui.mock.calls[0]![0]).toMatchObject({ userId: "u-phien", sdtRaw: "0905123456" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    M.xacNhan.mockRejectedValue(new Error("db"));
    expect(await xacNhan()).toMatchObject({ ok: false });
    // Đổi phiên ném ⇒ KHÔNG báo gộp thất bại; mã tài khoản cũ không ra máy khách.
    M.xacNhan.mockResolvedValue({ ok: true, daGop: true, idCu: "cu" });
    M.chuyen.mockRejectedValue(new Error("x"));
    expect(await xacNhan()).toEqual({ ok: true, phaiDangNhapLai: true });
    expect(M.xacNhan.mock.calls[0]![0]).toMatchObject({ userId: "u-phien" });
  });
});

describe("[GG-XM-02] biểu mẫu", () => {
  it.each([
    ["số chưa của ai", { ok: true, daGop: false }, true, 0, "/portal/qua-tang?tu=1"],
    ["đã gộp, đổi phiên được ⇒ VÀO THẲNG", { ok: true, daGop: true, idCu: "cu" }, true, 1, "/portal/qua-tang?tu=1"],
    ["đã gộp, đổi phiên không được", { ok: true, daGop: true, idCu: "cu" }, false, 1, "/dang-xuat?reason=google-da-noi"],
    ["đã gộp, không rõ tài khoản cũ", { ok: true, daGop: true, idCu: null }, true, 0, "/dang-xuat?reason=google-da-noi"],
  ])("«Để sau» và xác minh xong đi đúng đích: %s", async (_t, kq, doiDuoc, soLan, dich) => {
    M.chuyen.mockResolvedValue(doiDuoc);
    const sang = vi.fn();
    vi.stubGlobal("location", { assign: sang });
    M.xacNhan.mockResolvedValue(kq);
    render(<XacMinhGoogleForm soBanDau="0905123456" dich="/portal/qua-tang?tu=1" />);
    expect(screen.getByText("Để sau, tiếp tục").getAttribute("href")).toBe("/portal/qua-tang?tu=1");
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã qua Zalo" }));
    fireEvent.change(await screen.findByLabelText("Mã xác minh (6 số)"), { target: { value: "123456" } });
    await waitFor(() => expect((screen.getByRole("button", { name: "Xác minh" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Xác minh" }));
    await waitFor(() => expect(sang).toHaveBeenCalledExactlyOnceWith(dich));
    expect(M.chuyen.mock.calls).toEqual(soLan ? [[{ tu: "u-phien", sang: "cu" }]] : []);
    vi.unstubAllGlobals();
  });
  it("số điền sẵn, có «Để sau»; mở trang KHÔNG tự gửi mã; sai mã ⇒ hiện lỗi và vẫn ở bước mã", async () => {
    render(<XacMinhGoogleForm soBanDau="0905123456" />);
    expect((screen.getByLabelText("Số điện thoại dùng Zalo") as HTMLInputElement).value).toBe("0905123456");
    expect(screen.getByText("Để sau, vào trang phụ huynh").getAttribute("href")).toBe("/portal");
    expect(M.gui).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã qua Zalo" }));
    const ma = await screen.findByLabelText("Mã xác minh (6 số)");
    M.xacNhan.mockResolvedValue({ ok: false, thongBao: "Mã xác minh không đúng" });
    fireEvent.change(ma, { target: { value: "12a3456" } });
    await waitFor(() => expect((screen.getByRole("button", { name: "Xác minh" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Xác minh" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Mã xác minh không đúng");
    expect(M.xacNhan.mock.calls[0]![0]).toMatchObject({ ma: "123456" });
    expect(screen.getByText("Để sau, vào trang phụ huynh")).toBeTruthy();
  });
});
