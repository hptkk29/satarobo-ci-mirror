// @vitest-environment jsdom
/**
 * [SBF-*] Thanh bên quản trị theo Figma 05/12 (283:110898 «Sidebar Admin ERP»): nhãn nhóm IN HOA nhỏ, mục chỉ có chữ (không biểu tượng),
 * mục đang mở nền tím nhạt chữ tím. CHỈ giao diện — việc lọc theo quyền + xếp nhóm nằm ở `menu.ts` / `nhom-thanh-ben.ts` (đã có lưới riêng).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("next/navigation", () => ({ usePathname: () => "/elearning/chuong-trinh" }));
vi.mock("next/image", () => ({ default: () => null }));

import { SidebarContent } from "./sidebar";
import { menuElearning, type QuyenMenu } from "./menu";

const TAT_CA: QuyenMenu = { soan: true, cham: true, giao: true, baoCao: true, baoCaoDoi: false, quanLyYeuCau: true, quanLyChuongTrinh: true, evalLinkBat: true, onlineXem: true, onlineQuanLy: true };
const khu = menuElearning(TAT_CA).filter((k) => k.id !== "hoc-tap");

afterEach(cleanup);

describe("[SBF-01] nhãn nhóm + mục theo Figma", () => {
  it("🔴 nhãn nhóm được tô HOA bằng CSS (uppercase) và có đủ 6 nhóm theo thứ tự Figma", () => {
    const { container } = render(<SidebarContent khu={khu} />);
    const nhan = [...container.querySelectorAll("p[data-nhom]")];
    expect(nhan.map((e) => e.textContent)).toEqual(["Đào tạo nội bộ", "Khoá online", "Nội dung & đánh giá", "Chấm bài", "Kết quả", "Hệ thống"]);
    for (const e of nhan) expect(e.className).toContain("uppercase");
  });

  it("🔴 mục là chữ thuần — không có biểu tượng (svg) trong bất kỳ liên kết nào của menu", () => {
    const { container } = render(<SidebarContent khu={khu} />);
    const lk = [...container.querySelectorAll("nav a")];
    expect(lk.length).toBeGreaterThan(10);
    for (const a of lk) expect(a.querySelector("svg"), a.textContent ?? "").toBeNull();
  });

  it("🔴 mục đang mở (theo đường dẫn) có aria-current + nền tím nhạt; mục khác KHÔNG (đối chứng)", () => {
    const { container } = render(<SidebarContent khu={khu} />);
    const dangMo = [...container.querySelectorAll('nav a[aria-current="page"]')];
    expect(dangMo).toHaveLength(1);
    expect(dangMo[0]!.textContent).toBe("Chương trình");
    expect(dangMo[0]!.className).toContain("bg-primary-soft");
    const khac = container.querySelector('nav a[href="/elearning/dao-tao"]')!;
    expect(khac.getAttribute("aria-current")).toBeNull();
    expect(khac.className).not.toContain("bg-primary-soft");
  });
});
