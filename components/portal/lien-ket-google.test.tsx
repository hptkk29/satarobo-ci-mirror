// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
const M = vi.hoisted(() => ({ phien: vi.fn(), hocSinh: vi.fn(), rate: vi.fn(), mk: vi.fn(), go: vi.fn(), datVe: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: M.refresh, replace: vi.fn() }) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "hocvien.satarobo.vn" }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/portal/phien-mien-phi", () => ({ docPhienMienPhi: M.phien }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: M.hocSinh }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: M.rate }));
vi.mock("@/lib/auth/lien-ket-google", () => ({ xacNhanMatKhauDeLienKet: M.mk, goLienKetGoogle: M.go }));
vi.mock("@/lib/auth/ve-lien-ket", () => ({ datCookieVe: M.datVe }));
import { batDauLienKetGoogleAction, goLienKetGoogleAction } from "@/app/(portal)/portal/ho-so/google-actions";
import { LienKetGoogle } from "./lien-ket-google";

beforeEach(() => {
  vi.clearAllMocks();
  M.phien.mockResolvedValue({ ok: true, userId: "ph1" });
  M.hocSinh.mockResolvedValue(false);
  M.rate.mockResolvedValue({ success: true });
  M.mk.mockResolvedValue({ userId: "ph1", tokenVersion: 0 });
  M.go.mockResolvedValue(true);
});
afterEach(cleanup);

describe("[GG-LK-ACT] cổng action", () => {
  it.each([
    ["không phiên / cờ tắt", () => M.phien.mockResolvedValue({ ok: false, loai: "CO_TAT" })],
    ["chế độ học sinh", () => M.hocSinh.mockResolvedValue(true)],
  ])("🔴 %s ⇒ không kiểm mật khẩu, không gỡ", async (_t, dat) => {
    dat();
    expect((await batDauLienKetGoogleAction("mk")).ok).toBe(false);
    expect((await goLienKetGoogleAction()).ok).toBe(false);
    expect(M.mk).not.toHaveBeenCalled();
    expect(M.go).not.toHaveBeenCalled();
  });
  it("🔴 sai mật khẩu hoặc quá lượt ⇒ không có vé", async () => {
    M.mk.mockResolvedValue(null);
    expect((await batDauLienKetGoogleAction("sai")).ok).toBe(false);
    M.rate.mockResolvedValue({ success: false });
    expect((await batDauLienKetGoogleAction("dung")).ok).toBe(false);
    expect(M.mk).toHaveBeenCalledTimes(1);
    expect(M.datVe).not.toHaveBeenCalled();
  });
  it("đúng ⇒ đặt vé, trả đường ở host gốc", async () => {
    expect(await batDauLienKetGoogleAction("dung")).toEqual({ ok: true, url: "https://satarobo.vn/api/dang-nhap-google/lien-ket" });
    expect(M.datVe).toHaveBeenCalledWith({ userId: "ph1", tokenVersion: 0 });
  });
});

describe("[GG-LK-UI] mục Google trong hồ sơ", () => {
  it("chưa liên kết: đòi mật khẩu; sai ⇒ báo ngay tại chỗ", async () => {
    M.mk.mockResolvedValue(null);
    render(<LienKetGoogle google={{ daLienKet: false, coMatKhau: true }} ketQua={null} />);
    fireEvent.click(screen.getByRole("button", { name: "Liên kết Google" }));
    const tiep = screen.getByRole("button", { name: "Tiếp tục với Google" }) as HTMLButtonElement;
    expect(tiep.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Mật khẩu hiện tại"), { target: { value: "sai" } });
    fireEvent.click(tiep);
    expect((await screen.findByRole("alert")).textContent).toContain("Mật khẩu hiện tại không đúng");
  });
  it("đã liên kết: phải xác nhận mới gỡ", async () => {
    render(<LienKetGoogle google={{ daLienKet: true, coMatKhau: true }} ketQua="da-noi" />);
    expect(screen.getByRole("status").textContent).toContain("Đã liên kết");
    fireEvent.click(screen.getByRole("button", { name: "Gỡ" }));
    expect(M.go).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Gỡ liên kết" }));
    await waitFor(() => expect(M.refresh).toHaveBeenCalled());
  });
  it("chỉ có Google (không mật khẩu) ⇒ không có nút gỡ", () => {
    render(<LienKetGoogle google={{ daLienKet: true, coMatKhau: false }} ketQua={null} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
