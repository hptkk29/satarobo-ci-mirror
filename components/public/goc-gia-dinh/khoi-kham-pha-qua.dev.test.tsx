// @vitest-environment jsdom
// Host mặc định của jsdom = localhost (dev): không có Cổng PH đã đo ⇒ KHÔNG dựng link giả, KHÔNG lùi về /goc-gia-dinh (HF5 §3).
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { KhoiKhamPhaQua } from "./khoi-kham-pha-qua";
import { KhoiTaiKhoanGiaDinh } from "./khoi-tai-khoan-gia-dinh";
import { NiemVuiTiepTheo, type BoKhac } from "./niem-vui-tiep-theo";

afterEach(cleanup);

const DS: BoKhac[] = [{ nguon: "tu-sach", ten: "Tủ sách gia đình", soMon: 4, anh: null }];

describe("[HF5-W5] dev/host lạ ⇒ ẩn CTA Cổng PH, không link giả", () => {
  it("bản gọn: ẩn CẢ KHỐI (không để dòng chữ treo không lối đi)", () => {
    const { container } = render(<KhoiKhamPhaQua nguon="disc" bien="gon" />);
    expect(screen.queryByTestId("khoi-kham-pha-qua")).toBeNull();
    expect(container.querySelectorAll("a").length).toBe(0);
  });
  it("bản dài / NiemVuiTiepTheo: vẫn giới thiệu bộ quà thật nhưng KHÔNG có nút, không trỏ /goc-gia-dinh", () => {
    const { container } = render(<NiemVuiTiepTheo dsKhac={DS} />);
    expect(screen.getByRole("heading", { name: "Niềm vui chưa dừng lại ở đây!" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Khám phá bộ quà tặng/ })).toBeNull();
    expect(container.querySelector('a[href="/goc-gia-dinh"]')).toBeNull();
  });
  it("lời mời tài khoản: không liên kết nào", () => {
    render(<KhoiTaiKhoanGiaDinh />);
    expect(screen.queryAllByRole("link").length).toBe(0);
  });
});
