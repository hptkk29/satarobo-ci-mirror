// @vitest-environment jsdom
/**
 * [SK-HF5-02] Owner HF5 §2: ô nhập của phiếu nhận quà Sức khỏe phải ở MÀN ĐẦU, ảnh 3 món quà không đứng trên form.
 * Màn công cụ / Sổ gia đình đảo thứ tự bằng CSS (`suc-khoe-cong-cu.css`, `suc-khoe-so.css`: `.ggd-p-khung` flex cột, phiếu `order:-1`) — test này
 * canh hai điều CSS đó dựa vào trên phiếu THẬT (`KhoiNhanQua`, bộ quà Sức khỏe thật trong catalog):
 *  1. phiếu `form.g2-pn`, lời mời `.ggd-p-moi`, ảnh `.ggd-p-xt`, danh sách `.ggd-p-ds` là con TRỰC TIẾP của `.ggd-p-khung` (bộ chọn `>` khớp);
 *  2. phần giới thiệu quà KHÔNG có phần tử nhận Tab ⇒ dù DOM đặt nó trước, phần tử Tab đầu tiên của khối vẫn là ô nhập của phiếu.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { KhoiNhanQua } from "@/components/public/goc-gia-dinh/khoi-nhan-qua";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";

let kho: Map<string, string>;
beforeEach(() => {
  kho = new Map();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: { getItem: (k: string) => kho.get(k) ?? null, setItem: (k: string, v: string) => void kho.set(k, v), removeItem: (k: string) => void kho.delete(k) },
  });
});
afterEach(cleanup);

const LOI_TAB = "a[href], button, input, select, textarea, [tabindex]";

describe("[SK-HF5-02] phiếu nhận quà Sức khỏe: cấu trúc cho CSS đưa ô nhập lên đầu", () => {
  it("phiếu + giới thiệu quà là con trực tiếp của .ggd-p-khung; giới thiệu không có lối Tab; Tab đầu tiên là ô nhập", () => {
    const bo = boQuaDangBat("suc-khoe")!;
    expect(bo).toBeTruthy();
    const { container } = render(<KhoiNhanQua boQua={bo} nguCanh="ket-qua" moTrangPhieu />);
    const khung = container.querySelector(".ggd-p-khung")!;
    expect(khung).not.toBeNull();
    const con = [...khung.children];
    const form = khung.querySelector(":scope > form.g2-pn");
    expect(form).not.toBeNull();
    const gioiThieu = con.filter((e) => e !== form);
    expect(gioiThieu.length).toBeGreaterThan(0);
    // Ảnh 3 món có thật trong bộ Sức khỏe hiện tại ⇒ chính là thứ phải xuống dưới phiếu.
    expect(khung.querySelector(":scope > .ggd-p-xt")).not.toBeNull();
    for (const g of gioiThieu) expect(g.matches(LOI_TAB) || g.querySelector(LOI_TAB) !== null, g.className).toBe(false);
    const dauTien = khung.querySelector(LOI_TAB)!;
    expect(dauTien.tagName).toBe("INPUT");
    expect(form!.contains(dauTien)).toBe(true);
  });
});
