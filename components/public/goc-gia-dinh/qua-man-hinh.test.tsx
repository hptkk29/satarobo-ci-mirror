// @vitest-environment jsdom
/**
 * [GGD-MH] Dựng THẬT cả 15 món quà (hồ sơ Robot có kết quả mẫu) — đầu vào của phép đo màn hình `scripts/goc-gia-dinh/do-man-hinh-qua.mjs`
 * (đặt `RA_QUA=<thư mục>` thì ghi HTML từng món ra đó). Ở đây chỉ kiểm dựng đủ; bố cục phải đo trong trình duyệt thật.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { ketQuaMau } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";
import { RENDERER_QUA } from "./qua/registry";

afterEach(cleanup);

const DS = NGUON_QUA.flatMap((nguon) => boQuaDangBat(nguon)!.mon.map((mon) => ({ nguon, mon, khoa: `${nguon}-${mon.id}` })));

describe("[GGD-MH-02] nguyên nhân tràn màn hình đã đo (ghim; phép đo thật ở script)", () => {
  // «Thẻ sưu tầm» / «Hình nền»: cột lưới NGẦM ĐỊNH trong `li` nở theo bề rộng gốc của ảnh Robot ⇒ thẻ vượt mép (375: phải=393) và đè nhau ở 880.
  it("ô của lưới quà khai cột minmax(0,1fr)", () => {
    const css = readFileSync("app/(public)/pub-design/disc-v2.css", "utf8");
    expect(css).toContain(":where(.page) .dv2-qua-luoi li{display:grid;grid-template-columns:minmax(0,1fr);");
  });
});

describe("[GGD-MH-01] cả 15 món dựng được", () => {
  it("đủ 15 món đang bật, mỗi món có nội dung; hồ sơ Robot dựng từ kết quả mẫu", async () => {
    expect(DS).toHaveLength(15);
    const may = new Map<string, string>();
    const KQ = JSON.stringify({ v: 1, ketQua: ketQuaMau("pha-DI") });
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      value: { getItem: (k: string) => may.get(k) ?? KQ, setItem: (k: string, v: string) => void may.set(k, v), removeItem: (k: string) => void may.delete(k) },
    });
    for (const { nguon, mon, khoa } of DS) {
      const R = RENDERER_QUA[nguon][mon.id]!;
      const { container } = render(<R mon={mon} />);
      await act(async () => {});
      expect((container.textContent ?? "").trim().length, khoa).toBeGreaterThan(20);
      // Hotfix P0 02/12 (D1): trang quà công khai KHÔNG dựng hồ sơ đầy đủ từ kết quả trong tab — chỉ chỉ đường nhận qua email.
      if (mon.id === "ho-so-robot") {
        expect(container.querySelectorAll(".ggd-trang-in").length, "trang quà công khai không dựng hồ sơ riêng").toBe(0);
        expect(container.querySelector('[data-testid="disc-ho-so-qua-email"]'), khoa).not.toBeNull();
      }
      if (process.env.RA_QUA) writeFileSync(`${process.env.RA_QUA}/${khoa}.html`, container.innerHTML);
      cleanup();
    }
  });
});
