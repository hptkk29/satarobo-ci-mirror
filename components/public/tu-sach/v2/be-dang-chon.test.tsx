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

const dung = () => render(<TuSachV2 daMoKhoa={false} boQua={null} />);
const ke = () => within(screen.getByRole("group", { name: "Chọn lớp trên kệ" }));
const dangXem = () => screen.getByRole("region", { name: "Sách giáo khoa theo lớp" }).querySelector('[role="status"]')!.textContent;
const NHAN = "Lớp ước tính theo ngày sinh";

describe("[BE-TS] lớp của bé đang chọn", () => {
  it("chưa có bé nào ⇒ kệ như cũ (lớp 4), không nhãn «ước tính»", () => {
    dung();
    expect(dangXem()).toContain("Lớp 4");
    expect(screen.queryByTestId("tsv-lop-uoc-tinh")).toBeNull();
  });

  it("DISC đã chọn lớp 5 ⇒ kệ mở sẵn lớp 5, KHÔNG nhãn ước tính (ba mẹ tự chọn); bộ lọc Thư viện cũng đang ở lớp 5", () => {
    ghiBe({ lop: 5, nguon: "disc" });
    dung();
    expect(dangXem()).toContain("Lớp 5");
    expect(ke().getByRole("button", { name: "Lớp 5" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByTestId("tsv-lop-uoc-tinh")).toBeNull();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Khu trong Tủ sách" })).getByRole("link", { name: "Thư viện sách" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Sách giáo khoa" })[0]!);
    expect(screen.getByRole("button", { name: "Lớp 5", pressed: true })).toBeTruthy();
    expect(screen.queryByTestId("tsv-loc-lop-uoc-tinh")).toBeNull();
  });

  it("lớp ngoài 3–6 (bé lớp 8): kệ thêm đúng lớp 8 vào hàng chọn thay vì đẩy bé về lớp gần nhất", () => {
    ghiBe({ lop: 8, nguon: "disc" });
    dung();
    expect(dangXem()).toContain("Lớp 8");
    expect(ke().getAllByRole("button").map((b) => b.textContent)).toEqual(["Lớp 3", "Lớp 4", "Lớp 5", "Lớp 6", "Lớp 8"]);
  });

  it("hồ sơ chỉ có ngày sinh (Sức khỏe) ⇒ lớp suy ra có nhãn «ước tính», đổi được; chọn lớp khác thì nhãn mất và ghi lại", () => {
    ghiBe({ ns: "2016-05-20", lop: null, nguon: "suc-khoe" });
    dung();
    expect(dangXem()).toContain("Lớp 5");
    expect(screen.getByTestId("tsv-lop-uoc-tinh").textContent).toContain(NHAN);
    fireEvent.click(ke().getByRole("button", { name: "Lớp 6" }));
    expect(dangXem()).toContain("Lớp 6");
    expect(screen.queryByTestId("tsv-lop-uoc-tinh")).toBeNull();
    expect(docBe()).toMatchObject({ lop: 6, nguon: "tu-sach", ns: "2016-05-20" });
  });

  it("Sức khỏe ghi lớp SUY từ ngày sinh (cờ ước tính) ⇒ Tủ sách vẫn nói «ước tính»; ba mẹ chọn lại đúng lớp đó ở Tủ sách ⇒ hết nhãn", () => {
    ghiBe({ lop: 5, lopUocTinh: true, nguon: "suc-khoe" });
    dung();
    expect(screen.getByTestId("tsv-lop-uoc-tinh")).toBeTruthy();
    fireEvent.click(ke().getByRole("button", { name: "Lớp 5" }));
    expect(screen.queryByTestId("tsv-lop-uoc-tinh")).toBeNull();
    expect(docBe()?.uocTinh).toBeUndefined();
  });

  it("chọn lớp ở Thư viện ⇒ ghi lop (nguồn tu-sach), KHÔNG tự bịa ngày sinh", () => {
    dung();
    fireEvent.click(within(screen.getByRole("group", { name: "Chọn nhanh theo lớp" })).getByRole("button", { name: "Lớp 7" }));
    expect(docBe()).toMatchObject({ lop: 7, nguon: "tu-sach" });
    expect(docBe()?.ns).toBeUndefined();
  });

  it("chọn lớp trên kệ ⇒ ghi lop", () => {
    dung();
    fireEvent.click(ke().getByRole("button", { name: "Lớp 5" }));
    expect(docBe()).toMatchObject({ lop: 5, nguon: "tu-sach" });
  });

  it("SSR (chưa chạy effect) vẫn vẽ lớp mặc định dù có hồ sơ ⇒ không lệch hydration", () => {
    ghiBe({ lop: 9, nguon: "disc" });
    const html = renderToString(<TuSachV2 daMoKhoa={false} boQua={null} />).replaceAll("<!-- -->", "");
    expect(html).toContain("Đang xem Lớp 4");
    expect(html).not.toContain("Đang xem Lớp 9");
    expect(html).not.toContain(NHAN);
  });

  it("không gọi mạng", () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    ghiBe({ lop: 5, nguon: "disc" });
    dung();
    fireEvent.click(ke().getByRole("button", { name: "Lớp 6" }));
    expect(f).not.toHaveBeenCalled();
  });
});
