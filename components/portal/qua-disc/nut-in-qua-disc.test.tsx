// @vitest-environment jsdom
/** [HF6-W1-IN] Nút In của món DISC trong Cổng PH: đặt/gỡ cờ in, và CSS in KHÔNG lọt sang Public Site. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { CO_IN, NutInQuaDisc } from "./nut-in-qua-disc";

const print = vi.fn();
beforeEach(() => {
  print.mockReset();
  vi.stubGlobal("print", print);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute(CO_IN);
});

describe("[HF6-W1-IN-01] nút In", () => {
  it("đặt cờ lên <html> TRƯỚC khi in; gỡ khi in xong (afterprint)", () => {
    let cotKhiIn: string | null = null;
    print.mockImplementation(() => {
      cotKhiIn = document.documentElement.getAttribute(CO_IN);
    });
    render(<NutInQuaDisc monQua="cam-nang" />);
    fireEvent.click(screen.getByTestId("disc-in-cam-nang"));
    expect(print).toHaveBeenCalledTimes(1);
    expect(cotKhiIn).toBe("1");
    expect(document.documentElement.hasAttribute(CO_IN)).toBe(true);
    window.dispatchEvent(new Event("afterprint"));
    expect(document.documentElement.hasAttribute(CO_IN)).toBe(false);
  });
  it("in lỗi ⇒ gỡ cờ ngay; rời trang giữa chừng ⇒ gỡ cờ khi huỷ component", () => {
    print.mockImplementation(() => {
      throw new Error("khong in duoc");
    });
    const a = render(<NutInQuaDisc monQua="cam-nang" />);
    fireEvent.click(screen.getByTestId("disc-in-cam-nang"));
    expect(document.documentElement.hasAttribute(CO_IN)).toBe(false);
    a.unmount();
    print.mockReset();
    render(<NutInQuaDisc monQua="14-thu-thach" />);
    fireEvent.click(screen.getByTestId("disc-in-14-thu-thach"));
    expect(document.documentElement.hasAttribute(CO_IN)).toBe(true);
    cleanup();
    expect(document.documentElement.hasAttribute(CO_IN)).toBe(false);
  });
  it("nút nằm trong vùng .qd-khong-in (không tự in ra giấy)", () => {
    render(<NutInQuaDisc monQua="cam-nang" />);
    expect(screen.getByTestId("disc-in-cam-nang").closest(".qd-khong-in")).not.toBeNull();
  });
});

describe("[HF6-W1-IN-02] CSS in chỉ ở Cổng PH, không rò rỉ", () => {
  const css = readFileSync("components/portal/qua-disc/in-qua-disc.css", "utf8");
  const mã = css.replace(/\/\*[\s\S]*?\*\//g, "");

  it("mọi luật nằm trong @media print và (trừ .qd-khong-in) bị khoá bằng cờ html[data-qd-in]", () => {
    expect(mã.trimStart().startsWith("@media print")).toBe(true);
    const bochuoi = mã
      .split("\n")
      .map((d) => d.trim())
      .filter((d) => d.includes("{") && !d.startsWith("@"));
    expect(bochuoi.length).toBeGreaterThan(20);
    for (const d of bochuoi) {
      const chon = d.slice(0, d.indexOf("{"));
      if (chon.trim() === ".qd-khong-in") continue;
      expect(chon, d).toContain("html[data-qd-in]");
    }
  });
  it("không có @page toàn cục (sẽ đổi lề in của mọi trang khác sau khi đã nạp)", () => {
    expect(mã).not.toMatch(/@page/);
  });
  it("Public Site không import CSS in / nút In của Cổng, và CSS Public vẫn không có @media print", () => {
    const quet = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => {
        const p = join(dir, n);
        return statSync(p).isDirectory() ? quet(p) : /\.(tsx?|css)$/.test(n) && !/\.test\./.test(n) ? [p] : [];
      });
    for (const f of [...quet("components/public"), ...quet("app/(public)")]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/in-qua-disc|nut-in-qua-disc/);
    }
    for (const t of ["disc.css", "disc-ket-qua.css", "disc-qua.css", "disc-v2.css", "goc-gia-dinh-qua.css"]) {
      expect(readFileSync(`app/(public)/pub-design/${t}`, "utf8"), t).not.toMatch(/@media\s+print|@page\b/);
    }
  });
});
