// @vitest-environment jsdom
/**
 * [HS-XCC] Mục tiêu thật của FA2 W-HS: PH có hồ sơ (một con lớp 10), storage TRỐNG, mở công cụ ⇒ công cụ thấy sẵn lớp 10 ngay lượt mở đầu.
 * Dựng `<GhiBeTuHoSo />` làm anh em ĐỨNG TRƯỚC `{children}` đúng như layout (`<DanhDauKhachGocGiaDinh /> <BeTuHoSo /> {children}`), thành phần công cụ THẬT.
 * Hiệu ứng (useEffect) chạy theo thứ tự cây: anh em đứng trước chạy trước ⇒ công cụ đọc «bé đang chọn» sau khi hồ sơ đã ghi.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, configure, fireEvent, render, screen, within } from "@testing-library/react";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { docBe } from "@/lib/goc-gia-dinh/be-dang-chon";
import { TuSachV2 } from "@/components/public/tu-sach/v2/tu-sach-v2";
import { SoGiaDinh } from "@/components/public/suc-khoe/v2/so-gia-dinh";
import { GhiBeTuHoSo } from "./be-tu-ho-so-client";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => <div /> }));
configure({ asyncUtilTimeout: 5000 });

beforeAll(() => (datHomNay as (s: string | null) => void)("2026-12-03"));
afterAll(() => (datHomNay as (s: string | null) => void)(null));
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("[HS-XCC-01] hồ sơ → công cụ, storage trống, cùng một lượt mount", () => {
  it("Tủ sách: kệ sách và nhãn mở sẵn đúng lớp 10, không «ước tính»", () => {
    render(
      <>
        <GhiBeTuHoSo lop={10} />
        <TuSachV2 daMoKhoa={false} boQua={null} />
      </>,
    );
    expect(docBe()).toMatchObject({ lop: 10, nguon: "ho-so" });
    const vung = screen.getByRole("region", { name: "Sách giáo khoa theo lớp" });
    expect(vung.querySelector('[role="status"]')!.textContent).toContain("Lớp 10");
    expect(within(screen.getByRole("group", { name: "Chọn lớp trên kệ" })).getByRole("button", { name: "Lớp 10" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByTestId("tsv-lop-uoc-tinh")).toBeNull();
  });
  it("Sức khỏe: «Thêm người» (Con) chọn sẵn lớp 10, ngày sinh để trống", () => {
    render(
      <>
        <GhiBeTuHoSo lop={10} />
        <SoGiaDinh boQua={null} />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Thêm người/ }));
    expect((screen.getByLabelText("Bé học lớp mấy?") as HTMLSelectElement).value).toBe("10");
    expect((screen.getByLabelText("Ngày sinh (nếu có)") as HTMLInputElement).value).toBe("");
    expect(screen.getByTestId("sk-be-goiy").textContent).toContain("Bé đang chọn: lớp 10");
  });
  it("đối chứng: có lựa chọn trực tiếp ở tab (lớp 3) ⇒ công cụ giữ lớp 3, không bị hồ sơ đè", () => {
    window.sessionStorage.setItem("sata.be-dang-chon.v1", JSON.stringify({ v: 1, lop: 3, nguon: "disc", luc: Date.now() }));
    render(
      <>
        <GhiBeTuHoSo lop={10} />
        <TuSachV2 daMoKhoa={false} boQua={null} />
      </>,
    );
    expect(docBe()).toMatchObject({ lop: 3, nguon: "disc" });
    expect(within(screen.getByRole("group", { name: "Chọn lớp trên kệ" })).getByRole("button", { name: "Lớp 3" }).getAttribute("aria-pressed")).toBe("true");
  });
});
