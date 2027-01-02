// PS-v3 N-4 — khối `pub` trong `@theme inline` của app/globals.css (ADR-PS-02 §4.1 luật 5, kết luận S-2).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BIEN_SO_KHONG_VAO_THEME,
  dongKhoiTheme,
  PUB_BIEN_MAU,
  PUB_BIEN_SO,
  PUB_KIEU_CHU,
  tenThemeTailwind,
} from "./tokens";

const GLOBALS = readFileSync(resolve(process.cwd(), "app/globals.css"), "utf8").replace(/\r\n/g, "\n");
const KHONG_CHU_THICH = GLOBALS.replace(/\/\*[\s\S]*?\*\//g, "");

/** Bóc các khối `@theme inline { … }` cấp cao (đếm ngoặc, vì khối đầu có `@keyframes` lồng). */
function khoiTheme(css: string): { dau: number; cuoi: number; than: string }[] {
  const out: { dau: number; cuoi: number; than: string }[] = [];
  const re = /@theme\s+inline\s*\{/g;
  for (let m = re.exec(css); m; m = re.exec(css)) {
    let sau = re.lastIndex;
    let sau0 = 1;
    for (; sau < css.length && sau0 > 0; sau++) {
      if (css[sau] === "{") sau0++;
      else if (css[sau] === "}") sau0--;
    }
    out.push({ dau: m.index, cuoi: sau, than: css.slice(re.lastIndex, sau - 1) });
  }
  return out;
}
const KHOI = khoiTheme(KHONG_CHU_THICH);
const KHOI_PUB = KHOI.find((k) => /--color-pub-/.test(k.than));
const dongCua = (than: string) => [...than.matchAll(/^\s*(--[\w-]+)\s*:\s*([^;]+);\s*$/gm)].map((m) => [m[1]!, m[2]!.trim()] as const);

describe("[PUB3-TW-01] khối `pub` trong @theme inline khớp tokens.ts, từng dòng", () => {
  it("[PUB3-TW-01a] có đúng MỘT khối `pub`, tách khỏi khối @theme inline đầu, đứng ngay sau nó và trước `:root`", () => {
    expect(KHOI.length).toBeGreaterThanOrEqual(2);
    expect(KHOI.filter((k) => /--(color|spacing|radius|text)-pub-/.test(k.than))).toHaveLength(1);
    expect(KHOI_PUB).toBeDefined();
    expect(KHOI[0]!.than).not.toMatch(/-pub-/);
    expect(KHOI[1]).toBe(KHOI_PUB);
    expect(KHOI_PUB!.dau).toBeLessThan(KHONG_CHU_THICH.indexOf("\n:root {"));
  });

  it("[PUB3-TW-01b] đúng và đủ: không thiếu, không thừa, không trùng, đúng thứ tự", () => {
    const co = dongCua(KHOI_PUB!.than);
    const mong = dongKhoiTheme();
    // 35 màu + 8 khoảng cách + 7 kích thước + 7 bo góc + 28 text style × 4 dòng
    expect(co).toHaveLength(35 + 8 + 7 + 7 + 28 * 4);
    expect(co.map(([t]) => t)).toEqual(mong.map(([t]) => t));
    expect(co).toEqual(mong);
    expect(new Set(co.map(([t]) => t)).size).toBe(co.length);
  });

  it("[PUB3-TW-01c] khối chỉ chứa dòng khai biến một dòng: không at-rule, không giá trị cứng", () => {
    const than = KHOI_PUB!.than;
    expect(than).not.toContain("@");
    expect(than).not.toContain("{");
    expect(than.replace(/^\s*--[\w-]+:\s*var\(--pub-[\w-]+\);\s*$/gm, "").trim()).toBe("");
  });

  it("[PUB3-TW-01d] quy tắc đặt tên đúng như MASTER (kiểm tay, không qua hàm sinh)", () => {
    const map = new Map(dongCua(KHOI_PUB!.than));
    expect(map.get("--color-pub-ink")).toBe("var(--pub-ink)");
    expect(map.get("--color-pub-on-cta")).toBe("var(--pub-on-cta)");
    expect(map.get("--spacing-pub-4")).toBe("var(--pub-space-4)");
    expect(map.get("--spacing-pub-12")).toBe("var(--pub-space-12)");
    for (const t of ["control-h", "control-h-sm", "control-h-lg", "touch-min", "table-row-h", "sidebar-w", "tabbar-h"]) {
      expect(map.get(`--spacing-pub-${t}`), t).toBe(`var(--pub-${t})`);
    }
    expect(map.get("--radius-pub-sm")).toBe("var(--pub-radius-sm)");
    expect(map.get("--radius-pub-2xl")).toBe("var(--pub-radius-2xl)");
    expect(map.get("--radius-pub-btn")).toBe("var(--pub-btn-radius)");
    expect(map.get("--radius-pub-card")).toBe("var(--pub-card-radius)");
    expect(map.get("--text-pub-hero")).toBe("var(--pub-type-hero-size)");
    expect(map.get("--text-pub-hero--line-height")).toBe("var(--pub-type-hero-line)");
    expect(map.get("--text-pub-hero--letter-spacing")).toBe("var(--pub-type-hero-tracking)");
    expect(map.get("--text-pub-hero--font-weight")).toBe("var(--pub-type-hero-weight)");
    expect(map.get("--text-pub-hero-m")).toBe("var(--pub-type-hero-m-size)");
  });

  it("[PUB3-TW-01e] `size/text-base` cố ý KHÔNG có trong khối; mọi biến khác của tokens.ts đều có", () => {
    expect(BIEN_SO_KHONG_VAO_THEME).toEqual(["size/text-base"]);
    expect(tenThemeTailwind("size/text-base")).toBeNull();
    expect(KHOI_PUB!.than).not.toMatch(/text-base|--pub-text-base/);
    const khongCo = [...PUB_BIEN_MAU, ...PUB_BIEN_SO].map(([t]) => t).filter((t) => tenThemeTailwind(t) === null);
    expect(khongCo).toEqual(["size/text-base"]);
  });

  it("[PUB3-TW-01f] tên màu và tên text style không giao nhau (cả hai thành `text-pub-*`)", () => {
    const mau = new Set(PUB_BIEN_MAU.map(([t]) => t.replace("color/", "")));
    const chu = PUB_KIEU_CHU.map((k) => k.ten);
    expect(chu.filter((t) => mau.has(t))).toEqual([]);
  });
});

describe("[PUB3-TW-02] khối `pub` không rò sang tên đang có", () => {
  it("[PUB3-TW-02a] khối đầu giữ nguyên: không dòng nào của nó mang `-pub-`", () => {
    expect(dongCua(KHOI[0]!.than).filter(([t, g]) => t.includes("-pub-") || g.includes("--pub-"))).toEqual([]);
  });

  it("[PUB3-TW-02b] ngoài khối `pub`, globals.css không tham chiếu `--pub-*` (biến chỉ sống dưới `.page`)", () => {
    const ngoai = KHONG_CHU_THICH.slice(0, KHOI_PUB!.dau) + KHONG_CHU_THICH.slice(KHOI_PUB!.cuoi);
    expect(ngoai).not.toMatch(/--pub-/);
  });

  it("[PUB3-TW-02c] bộ bóc có đối chứng: khối lồng @keyframes vẫn đóng đúng", () => {
    const r = khoiTheme(
      "@theme inline {\n  --a: 1;\n  @keyframes k { to { x: y } }\n  --b: 2;\n}\n@theme inline {\n  --color-pub-x: var(--pub-x);\n}",
    );
    expect(r).toHaveLength(2);
    expect(dongCua(r[0]!.than).map(([t]) => t)).toEqual(["--a", "--b"]);
    expect(dongCua(r[1]!.than)).toEqual([["--color-pub-x", "var(--pub-x)"]]);
  });
});
