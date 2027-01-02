// @vitest-environment jsdom
/**
 * [GGD3-VO-*] Vỏ V3 cho Tủ sách / Sức khoẻ (Owner 18/12/2026): gốc `.pub3` + lớp cầu nối, và cổng bật ở `page.tsx` chỉ khi danh sách
 * route V3 GỌI TÊN trang (`*` không bật).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({ Barlow_Condensed: () => ({ variable: "f-barlow" }) }));

import { VoGgdV3 } from "./vo-v3";

const doc = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8");

describe("[GGD3-VO-01] vỏ", () => {
  it("gắn `.pub3 .ggd3 .ggd3--<trang>` + data-pub3, giữ nguyên con bên trong", () => {
    const { container } = render(
      <VoGgdV3 trang="tu-sach">
        <p id="con">x</p>
      </VoGgdV3>,
    );
    const goc = container.firstElementChild!;
    expect(goc.className).toMatch(/\bpub3\b/);
    expect(goc.className).toMatch(/\bggd3 ggd3--tu-sach\b/);
    expect(goc.getAttribute("data-pub3")).toBe("tu-sach");
    expect(goc.querySelector("#con")?.textContent).toBe("x");
  });

  it("CSS cầu nối không đè thẻ hỏi đáp Tủ sách (từng làm chữ dính mép và hiện hai dấu «+», 29/12/2026)", () => {
    const css = doc("components/public/goc-gia-dinh/v3/ggd3-cau-noi.css").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/\.tsv-hoi\b/);
    expect(doc("app/(public)/pub-design/tu-sach-v2.css")).toMatch(/\.tsv-hoi-o summary\{[^}]*padding:14px 18px 14px 20px/);
  });

  it("CSS cầu nối không khai lớp `pub-*` và mọi luật nằm dưới `.page .pub3.ggd3`", () => {
    const css = doc("components/public/goc-gia-dinh/v3/ggd3-cau-noi.css").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/\.pub-[\w-]+/);
    // Bỏ ruột `:is(...)` / `:not(...)` (dấu phẩy bên trong không phải tách bộ chọn), rồi tách theo dấu phẩy cấp ngoài.
    const phang = css.replace(/@media[^{]*\{/g, "").replace(/\([^()]*\)/g, "()");
    const sel = [...phang.matchAll(/([^{}]+)\{/g)].map((m) => m[1]!.trim()).filter(Boolean);
    expect(sel.length).toBeGreaterThan(5);
    for (const s of sel.flatMap((x) => x.split(",").map((y) => y.trim()))) expect(s, s).toMatch(/^\.page \.pub3\.ggd3\b/);
  });
});

describe("[GGD3-VO-02] cổng bật ở page.tsx", () => {
  it.each([
    ["app/(public)/tu-sach/page.tsx", 'isGocGiaDinhV2Enabled() && daChuyenV3("tu-sach", danhSachRouteV3()) && routeV3DuocGoiTen("tu-sach")'],
    ["app/(public)/suc-khoe/page.tsx", 'daChuyenV3("suc-khoe", danhSachRouteV3()) && routeV3DuocGoiTen("suc-khoe")'],
  ])("%s — chỉ khi gọi tên, một lời gọi daChuyenV3", (f, cong) => {
    const s = doc(f);
    expect(s).toContain(cong);
    expect(s.match(/daChuyenV3\(/g)).toHaveLength(1);
    expect(s).toContain("<VoGgdV3 trang=");
  });
});
