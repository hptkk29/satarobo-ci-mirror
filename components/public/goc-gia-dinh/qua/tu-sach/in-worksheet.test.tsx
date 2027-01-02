// @vitest-environment jsdom
/**
 * [GGD-TS-IN-PUB-*] ĐẢO HF4/HF5-F3 (Owner 19/12/2026, phản hồi khách «ko làm được» ở worksheet «30 thử thách tư duy»):
 * trình xem từng tờ trên Public Site có «Xem đáp án», «In tờ này», «In cả bộ». CSS in chỉ bật khi nút đặt cờ `html[data-tsq-in]`.
 */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BO_QUA_TU_SACH } from "@/lib/goc-gia-dinh/qua/tu-sach";
import { MON_QUA_TU_SACH } from ".";
import { CO_IN } from "./xem-tung-to";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute(CO_IN);
});

const dungThuThach = () => {
  const R = MON_QUA_TU_SACH["30-thu-thach"]!;
  return render(<R mon={BO_QUA_TU_SACH.mon.find((m) => m.id === "30-thu-thach")!} />);
};
/** Tách danh sách selector theo dấu phẩy NGOÀI ngoặc (`:is(p,li)` là một selector). */
const tachSelector = (nhom: string): string[] => {
  const ra: string[] = [];
  let sau = 0;
  let cu = "";
  for (const k of nhom) {
    if (k === "(") sau++;
    if (k === ")") sau--;
    if (k === "," && sau === 0) {
      ra.push(cu);
      cu = "";
    } else cu += k;
  }
  return [...ra, cu];
};
const toDangXem = (c: HTMLElement) => c.querySelector(".tsq-cac-to")!.getAttribute("data-to");

describe("[GGD-TS-IN-PUB-01] nút «Xem đáp án» mở đáp án CÙNG nhóm tuổi và quay lại đúng tờ đề", () => {
  it("trang 1 ⇒ «Xem đáp án» ⇒ trang 7 (sau 6 trang đề) ⇒ «Về trang đề» ⇒ trang 1", () => {
    const { container } = dungThuThach();
    expect(toDangXem(container)).toBe("1");
    fireEvent.click(screen.getByRole("button", { name: /Xem đáp án/ }));
    expect(toDangXem(container)).toBe("7");
    expect(container.querySelectorAll(".ggd-trang-in")[6]!.textContent).toContain("Đáp án");
    fireEvent.click(screen.getByRole("button", { name: /Về trang đề/ }));
    expect(toDangXem(container)).toBe("1");
  });

  it("mỗi tờ đề ⇒ đáp án của đúng nhóm tuổi đó, đủ mọi câu trên tờ; về lại đúng tờ vừa rời", () => {
    const { container } = dungThuThach();
    const trang = () => [...container.querySelectorAll(".ggd-trang-in")];
    const nhom = (i: number) => /bé (\d+-\d+) tuổi/i.exec(trang()[i]!.querySelector("h2")!.textContent!)![1];
    for (let de = 1; de <= 6; de++) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Trang ${de}:`) }));
      fireEvent.click(screen.getByRole("button", { name: /Xem đáp án/ }));
      const dap = Number(toDangXem(container));
      expect(dap).toBeGreaterThan(6);
      expect(nhom(dap - 1), `tờ đề ${de}`).toBe(nhom(de - 1));
      for (const c of trang()[de - 1]!.querySelectorAll(".tsq-cau-ten b")) expect(trang()[dap - 1]!.textContent).toContain(c.textContent);
      fireEvent.click(screen.getByRole("button", { name: /Về trang đề/ }));
      expect(toDangXem(container)).toBe(String(de));
    }
  });

  it("mở thẳng trang đáp án từ cột số trang ⇒ «Về trang đề» về tờ đề đầu của nhóm đó, không về nhóm 6-7", () => {
    const { container } = dungThuThach();
    fireEvent.click(screen.getByRole("button", { name: /^Trang 9:/ }));
    fireEvent.click(screen.getByRole("button", { name: /Về trang đề/ }));
    expect(toDangXem(container)).toBe("5");
  });
});

describe("[GGD-TS-IN-PUB-02] nút in đặt cờ NGAY trước window.print, gỡ khi in xong", () => {
  it.each([
    [/In tờ này/, "to"],
    [/In cả bộ \(9 trang\)/, "bo"],
  ] as const)("%s ⇒ html[data-tsq-in=%j] lúc gọi print; afterprint ⇒ gỡ cờ", (ten, cheDo) => {
    let coLucIn: string | null = "chua-goi";
    const inRa = vi.fn(() => {
      coLucIn = document.documentElement.getAttribute(CO_IN);
    });
    vi.stubGlobal("print", inRa);
    dungThuThach();
    expect(document.documentElement.hasAttribute(CO_IN)).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: ten }));
    expect(inRa).toHaveBeenCalledTimes(1);
    expect(coLucIn).toBe(cheDo);
    window.dispatchEvent(new Event("afterprint"));
    expect(document.documentElement.hasAttribute(CO_IN)).toBe(false);
  });
  it("thanh hành động không bị in (nằm trong vùng .ggd-khong-in)", () => {
    dungThuThach();
    expect(screen.getByRole("button", { name: /In tờ này/ }).closest(".ggd-khong-in")).not.toBeNull();
  });
});

describe("[GGD-TS-IN-PUB-03] CSS in của Public bị KHOÁ bằng cờ — Ctrl+P thường / trang khác không đổi", () => {
  const css = readFileSync("app/(public)/pub-design/tu-sach-qua-in.css", "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "");
  const khoiIn = css.slice(css.indexOf("@media print{"));
  it("có @media print A4 lề 12mm, mỗi tờ một trang", () => {
    expect(khoiIn).toContain("@page{size:A4;margin:12mm}");
    expect(khoiIn).toContain("break-after:page");
  });
  it("MỌI selector trong khối in bắt đầu bằng html[data-tsq-in", () => {
    const chon = [...khoiIn.matchAll(/([^{}]+)\{[^{}]*\}/g)].map((m) => m[1]!.trim()).filter((s) => !s.startsWith("@page"));
    expect(chon.length).toBeGreaterThan(10);
    for (const nhom of chon) for (const s of tachSelector(nhom)) expect(s.trim(), nhom).toMatch(/^html\[data-tsq-in/);
  });
  it("«In tờ này» có luật riêng ẩn tờ không chọn (đủ 9 tờ)", () => {
    for (let i = 1; i <= 9; i++) expect(khoiIn).toContain(`html[data-tsq-in="to"] .tsq-xem .tsq-cac-to[data-to="${i}"]>.ggd-trang-in:not(:nth-child(${i}))`);
  });
  it("tệp in chỉ được trình xem từng tờ nạp", () => {
    expect(readFileSync("components/public/goc-gia-dinh/qua/tu-sach/xem-tung-to.tsx", "utf8")).toContain('import "@/app/(public)/pub-design/tu-sach-qua-in.css"');
  });
});
