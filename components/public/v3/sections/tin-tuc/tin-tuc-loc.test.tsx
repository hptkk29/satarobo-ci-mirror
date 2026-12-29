// @vitest-environment jsdom
// [PUB3-TT-06] THAO TÁC thật trên danh sách tin tức (QA #1354): lọc chuyên mục, «Xem thêm», bàn phím (tiêu điểm hiện trên nhãn-nút, radio dùng phím mũi tên ⇒ sự kiện click như chuột). CSS THẬT trong jsdom.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import type { DanhSachTinTucDto } from "@/lib/public-site/bindings/tin-tuc-dto";
import { Dau } from "./dau";
import { Luoi } from "./luoi";

const CSS = readFileSync(resolve(process.cwd(), "components/public/v3/sections/tin-tuc/pub3-tin-tuc.css"), "utf8");
const CM = ["Sự kiện", "Ưu đãi", "Góc phụ huynh"];
const dto = (n: number): DanhSachTinTucDto => ({
  chuyenMuc: CM.map((nhan) => ({ nhan })),
  bai: Array.from({ length: n }, (_, i) => ({
    slug: `bai-${i}`,
    tieuDe: `Bài ${i}`,
    tomTat: "t",
    anhBia: null,
    chuyenMuc: CM[i % 3]!,
    chiSoChuyenMuc: i % 3,
    phutDoc: 3,
    ngay: "01/12/2026",
  })),
});
const DAU = { tieuDe: "TIN TỨC", moTa: "m", nhanTatCa: "Tất cả", nhanNhom: "Lọc theo chuyên mục" };
const LUOI = { tieuDe: "Bài viết", nhanXemThem: "Xem thêm bài viết", nhanThuGon: "Thu gọn", rong: "r" };

function dung(n: number) {
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);
  const data = { "tin-tuc.danh-sach": dto(n) };
  const r = render(
    <div className="page">
      <div className="pub3">
        <Dau props={DAU} data={data} />
        <Luoi props={LUOI} data={data} />
      </div>
    </div>,
  );
  return { ...r, huy: () => style.remove() };
}
const hien = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>(".pub-tt-the")].filter((e) => getComputedStyle(e).display !== "none").map((e) => e.querySelector(".pub-tt-the-tieu")!.textContent!);

afterEach(() => cleanup());

