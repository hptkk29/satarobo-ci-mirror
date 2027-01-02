// @vitest-environment jsdom
// PS-v3 — [PUB3-LT] bộ lọc catalogue: chip «bộ lọc đang bật» (Figma Shop Active Filter), ô lọc «Trống» (Shop Filter Row), khung phát Online (Online Player).
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { LocThe, type TheLoc } from "./loc-the";
import { TrinhPhatOnline } from "./trinh-phat-online";

/** URL giả cho `useSearchParams` (`null` = ngoài App Router, như các ca cũ). */
const url = vi.hoisted(() => ({ tim: null as string | null }));
vi.mock("next/navigation", () => ({ useSearchParams: () => (url.tim === null ? null : new URLSearchParams(url.tim)) }));

const the = (o: Partial<TheLoc> & { id: string; ten: string }): TheLoc => ({
  href: `/khoa-online/${o.id}`, meta: "", gia: { hien: "490.000đ", goc: null, so: 490_000 }, nhanKhongGia: "Liên hệ", nhan: null, danhMuc: "Lập trình", lopTu: 1, lopDen: 3, sapMo: false, thuTu: 0, ...o,
});
const DS = [the({ id: "a", ten: "Khoá A" }), the({ id: "b", ten: "Khoá B", danhMuc: "Robot", lopTu: 4, lopDen: 5, sapMo: true, gia: null, thuTu: 1 })];

beforeEach(() => {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  url.tim = null;
  cleanup();
  vi.unstubAllGlobals();
});

describe("[PUB3-LT-01] chip bộ lọc đang bật", () => {
  it("[PUB3-LT-01a] không lọc ⇒ không có chip; bật một lọc ⇒ có đúng một chip; bấm chip ⇒ bỏ đúng lọc đó và danh sách trở lại đủ", () => {
    render(<LocThe the={DS} />);
    expect(screen.queryByRole("list", { name: "Bộ lọc đang bật" })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: /Robot/ }));
    const chip = screen.getByRole("list", { name: "Bộ lọc đang bật" });
    expect(within(chip).getAllByRole("button")).toHaveLength(1);
    expect(screen.getByText("1 khoá")).toBeTruthy();
    fireEvent.click(within(chip).getByRole("button", { name: "Bỏ lọc Robot" }));
    expect(screen.queryByRole("list", { name: "Bộ lọc đang bật" })).toBeNull();
    expect(screen.getByText("2 khoá")).toBeTruthy();
  });
  it("[PUB3-LT-01b] nhiều lọc ⇒ nhiều chip theo thứ tự danh mục · lớp · học phí; ẩn «sắp mở bán» cũng là một chip", () => {
    render(<LocThe the={DS} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /Lập trình/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Lớp 1–3/ }));
    fireEvent.click(screen.getByRole("switch"));
    const nhan = within(screen.getByRole("list", { name: "Bộ lọc đang bật" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(nhan).toEqual(["Bỏ lọc Lập trình", "Bỏ lọc Lớp 1–3", "Bỏ lọc Ẩn khoá sắp mở bán"]);
  });
});

describe("[PUB3-LT-02] ô lọc «Trống»", () => {
  it("[PUB3-LT-02a] lọc không còn kết quả (đếm 0) ⇒ mờ + không chọn được; đang chọn thì vẫn bỏ chọn được", () => {
    render(<LocThe the={DS} />);
    const lop69 = screen.getByRole("checkbox", { name: /Lớp 6–9/ }) as HTMLInputElement;
    expect(lop69.disabled).toBe(true);
    expect(lop69.closest("label")?.hasAttribute("data-trong")).toBe(true);
    expect((screen.getByRole("checkbox", { name: /Lớp 1–3/ }) as HTMLInputElement).disabled).toBe(false);
  });
});

