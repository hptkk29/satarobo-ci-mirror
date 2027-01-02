// @vitest-environment jsdom
/** [GGD-UI-DT-*] Khối nhận quà đổi hai dòng chữ nói về «con» khi người xem kết quả là người lớn; mặc định giữ chữ cũ. Phiếu, đồng ý, gửi: không đổi. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { KhoiNhanQua } from "./khoi-nhan-qua";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";

const BO = boQuaDangBat("suc-khoe")!;

beforeEach(() => {
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({ ok: true, macDinh: "Tp Đà Nẵng", phuong: [] }) }) as Response),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const nhanQua = () => fireEvent.click(screen.getAllByRole("button", { name: /Đồng ý và nhận quà/ })[0]!);

describe("[GGD-UI-DT-01] chữ theo đối tượng", () => {
  it("mặc định: «Bộ quà dành cho con» ở khối và «Nhận món quà dành cho con.» ở phiếu (chữ cũ giữ nguyên)", () => {
    render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
    expect(document.body.textContent).toContain("Bộ quà dành cho con");
    nhanQua();
    expect(document.body.textContent).toContain("Nhận món quà dành cho con.");
  });

  it("người lớn: không còn «dành cho con» ở khối lẫn phiếu; có «Bộ quà cho cả nhà» và «Nhận món quà cho cả nhà.»", () => {
    render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" doiTuong="nguoi-lon" />);
    expect(document.body.textContent).toContain("Bộ quà cho cả nhà");
    expect(document.body.textContent).not.toContain("dành cho con");
    nhanQua();
    expect(document.body.textContent).toContain("Nhận món quà cho cả nhà.");
    expect(document.body.textContent).not.toContain("dành cho con");
    // phiếu vẫn nguyên: ô số điện thoại; không còn ô tích (nút = đồng ý)
    expect(screen.getAllByRole("textbox").length).toBeGreaterThan(0);
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  });
});