describe("[PUB3-TT-06] thao tác lọc / Xem thêm / bàn phím (QA #1354)", () => {
  it("[PUB3-TT-06a] 12 bài: mặc định hiện 9; bấm «Xem thêm» (nhãn) ⇒ hiện đủ 12 và nút biến mất", () => {
    const { container, huy } = dung(12);
    expect(hien(container)).toHaveLength(9);
    const nut = container.querySelector<HTMLElement>(".pub-tt-them-nut")!;
    expect(getComputedStyle(nut).display).not.toBe("none");
    fireEvent.click(nut);
    expect((container.querySelector("#pub-tt-them") as HTMLInputElement).checked).toBe(true);
    expect(hien(container)).toHaveLength(12);
    // mở rồi ⇒ nhãn VẪN hiện nhưng đổi chữ thành «Thu gọn» (không để ô vô hình nhận Tab mà không có nhãn hiện)
    expect(getComputedStyle(nut).display).not.toBe("none");
    expect(getComputedStyle(nut.querySelector(".pub-tt-them-mo")!).display).toBe("none");
    expect(getComputedStyle(nut.querySelector(".pub-tt-them-dong")!).display).not.toBe("none");
    fireEvent.click(nut); // Thu gọn
    expect(hien(container)).toHaveLength(9);
    huy();
  });

  it("[PUB3-TT-06b] bàn phím: checkbox «Xem thêm» nhận tiêu điểm; Space = click ⇒ bật/tắt; luật CSS hiện vòng tiêu điểm trên NHÃN-NÚT; radio chuyên mục cũng hiện vòng tiêu điểm trên chip", () => {
    const { container, huy } = dung(12);
    const o = container.querySelector<HTMLInputElement>("#pub-tt-them")!;
    o.focus();
    expect(document.activeElement).toBe(o);
    fireEvent.click(o); // Space trên checkbox phát click
    expect(o.checked).toBe(true);
    expect(hien(container)).toHaveLength(12);
    fireEvent.click(o);
    expect(hien(container)).toHaveLength(9);
    expect(CSS).toMatch(/#pub-tt-them:focus-visible ~ \.pub-tt-them-nut \{[^}]*outline: 2px solid/);
    expect(CSS).toMatch(/\.pub-tt-radio:focus-visible \+ \.pub-tt-chip \{[^}]*outline: 2px solid/);
    huy();
  });

  it("[PUB3-TT-06c] lọc chuyên mục: chọn chip (hoặc phím mũi tên chọn radio) ⇒ chỉ còn bài đúng chuyên mục, KHÔNG bị giới hạn 9, nút «Xem thêm» ẩn; về «Tất cả» ⇒ trở lại", () => {
    const { container, huy } = dung(30);
    expect(hien(container)).toHaveLength(9);
    fireEvent.click(container.querySelector('label[for="pub-tt-cm-1"]')!); // «Ưu đãi»: 10 bài
    const loc = hien(container);
    expect(loc).toHaveLength(10);
    expect(loc.every((t) => Number(t.replace("Bài ", "")) % 3 === 1)).toBe(true);
    expect(getComputedStyle(container.querySelector(".pub-tt-them-nut")!).display).toBe("none");
    // đang lọc: nhãn ẩn ⇒ CHECKBOX cũng ra khỏi thứ tự Tab (display:none)
    expect(getComputedStyle(container.querySelector("#pub-tt-them")!).display).toBe("none");
    fireEvent.click(container.querySelector("#pub-tt-cm-2")!); // radio chọn bằng phím mũi tên ⇒ sự kiện click
    expect(hien(container).every((t) => Number(t.replace("Bài ", "")) % 3 === 2)).toBe(true);
    fireEvent.click(container.querySelector('label[for="pub-tt-cm-tat"]')!);
    expect(hien(container)).toHaveLength(9);
    // bỏ lọc ⇒ nhãn + checkbox quay lại thứ tự Tab
    expect(getComputedStyle(container.querySelector("#pub-tt-them")!).display).not.toBe("none");
    expect(getComputedStyle(container.querySelector(".pub-tt-them-nut")!).display).not.toBe("none");
    huy();
  });

  it("[PUB3-TT-06e] QUY TẮC BÀN PHÍM tổng quát ở mọi trạng thái: ô vô hình nào còn nhận Tab thì NHÃN của nó phải đang hiện (tiêu điểm nhìn thấy) — đóng / mở / đang lọc", () => {
    const { container, huy } = dung(12);
    const tabDuoc = (el: HTMLElement | null) => !!el && getComputedStyle(el).display !== "none";
    const kiem = (trangThai: string) => {
      for (const o of container.querySelectorAll<HTMLInputElement>("input.pub-tt-radio")) {
        if (!tabDuoc(o)) continue; // ô đã ra khỏi thứ tự Tab ⇒ không cần nhãn
        const nhan = container.querySelector<HTMLElement>(`label[for="${o.id}"]`);
        expect(tabDuoc(nhan), `${trangThai}: ô #${o.id} nhận Tab nhưng nhãn bị ẩn`).toBe(true);
      }
    };
    kiem("đóng");
    fireEvent.click(container.querySelector("#pub-tt-them")!);
    kiem("mở");
    fireEvent.click(container.querySelector('label[for="pub-tt-cm-0"]')!);
    kiem("đang lọc");
    fireEvent.click(container.querySelector('label[for="pub-tt-cm-tat"]')!);
    kiem("bỏ lọc");
    huy();
  });

  it("[PUB3-TT-06d] ≤9 bài: không có checkbox «Xem thêm» trong DOM (không có ô vô hình để Tab dừng)", () => {
    const { container, huy } = dung(9);
    expect(container.querySelector("#pub-tt-them")).toBeNull();
    expect(container.querySelector(".pub-tt-them-nut")).toBeNull();
    expect(hien(container)).toHaveLength(9);
    huy();
  });
});
