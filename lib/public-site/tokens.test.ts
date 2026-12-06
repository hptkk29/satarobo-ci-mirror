// PS-v3 N-1 — lưới token: đủ hai mode, CSS khớp `tokens.ts`, `tokens.ts` khớp số đo Figma.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PUB_BIEN_MAU, PUB_BIEN_SO, PUB_KIEU_CHU, tenBienCss, tenBienKieuChu } from "./tokens";

const CSS = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/pub3-token.css"), "utf8").replace(/\r\n/g, "\n");
const CSS_KHONG_CHU_THICH = CSS.replace(/\/\*[\s\S]*?\*\//g, "");

/** Các khối `selector { … }` phẳng, giữ nguyên thứ tự và cả khai báo lặp. */
const KHOI = [...CSS_KHONG_CHU_THICH.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  selector: m[1].trim(),
  khaiBao: m[2]
    .split(";")
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => [d.slice(0, d.indexOf(":")).trim(), d.slice(d.indexOf(":") + 1).trim()] as const),
}));

const bang = (selector: string) => new Map(KHOI.find((k) => k.selector === selector)?.khaiBao ?? []);
const px = (n: number) => `${n}px`;
const em = (phanTram: number) => `${Number((phanTram / 100).toFixed(4))}em`;

function mongDoiSang(): Map<string, string> {
  const m = new Map<string, string>();
  for (const [ten, sang] of PUB_BIEN_MAU) m.set(tenBienCss(ten), sang);
  for (const [ten, sang] of PUB_BIEN_SO) m.set(tenBienCss(ten), px(sang));
  for (const k of PUB_KIEU_CHU) {
    const v = tenBienKieuChu(k.ten);
    m.set(v.size, px(k.coChu));
    m.set(v.line, px(k.caoDong));
    m.set(v.weight, String(k.doDam));
    m.set(v.tracking, em(k.giaChuPhanTram));
  }
  return m;
}

/** FNV-1a 32 — CÙNG thuật toán và cùng dạng dòng đã chạy trong Figma (use_figma chỉ đọc, 30/11/2026). */
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

describe("[PUB3-TK-01] tokens.ts khớp số đo Figma", () => {
  it("[PUB3-TK-01a] đủ 58 biến (35 màu + 23 số) và 28 text style", () => {
    expect(PUB_BIEN_MAU).toHaveLength(35);
    expect(PUB_BIEN_SO).toHaveLength(23);
    expect(PUB_BIEN_MAU.length + PUB_BIEN_SO.length).toBe(58);
    expect(PUB_KIEU_CHU).toHaveLength(28);
  });

  it("[PUB3-TK-01b] dấu vân tay 58 biến × 2 mode bằng dấu đo trong Figma", () => {
    const dong = [...PUB_BIEN_MAU, ...PUB_BIEN_SO].map((b) => b.join("|"));
    expect(fnv(dong.sort().join("\n"))).toBe("b80cba9b");
  });

  it("[PUB3-TK-01c] dấu vân tay 28 text style bằng dấu đo trong Figma", () => {
    const dong = PUB_KIEU_CHU.map((k) => [k.ten, k.phong, k.kieu, k.coChu, k.caoDong, k.giaChuPhanTram].join("|"));
    expect(fnv(dong.sort().join("\n"))).toBe("5fd0e983");
  });

  it("[PUB3-TK-01d] tên kiểu phông khớp độ đậm", () => {
    const doDam = { Regular: 400, Medium: 500, SemiBold: 600, Bold: 700, ExtraBold: 800 } as const;
    for (const k of PUB_KIEU_CHU) expect(k.doDam, k.ten).toBe(doDam[k.kieu]);
  });

  it("[PUB3-TK-01e] tên biến CSS không trùng nhau", () => {
    const ten = [
      ...[...PUB_BIEN_MAU, ...PUB_BIEN_SO].map(([t]) => tenBienCss(t)),
      ...PUB_KIEU_CHU.flatMap((k) => Object.values(tenBienKieuChu(k.ten))),
    ];
    expect(new Set(ten).size).toBe(ten.length);
    expect(ten).toHaveLength(58 + 28 * 4);
  });
});

describe("[PUB3-TK-02] pub3-token.css khớp tokens.ts, đủ hai mode", () => {
  it("[PUB3-TK-02a] chỉ có đúng hai khối `.page` rồi `.page.theme-dark`; không at-rule, không ngoặc thừa", () => {
    expect(KHOI.map((k) => k.selector)).toEqual([".page", ".page.theme-dark"]);
    expect(CSS_KHONG_CHU_THICH.replace(/[^{}]+\{[^{}]*\}/g, "").trim()).toBe("");
    expect(CSS_KHONG_CHU_THICH).not.toContain("@");
  });

  it("[PUB3-TK-02b] không khối nào khai trùng biến", () => {
    for (const k of KHOI) expect(new Set(k.khaiBao.map(([t]) => t)).size, k.selector).toBe(k.khaiBao.length);
  });

  it("[PUB3-TK-02c] mode Sáng: `.page` khai đúng và đủ mọi biến", () => {
    expect(Object.fromEntries(bang(".page"))).toEqual(Object.fromEntries(mongDoiSang()));
  });

  it("[PUB3-TK-02d] mode Tối: `.page.theme-dark` khai lại đủ 35 màu với giá trị Tối", () => {
    const mongDoi = Object.fromEntries(PUB_BIEN_MAU.map(([ten, , toi]) => [tenBienCss(ten), toi]));
    expect(Object.fromEntries(bang(".page.theme-dark"))).toEqual(mongDoi);
  });

  it("[PUB3-TK-02e] giá trị HIỆU LỰC ở mode Tối đúng cho cả 58 biến (biến số kế thừa từ `.page`)", () => {
    const hieuLuc = new Map([...bang(".page"), ...bang(".page.theme-dark")]);
    for (const [ten, , toi] of PUB_BIEN_MAU) expect(hieuLuc.get(tenBienCss(ten)), ten).toBe(toi);
    for (const [ten, , toi] of PUB_BIEN_SO) expect(hieuLuc.get(tenBienCss(ten)), ten).toBe(px(toi));
  });

  it("[PUB3-TK-02f] không gắn phông, không khai thuộc tính nào ngoài biến `--pub-*`", () => {
    for (const k of KHOI) for (const [ten] of k.khaiBao) expect(ten).toMatch(/^--pub-[a-z0-9-]+$/);
    expect(CSS_KHONG_CHU_THICH).not.toMatch(/font-family|Barlow|Vietnam/i);
  });
});
