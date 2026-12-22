// @vitest-environment jsdom
/**
 * [GGD-HOSO-UI-*] Hotfix P0 02/12 (Owner, D1): món «Hồ sơ Robot» trên trang quà CÔNG KHAI không dựng hồ sơ đầy đủ (không đọc tab, không đọc bản máy chủ),
 * không có nút In/PDF/tải ảnh PNG; chỉ nói đường nhận hồ sơ qua email và cho đọc bản giới thiệu CHUNG trên màn hình.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { KHOA_KET_QUA_V2 } from "@/components/disc/may-v2";
import { hoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";
import { ketQuaMau } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";
import { HoSoRobotView, KetQuaMayChuProvider } from "./ho-so-robot-view";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

const CAM_XUAT = /In hoặc lưu|lưu PDF|PDF|PNG|Tải hồ sơ|Tải bản/i;

describe("[GGD-HOSO-UI-P0-01] tab CÒN kết quả + máy chủ có bài: vẫn KHÔNG dựng hồ sơ đầy đủ trên trang công khai", () => {
  it("không trang hồ sơ riêng, không biểu đồ, không nút xuất; nói rõ hồ sơ đầy đủ đi qua email", () => {
    window.sessionStorage.setItem(KHOA_KET_QUA_V2, JSON.stringify({ v: 1, ketQua: ketQuaMau("don-C") }));
    const { container } = render(
      <KetQuaMayChuProvider ketQua={ketQuaMau("pha-DI")}>
        <HoSoRobotView chung={hoSoRobotChung()} />
      </KetQuaMayChuProvider>,
    );
    expect(container.querySelectorAll(".ggd-trang-in")).toHaveLength(0);
    expect(container.querySelector(".dv2-bieu")).toBeNull();
    expect(screen.getByTestId("disc-ho-so-qua-email").textContent).toContain("liên kết bảo mật trong email");
    for (const b of screen.queryAllByRole("button")) expect(b.textContent ?? "").not.toMatch(CAM_XUAT);
    expect(container.textContent ?? "").not.toMatch(/In hoặc lưu|ảnh PNG/);
  });
});

describe("[GGD-HOSO-UI-P0-02] chọn Robot ⇒ bản giới thiệu CHUNG đọc trên màn hình, không tải được", () => {
  it("ghi rõ không phải của con, không nút tải/in, không biểu đồ điểm", () => {
    const { container } = render(<HoSoRobotView chung={hoSoRobotChung()} />);
    const r = hoSoRobotChung()[0]!;
    fireEvent.click(screen.getByRole("button", { name: r.nhanVat }));
    expect(screen.getByTestId("disc-ho-so-chung")).toBeTruthy();
    expect(container.textContent ?? "").toContain("không phải hồ sơ riêng của con");
    expect(container.querySelector(".dv2-bieu")).toBeNull();
    for (const b of screen.queryAllByRole("button")) expect(b.textContent ?? "").not.toMatch(CAM_XUAT);
    expect(window.localStorage.length).toBe(0);
  });
});
