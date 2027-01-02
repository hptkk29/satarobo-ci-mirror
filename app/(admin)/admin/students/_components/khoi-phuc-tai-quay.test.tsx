// @vitest-environment jsdom
// [KPQ-UI-ADMIN] Màn «Khôi phục mật khẩu tại quầy» theo chính sách Owner 17/12/2026 (D-KPQ-1712): chọn phương thức ⇒ hiện ĐÚNG điều kiện
// của phương thức đó; nút cấp mã KHOÁ cho tới khi nhân viên tích xác nhận đã làm đủ; đổi phương thức ⇒ phải xác nhận lại; máy chủ nhận
// `daXacNhanDieuKien: true`. Không mã thật nào trong test (action là giả).
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ cap: vi.fn() }));
vi.mock("../_actions", () => ({ issueCounterPasswordResetCode: h.cap }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { KhoiPhucTaiQuay } from "./khoi-phuc-tai-quay";
import { DIEU_KIEN_XAC_MINH } from "@/lib/parents/khoi-phuc-tai-quay";

const NUT = { name: "Cấp mã khôi phục" };
const LY_DO = "Phụ huynh quên mật khẩu, Zalo không nhận được mã";

beforeEach(() => {
  h.cap.mockReset();
  h.cap.mockResolvedValue({ ok: false, error: "giả" });
});

function mo() {
  render(<KhoiPhucTaiQuay studentId="hv1" />);
  fireEvent.click(screen.getByRole("button", { name: /Khôi phục mật khẩu tại quầy/ }));
  fireEvent.change(screen.getByLabelText("Lý do cấp mã khôi phục"), { target: { value: LY_DO } });
}

describe("[KPQ-UI-ADMIN] điều kiện xác minh phải được xác nhận trước khi cấp mã", () => {
  it("[KPQ-UI-ADMIN-01] chọn B ⇒ hiện đúng điều kiện của B; chưa tích ⇒ nút khoá; tích ⇒ gửi daXacNhanDieuKien: true", async () => {
    mo();
    fireEvent.click(screen.getByRole("radio", { name: /^B —/ }));
    for (const d of DIEU_KIEN_XAC_MINH.GOI_LAI_SDT_DANG_KY) expect(screen.getByText(d)).toBeTruthy();
    for (const d of DIEU_KIEN_XAC_MINH.GIAY_TO_TAI_QUAY) expect(screen.queryByText(d)).toBeNull();
    expect((screen.getByRole("button", NUT) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole("checkbox", { name: /đã làm đủ các điều kiện/ }));
    const nut = screen.getByRole("button", NUT) as HTMLButtonElement;
    expect(nut.disabled).toBe(false);
    fireEvent.click(nut);
    await waitFor(() => expect(h.cap).toHaveBeenCalledTimes(1));
    expect(h.cap).toHaveBeenCalledWith({ studentId: "hv1", phuongThuc: "GOI_LAI_SDT_DANG_KY", reason: LY_DO, daXacNhanDieuKien: true });
  });

  it("[KPQ-UI-ADMIN-02] đã tích ở A rồi đổi sang B ⇒ xác nhận bị bỏ, nút khoá lại", () => {
    mo();
    fireEvent.click(screen.getByRole("radio", { name: /^A —/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /đã làm đủ các điều kiện/ }));
    expect((screen.getByRole("button", NUT) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole("radio", { name: /^B —/ }));
    expect((screen.getByRole("checkbox", { name: /đã làm đủ các điều kiện/ }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole("button", NUT) as HTMLButtonElement).disabled).toBe(true);
  });
});
