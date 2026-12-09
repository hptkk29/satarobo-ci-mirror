// @vitest-environment jsdom
// PS-v3 — [PUB3-TM-05] GioHangTrenMay: nút chính của tóm tắt theo `hanhDongChinh` do server quyết (cờ thanh toán) — hai nhánh.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GioHangTrenMay } from "./gio-hang-tren-may";
import { KHOA_LUU_GIO, type MucBangGia } from "./gio";

const BANG: MucBangGia[] = [{ id: "a", ten: "Khoá A", href: "/khoa-online/a", nhan: "Khoá online · 6 tháng", gia: { hien: "490.000đ", goc: null, so: 490_000 }, sapMo: null }];

beforeEach(() => window.localStorage.setItem(KHOA_LUU_GIO, JSON.stringify({ v: 1, dong: [{ loai: "khoa-online", id: "a", soLuong: 1 }] })));
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("[PUB3-TM-05] nút chính của giỏ theo cờ thanh toán", () => {
  it("[PUB3-TM-05a] thanh toán BẬT ⇒ «Tiến hành thanh toán» → /thanh-toan", () => {
    render(<GioHangTrenMay bangGia={BANG} loiBangGia={false} hanhDongChinh={{ nhan: "Tiến hành thanh toán", href: "/thanh-toan" }} />);
    expect(screen.getByRole("link", { name: /Tiến hành thanh toán/ }).getAttribute("href")).toBe("/thanh-toan");
  });
  it("[PUB3-TM-05b] thanh toán TẮT ⇒ «Nhờ tư vấn đặt khoá» → /lien-he, KHÔNG có liên kết /thanh-toan", () => {
    const { container } = render(<GioHangTrenMay bangGia={BANG} loiBangGia={false} hanhDongChinh={{ nhan: "Nhờ tư vấn đặt khoá", href: "/lien-he?subject=khoa-online" }} />);
    expect(screen.getByRole("link", { name: /Nhờ tư vấn đặt khoá/ }).getAttribute("href")).toBe("/lien-he?subject=khoa-online");
    expect(container.innerHTML).not.toContain("/thanh-toan");
  });
});