describe("[PUB3-LT-03] khung phát bài học Online (thuần, không nguồn video)", () => {
  const ve = (d: Parameters<typeof TrinhPhatOnline>[0]["d"]) => renderToStaticMarkup(<TrinhPhatOnline d={d} />);
  it("[PUB3-LT-03a] chưa phát có nút phát; đang phát có thanh tiến độ đúng %; đang tải có role=status", () => {
    expect(ve({ trangThai: "chua-phat", tenBai: "B", thoiLuong: "04:05" })).toContain('aria-label="Phát bài học"');
    const phat = ve({ trangThai: "dang-phat", tenBai: "B", hienTai: "01:22", tong: "04:05", phanTram: 33 });
    expect(phat).toContain('aria-valuenow="33"');
    expect(phat).toContain("01:22 / 04:05");
    expect(ve({ trangThai: "dang-tai", tenBai: "B", nhanTai: "Đang tải video…" })).toContain('role="status"');
  });
  it("[PUB3-LT-03b] bài bị khoá: liên kết thật tới đích do DTO đưa; lỗi phát: role=alert + nút thử lại; KHÔNG có <video>/<source>/URL media", () => {
    const khoa = ve({ trangThai: "bi-khoa", tieuDe: "Khoá", moTa: "m", nhanNut: "Tư vấn", hrefNut: "/lien-he" });
    expect(khoa).toContain('href="/lien-he"');
    const loi = ve({ trangThai: "loi-phat", tieuDe: "Lỗi", moTa: "m", nhanThu: "Thử lại" });
    expect(loi).toContain('role="alert"');
    expect(loi).toContain("Thử lại");
    for (const h of [khoa, loi, ve({ trangThai: "chua-phat", tenBai: "B" })]) expect(h).not.toMatch(/<video|<source|<iframe|\ssrc=|href="https?:/i);
  });
});

describe("[PUB3-LT-04] `?danh-muc=<slug>` (liên kết từ bảng xổ «Khoá online» của header, Owner 22/12) chọn sẵn danh mục", () => {
  const DS_SLUG = [the({ id: "a", ten: "Khoá A", danhMucSlug: "lap-trinh" }), the({ id: "b", ten: "Khoá B", danhMuc: "Robot", danhMucSlug: "robot", thuTu: 1 })];

  it("[PUB3-LT-04a] slug khớp ⇒ đúng một chip danh mục đó, danh sách đã lọc", () => {
    url.tim = "danh-muc=robot";
    render(<LocThe the={DS_SLUG} />);
    const chip = screen.getByRole("list", { name: "Bộ lọc đang bật" });
    expect(within(chip).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Bỏ lọc Robot"]);
    expect(screen.getByText("1 khoá")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Khoá B/ })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Khoá A/ })).toBeNull();
  });

  it("[PUB3-LT-04b] slug không khớp thẻ nào ⇒ KHÔNG lọc (không bịa danh mục)", () => {
    url.tim = "danh-muc=khong-co";
    render(<LocThe the={DS_SLUG} />);
    expect(screen.queryByRole("list", { name: "Bộ lọc đang bật" })).toBeNull();
    expect(screen.getByText("2 khoá")).toBeTruthy();
  });

  it("[PUB3-LT-04c] đang ở trang mà URL đổi (bấm danh mục khác trên header) ⇒ đổi lọc; bỏ tham số («Tất cả khoá online») ⇒ bỏ lọc danh mục", () => {
    url.tim = "danh-muc=robot";
    const { rerender } = render(<LocThe the={DS_SLUG} />);
    expect(screen.getByRole("button", { name: "Bỏ lọc Robot" })).toBeTruthy();
    url.tim = "danh-muc=lap-trinh";
    rerender(<LocThe the={DS_SLUG} />);
    expect(screen.queryByRole("button", { name: "Bỏ lọc Robot" })).toBeNull();
    expect(screen.getByRole("button", { name: "Bỏ lọc Lập trình" })).toBeTruthy();
    url.tim = "";
    rerender(<LocThe the={DS_SLUG} />);
    expect(screen.queryByRole("list", { name: "Bộ lọc đang bật" })).toBeNull();
    expect(screen.getByText("2 khoá")).toBeTruthy();
  });

  it("[PUB3-LT-04d] ĐỐI CHỨNG: danh sách không có bộ lọc (`coBoLoc=false`) ⇒ bỏ qua tham số", () => {
    url.tim = "danh-muc=robot";
    render(<LocThe the={DS_SLUG} coBoLoc={false} />);
    expect(screen.getByText("2 khoá")).toBeTruthy();
  });

  it("[PUB3-LT-04e] chip đứng DƯỚI vạch kẻ của thanh đếm/sắp xếp: có khoảng trên, không dính vạch (Owner 22/12)", () => {
    const css = readFileSync(resolve(process.cwd(), "components/public/v3/ui/pub3-loc.css"), "utf8");
    const luat = css.match(/\.pub-loc-chip-ds\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(luat).toMatch(/margin:\s*var\(--pub-space-4\)\s+0\s+0;/);
  });
});
