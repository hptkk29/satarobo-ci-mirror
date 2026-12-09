// @vitest-environment jsdom
/**
 * [BKO-01..03] Bảng «Khoá online» — Figma 324:13486: cột «Phiên bản» (không còn «Nội dung»), cột «Thao tác» có liên kết «Mở» tới trang khoá,
 * dòng nào cũng có ô chữ viết tắt + tên + mã · danh mục. CHỈ giao diện: dữ liệu và thứ tự do trang truyền vào.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

import { BangKhoaOnline } from "./bang-khoa-online";

afterEach(cleanup);

const dong = (o: Partial<Parameters<typeof BangKhoaOnline>[0]["dong"][number]>) => ({
  id: "k1",
  code: "ONL-RS1",
  name: "RoboSim 1 · Robot đầu tiên của em",
  slug: "rs1",
  categoryName: "Lập trình robot ảo",
  saleStatus: "ON_SALE",
  displayOrder: 1,
  listPrice: 690000,
  salePrice: 690000,
  validityMonths: 12,
  daPhatHanh: true,
  banChay: 4,
  coBanNhap: false,
  soBaiBanChay: 12,
  soHocVienConQuyen: 38,
  capNhatLuc: new Date("2026-12-01"),
  ...o,
});

describe("BangKhoaOnline", () => {
  it("🔴 [BKO-01] đủ 9 cột theo Figma, «Phiên bản» thay «Nội dung», có «Thao tác»", () => {
    render(<BangKhoaOnline dong={[dong({})]} batDauStt={0} />);
    const tieuDe = within(screen.getByRole("table")).getAllByRole("columnheader").map((e) => e.textContent);
    expect(tieuDe).toEqual(["STT", "Khoá", "Giá", "Thời hạn", "Bài", "HV", "Phiên bản", "Bán", "Thao tác"]);
  });

  it("🔴 [BKO-02] mỗi dòng: STT nối tiếp theo trang, mã · danh mục, nhãn phiên bản + nhãn bán, «Mở» trỏ đúng khoá", () => {
    render(<BangKhoaOnline dong={[dong({}), dong({ id: "k2", code: "ONL-SJ", name: "Scratch Jr", banChay: null, coBanNhap: true, saleStatus: "NOT_ON_SALE", categoryName: null })]} batDauStt={10} />);
    const hang = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(within(hang[0]).getAllByRole("cell")[0].textContent).toBe("11");
    expect(within(hang[1]).getAllByRole("cell")[0].textContent).toBe("12");
    expect(within(hang[0]).getByText("ONL-RS1 · Lập trình robot ảo")).toBeTruthy();
    expect(within(hang[1]).getByText("ONL-SJ")).toBeTruthy();
    expect(within(hang[0]).getByText("Bản 4")).toBeTruthy();
    expect(within(hang[0]).getByText("Đang bán")).toBeTruthy();
    expect(within(hang[1]).getByText("Nháp")).toBeTruthy();
    expect(within(hang[1]).getByText("Chưa bán")).toBeTruthy();
    expect(within(hang[0]).getByRole("link", { name: "Mở" }).getAttribute("href")).toBe("/elearning/online/khoa/k1");
    expect(within(hang[1]).getByRole("link", { name: "Mở" }).getAttribute("href")).toBe("/elearning/online/khoa/k2");
  });

  it("[BKO-03] tên khoá vẫn là liên kết (đối chứng: một liên kết tên + một «Mở» mỗi dòng)", () => {
    render(<BangKhoaOnline dong={[dong({})]} batDauStt={0} />);
    expect(within(screen.getByRole("table")).getByRole("link", { name: "RoboSim 1 · Robot đầu tiên của em" }).getAttribute("href")).toBe("/elearning/online/khoa/k1");
    expect(within(screen.getByRole("table")).getAllByRole("link")).toHaveLength(2);
  });
});

describe("BangKhoaOnline — thẻ-dòng điện thoại (Figma 324:15351)", () => {
  const the = () => within(screen.getByRole("list", { name: "Danh sách khoá online (thẻ)" }));
  it("🔴 [BKO-04] mỗi khoá một thẻ: tên là liên kết tới khoá, dòng tóm tắt «giá · thời hạn · N bài · N HV», nhãn bán rồi nhãn phiên bản, KHÔNG có STT", () => {
    render(<BangKhoaOnline dong={[dong({}), dong({ id: "k2", code: "ONL-SJ", name: "Scratch Jr", banChay: null, coBanNhap: true, saleStatus: "NOT_ON_SALE", salePrice: 490000, validityMonths: 6, soBaiBanChay: 8, soHocVienConQuyen: 0 })]} batDauStt={10} />);
    const muc = screen.getByRole("list", { name: "Danh sách khoá online (thẻ)" }).querySelectorAll(":scope > li");
    expect(muc).toHaveLength(2);
    expect(within(muc[0] as HTMLElement).getByRole("link", { name: "RoboSim 1 · Robot đầu tiên của em" }).getAttribute("href")).toBe("/elearning/online/khoa/k1");
    expect(within(muc[0] as HTMLElement).getByText("690.000đ · 12 tháng · 12 bài · 38 HV")).toBeTruthy();
    expect(within(muc[1] as HTMLElement).getByText("490.000đ · 6 tháng · 8 bài · 0 HV")).toBeTruthy();
    const nhan = [...(muc[1] as HTMLElement).querySelectorAll("[data-nhan-the]")].map((e) => e.textContent);
    expect(nhan).toEqual(["Chưa bán", "Nháp"]);
    expect((muc[0] as HTMLElement).textContent?.startsWith("RS1")).toBe(true); // không có STT đứng đầu thẻ
  });

  it("[BKO-05] bảng ẩn dưới xl và thẻ ẩn từ xl (1280px) trở lên (đúng một trong hai hiện ở mỗi cỡ)", () => {
    render(<BangKhoaOnline dong={[dong({})]} batDauStt={0} />);
    expect(screen.getByRole("table").parentElement?.className).toMatch(/max-xl:hidden/);
    expect(the().getByRole("link", { name: /RoboSim 1/ })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Danh sách khoá online (thẻ)" }).className.split(" ")).toContain("xl:hidden");
  });
});
