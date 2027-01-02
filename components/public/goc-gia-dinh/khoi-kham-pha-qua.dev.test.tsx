// @vitest-environment jsdom
// Host mặc định của jsdom = localhost (dev). [ĐẢO HF5 §3, 19/12/2026] khối quà không còn phụ thuộc Cổng PH: nút nội bộ «Xem các bộ quà khác» → /goc-gia-dinh ở MỌI host.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { KhoiKhamPhaQua } from "./khoi-kham-pha-qua";
import { KhoiTaiKhoanGiaDinh } from "./khoi-tai-khoan-gia-dinh";
import { NiemVuiTiepTheo, type BoKhac } from "./niem-vui-tiep-theo";

afterEach(cleanup);

const DS: BoKhac[] = [{ nguon: "tu-sach", ten: "Tủ sách gia đình", soMon: 4, anh: null }];

describe("[ĐẢO HF5 §3, 19/12/2026] dev/host lạ: khối quà vẫn đủ lối đi nội bộ, không link sang Cổng PH", () => {
  it("bản gọn: hiện khối + một nút về /goc-gia-dinh", () => {
    const { container } = render(<KhoiKhamPhaQua nguon="disc" bien="gon" />);
    expect(screen.getByTestId("khoi-kham-pha-qua")).toBeTruthy();
    expect(Array.from(container.querySelectorAll("a")).map((a) => a.getAttribute("href"))).toEqual(["/goc-gia-dinh"]);
  });
  it("bản dài / NiemVuiTiepTheo: thẻ bộ quà → trang công cụ, nút «Xem các bộ quà khác» → /goc-gia-dinh, không còn «Khám phá bộ quà tặng»", () => {
    const { container } = render(<NiemVuiTiepTheo dsKhac={DS} />);
    expect(screen.getByRole("heading", { name: "Niềm vui chưa dừng lại ở đây!" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Khám phá bộ quà tặng/ })).toBeNull();
    expect(Array.from(container.querySelectorAll("a")).map((a) => a.getAttribute("href"))).toEqual(["/tu-sach", "/goc-gia-dinh"]);
  });
  it("lời mời tài khoản: không liên kết nào", () => {
    render(<KhoiTaiKhoanGiaDinh />);
    expect(screen.queryAllByRole("link").length).toBe(0);
  });
});
