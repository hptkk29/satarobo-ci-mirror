// @vitest-environment jsdom
/**
 * [GGD-LOI-QUA-W202] QA W2-02: nút nổi «Góc gia đình» và trang chủ cũng phải có lối «Mở quà đã nhận» khi máy này từng nhận quà.
 * Trang chủ vẫn TĨNH: lối là mảnh client; máy chưa từng nhận quà thì không gọi máy chủ lượt nào.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { ghiDaNhan } from "@/lib/goc-gia-dinh/dau-da-nhan";
import { mucGocGiaDinh } from "@/lib/public/goc-gia-dinh";
import { NutGocGiaDinh } from "@/components/public/nut-goc-gia-dinh";
import { LoiVaoQuaTrangTinh } from "./loi-vao-qua-trang-tinh";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

const goi = vi.fn();
const traLoi = (status: number, body: unknown) => goi.mockImplementation(async () => new Response(JSON.stringify(body), { status }));
beforeEach(() => {
  window.localStorage.clear();
  goi.mockReset();
  vi.stubGlobal("fetch", goi);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const GOC = mucGocGiaDinh(true, { tuSach: true, sucKhoe: true });
const veNut = () => render(<NutGocGiaDinh goc={GOC} mo setMo={() => {}} />);

describe.each([
  ["bảng nút nổi «Góc gia đình»", veNut],
  ["thanh trên trang chủ", () => render(<LoiVaoQuaTrangTinh />)],
] as const)("[GGD-LOI-QUA-W202] %s", (_ten, ve) => {
  it("máy từng nhận quà + máy chủ còn quà ⇒ có lối mở đúng bộ", async () => {
    ghiDaNhan("disc");
    traLoi(200, { boQua: ["disc", "tu-sach"] });
    ve();
    const lk = await screen.findByTestId("goc-qua-disc");
    expect(lk.getAttribute("href")).toBe("/goc-gia-dinh/qua/disc");
    expect(lk.textContent).toContain("Mở quà đã nhận");
    expect(screen.getByTestId("goc-qua-tu-sach")).toBeTruthy();
    expect(screen.queryByTestId("goc-qua-suc-khoe")).toBeNull();
    expect(lk.closest("[data-loi-vao-qua]"), "để CSS trang Sức khỏe ẩn được cạnh cảnh báo").not.toBeNull();
  });

  it("máy chưa từng nhận quà ⇒ không gọi máy chủ, không có lối", async () => {
    traLoi(200, { boQua: ["disc"] });
    ve();
    await new Promise((r) => setTimeout(r, 20));
    expect(goi).not.toHaveBeenCalled();
    expect(screen.queryByTestId("goc-qua-disc")).toBeNull();
  });

  it.each([["cờ tắt (404)", 404, {}], ["thẻ hết hạn (danh sách rỗng)", 200, { boQua: [] }]] as const)("%s ⇒ không có lối", async (_t, status, body) => {
    ghiDaNhan("disc");
    traLoi(status, body);
    ve();
    await waitFor(() => expect(goi).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId("goc-qua-disc")).toBeNull();
    expect(document.querySelector(".ggd-lv")).toBeNull();
  });
});

describe("[GGD-LOI-QUA-W202] trang chủ vẫn tĩnh", () => {
  const ma = readFileSync("app/(public)/page.tsx", "utf8");
  it("giữ ISR, không đọc cookie / header ở máy chủ, và có gắn thanh client", () => {
    expect(ma).toMatch(/export const revalidate = 60;/);
    expect(ma).not.toMatch(/next\/headers|cookies\(|ThanhQuaDaNhan\b|force-dynamic/);
    expect(ma).toMatch(/<LoiVaoQuaTrangTinh \/>/);
    expect(readFileSync("components/public/goc-gia-dinh/loi-vao-qua-trang-tinh.tsx", "utf8")).toMatch(/^"use client";/);
  });
});
