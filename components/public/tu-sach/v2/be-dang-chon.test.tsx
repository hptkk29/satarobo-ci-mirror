// @vitest-environment jsdom
/**
 * [BE-TS] Tủ sách dùng «bé đang chọn» dùng chung (FA2 W-BE): mở trang thấy sẵn lớp của bé, lớp suy từ ngày sinh có nhãn «ước tính»,
 * chọn lớp thì ghi lại cho công cụ khác. Lớp đọc SAU khi mount (SSR vẫn vẽ lớp mặc định ⇒ không lệch hydration).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { docBe, ghiBe } from "@/lib/goc-gia-dinh/be-dang-chon";
import { TuSachV2 } from "./tu-sach-v2";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => <div /> }));

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/tu-sach");
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse("2026-12-03T03:00:00Z"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Mở ngăn sách giáo khoa của Thư viện (màn giới thiệu 29/12/2026 không còn kệ theo lớp). */
const dung = () => {
  window.history.replaceState(null, "", "/tu-sach#thu-vien");
  render(<TuSachV2 daMoKhoa={false} boQua={null} />);
  fireEvent.click(screen.getAllByRole("button", { name: "Sách giáo khoa" })[0]!);
};
const lop = (so: number) => within(screen.getByRole("group", { name: "Lớp" })).getByRole("button", { name: `Lớp ${so}` });
const dangChon = (so: number) => lop(so).getAttribute("aria-pressed") === "true";
const nhan = () => screen.queryByTestId("tsv-loc-lop-uoc-tinh");
const NHAN = "Lớp ước tính theo ngày sinh";

describe("[BE-TS] lớp của bé đang chọn", () => {
  it("chưa có bé nào ⇒ lớp mặc định (lớp 3), không nhãn «ước tính»", () => {
    dung();
    expect(dangChon(3)).toBe(true);
    expect(nhan()).toBeNull();
  });
  it("DISC đã chọn lớp 5 ⇒ mở sẵn lớp 5, KHÔNG nhãn ước tính (ba mẹ tự chọn)", () => {
    ghiBe({ lop: 5, nguon: "disc" });
    dung();
    expect(dangChon(5)).toBe(true);
    expect(nhan()).toBeNull();
  });
  it("hồ sơ chỉ có ngày sinh (Sức khỏe) ⇒ lớp suy ra có nhãn «ước tính»; chọn lớp khác thì nhãn mất và ghi lại", () => {
    ghiBe({ ns: "2016-05-20", lop: null, nguon: "suc-khoe" });
    dung();
    expect(dangChon(5)).toBe(true);
    expect(nhan()!.textContent).toContain(NHAN);
    fireEvent.click(lop(6));
    expect(dangChon(6)).toBe(true);
    expect(nhan()).toBeNull();
    expect(docBe()).toMatchObject({ lop: 6, nguon: "tu-sach", ns: "2016-05-20" });
  });
  it("Sức khỏe ghi lớp SUY từ ngày sinh (cờ ước tính) ⇒ vẫn nói «ước tính»; ba mẹ chọn lại đúng lớp đó ⇒ hết nhãn", () => {
    ghiBe({ lop: 5, lopUocTinh: true, nguon: "suc-khoe" });
    dung();
    expect(nhan()).not.toBeNull();
    fireEvent.click(lop(5));
    expect(nhan()).toBeNull();
    expect(docBe()?.uocTinh).toBeUndefined();
  });
  it("chọn lớp ⇒ ghi lop (nguồn tu-sach), KHÔNG tự bịa ngày sinh, không gọi mạng", () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    dung();
    fireEvent.click(lop(7));
    expect(docBe()).toMatchObject({ lop: 7, nguon: "tu-sach" });
    expect(docBe()?.ns).toBeUndefined();
    expect(f).not.toHaveBeenCalled();
  });
  it("SSR (chưa chạy effect) không mang lớp hay nhãn của hồ sơ ⇒ không lệch hydration; màn giới thiệu không hỏi lớp", () => {
    ghiBe({ ns: "2016-05-20", lop: null, nguon: "suc-khoe" });
    const html = renderToString(<TuSachV2 daMoKhoa={false} boQua={null} />);
    expect(html).not.toContain(NHAN);
    expect(html).not.toMatch(/Chọn lớp|aria-label="Lớp"/);
    // 30/12/2026: màn giới thiệu có nút XEM sách theo lớp (không phải hỏi lớp của con) ⇒ bản máy chủ không chọn sẵn lớp nào.
    const nhom = new DOMParser().parseFromString(html, "text/html").querySelector('[aria-label="Xem sách theo lớp"]')!;
    expect([...nhom.querySelectorAll("button")].map((b) => b.getAttribute("aria-pressed"))).toEqual(Array(12).fill("false"));
    expect(html).not.toMatch(/aria-label="Sách giáo khoa lớp \d/);
  });
});
