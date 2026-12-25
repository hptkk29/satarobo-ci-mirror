// @vitest-environment jsdom
// [PUB3-TD-06] THAO TÁC lọc thật: bấm nhãn (radio) ⇒ CSS `:has(#id:checked)` ẩn đúng dòng. Dùng CSS thật của khối trong jsdom.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import type { DanhSachViecLamDto } from "@/lib/public-site/bindings/tuyen-dung-dto";
import { DanhSach } from "./danh-sach";

const CSS = readFileSync(resolve(process.cwd(), "components/public/v3/sections/tuyen-dung/pub3-tuyen-dung.css"), "utf8");
const dto = (): DanhSachViecLamDto => ({
  email: "hr@example.test",
  linkGuiCv: "mailto:hr@example.test",
  tieuDeThuChuDong: "CV",
  tabHinhThuc: [{ nhan: "Toàn thời gian" }, { nhan: "Bán thời gian" }],
  tabDiaDiem: Array.from({ length: 8 }, (_, i) => ({ nhan: `Cơ sở ${i + 1}` })),
  viTri: Array.from({ length: 8 }, (_, i) => ({
    slug: `v-${i}`,
    tieuDe: `Vị trí ${i}`,
    boPhan: null,
    diaDiem: `Cơ sở ${i + 1}`,
    hinhThuc: i % 2 ? "Bán thời gian" : "Toàn thời gian",
    luong: null,
    tomTat: "t",
    hanNop: null,
    chiSoHinhThuc: i % 2,
    chiSoDiaDiem: i,
  })),
});

afterEach(() => cleanup());

/** Dòng nào đang hiện (display khác none) theo CSS thật. */
function dongDangHien(container: HTMLElement): string[] {
  return [...container.querySelectorAll<HTMLElement>(".pub-td-viec")].filter((e) => getComputedStyle(e).display !== "none").map((e) => e.querySelector(".pub-td-viec-ten")!.textContent!);
}

describe("[PUB3-TD-06] thao tác lọc (QA #1339)", () => {
  it("[PUB3-TD-06a] mặc định hiện đủ 8; chọn cơ sở thứ 8 (chỉ số 7, trước đây bị cắt) ⇒ chỉ còn «Vị trí 7»; trở về «Mọi cơ sở» ⇒ hiện đủ lại", () => {
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    const { container } = render(
      <div className="page">
        <div className="pub3">
          <DanhSach props={{ tieuDe: "X", cvChuDong: "Y" }} data={{ "tuyen-dung.danh-sach": dto() }} />
        </div>
      </div>,
    );
    expect(dongDangHien(container)).toHaveLength(8);
    fireEvent.click(container.querySelector('label[for="pub-td-dd-7"]')!);
    expect((container.querySelector("#pub-td-dd-7") as HTMLInputElement).checked).toBe(true);
    expect(dongDangHien(container)).toEqual(["Vị trí 7"]);
    fireEvent.click(container.querySelector('label[for="pub-td-dd-tat"]')!);
    expect(dongDangHien(container)).toHaveLength(8);
    // hai chiều độc lập: «Bán thời gian» (chỉ số 1) + cơ sở 2 (chỉ số 1) ⇒ đúng «Vị trí 1»
    fireEvent.click(container.querySelector('label[for="pub-td-ht-1"]')!);
    expect(dongDangHien(container)).toHaveLength(4);
    fireEvent.click(container.querySelector('label[for="pub-td-dd-1"]')!);
    expect(dongDangHien(container)).toEqual(["Vị trí 1"]);
    style.remove();
  });
});
