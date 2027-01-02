// PS-v3 — tương phản (WCAG 2.2 AA) của MỌI trạng thái nút trong pub3-ui.css, ở cả Sáng và Tối. Chữ nút là 15px/600 (cỡ NHỎ ⇒ cần ≥ 4,5:1).
// Màu đọc TRỰC TIẾP từ CSS (`background` / `color` dạng var(--pub-…)) rồi tra ở tokens.ts: sửa CSS sang token kém ⇒ đỏ. Disabled được miễn (WCAG 1.4.3).
// «On photo» đặt trên ảnh có scrim: đo ở TRƯỜNG HỢP XẤU NHẤT = ảnh trắng dưới scrim, và ảnh đen dưới scrim.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { PUB_BIEN_MAU } from "@/lib/public-site/tokens";

const css = readFileSync(resolve(process.cwd(), "components/public/v3/ui/pub3-ui.css"), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "");
type Che = "sang" | "toi";
type Rgba = [number, number, number, number];

const hex = (h: string): Rgba => {
  const n = h.replace("#", "");
  const v = (i: number) => parseInt(n.slice(i, i + 2), 16);
  return [v(0), v(2), v(4), n.length === 8 ? v(6) / 255 : 1];
};
const mau = (bien: string, che: Che): Rgba => {
  const hang = PUB_BIEN_MAU.find(([ten]) => ten === `color/${bien.replace(/^--pub-/, "")}`);
  if (!hang) throw new Error(`token không có: ${bien}`);
  return hex(che === "sang" ? hang[1] : hang[2]);
};
/** Trộn `tren` lên `duoi` (đặc). */
const tron = (tren: Rgba, duoi: Rgba): Rgba => [0, 1, 2].map((i) => tren[i]! * tren[3] + duoi[i]! * (1 - tren[3])).concat(1) as Rgba;
const luong = ([r, g, b]: Rgba) => {
  const k = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * k(r) + 0.7152 * k(g) + 0.0722 * k(b);
};
const tySo = (a: Rgba, b: Rgba) => {
  const [x, y] = [luong(a), luong(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

/** Đọc khai báo của một selector (khối có ĐÚNG selector đó đứng riêng). */
function khai(selector: string): Record<string, string> {
  const m = css.match(new RegExp(`(?:^|\\n)\\s*${selector.replace(/[.*+?^${}()|[\]\\:]/g, "\\$&")}\\s*\\{([^}]*)\\}`));
  if (!m) throw new Error(`không thấy selector ${selector}`);
  return Object.fromEntries([...m[1]!.matchAll(/([a-z-]+)\s*:\s*([^;]+);?/g)].map((x) => [x[1]!, x[2]!.trim()]));
}
const bienCua = (v: string | undefined) => v?.match(/^var\((--pub-[a-z0-9-]+)\)$/)?.[1] ?? null;

const TRANG_THAI = [
  ["chinh", ""],
  ["chinh", ":hover"],
  ["chinh", ":active"],
  ["phu", ""],
  ["phu", ":hover"],
  ["phu", ":active"],
  ["toi", ""],
  ["toi", ":hover"],
  ["toi", ":active"],
  ["anh", ""],
  ["anh", ":hover"],
  ["anh", ":active"],
] as const;

describe("[PUB3-TP-01] tương phản chữ nút ≥ 4,5:1 ở mọi trạng thái, Sáng và Tối", () => {
  const bang: string[] = [];
  const nenTrang: Rgba = [255, 255, 255, 1];
  const nenDen: Rgba = [0, 0, 0, 1];

  for (const che of ["sang", "toi"] as const) {
    it.each(TRANG_THAI)(`[PUB3-TP-01] ${che} · nút «%s»%s`, (kieu, tt) => {
      // Trạng thái chỉ khai phần ĐỔI; phần còn lại thừa hưởng từ luật mặc định của cùng kiểu.
      const d = { ...(tt ? khai(`.page .pub3 .pub-nut--${kieu}`) : {}), ...khai(`.page .pub3 .pub-nut--${kieu}${tt}`) };
      const chu = bienCua(d.color);
      expect(chu, "chữ phải là biến --pub-*").not.toBeNull();
      const bgBien = bienCua(d.background);
      // Nền: biến (có thể có alpha — scrim), hoặc `transparent` ⇒ nằm trên nền mục. Nền CÓ ALPHA được đo trên ảnh TRẮNG (xấu nhất với chữ trắng) và ảnh ĐEN.
      const bgRgba = bgBien ? mau(bgBien, che) : null;
      const cacNen: [string, Rgba][] =
        bgRgba && bgRgba[3] < 1
          ? [
              [`${bgBien} (alpha ${bgRgba[3].toFixed(2)}) trên ảnh trắng`, tron(bgRgba, nenTrang)],
              [`${bgBien} (alpha ${bgRgba[3].toFixed(2)}) trên ảnh đen`, tron(bgRgba, nenDen)],
            ]
          : bgBien
            ? [[bgBien, mau(bgBien, che)]]
            : [["bề mặt trang", mau("--pub-surface", che)]];
      for (const [ten, nen] of cacNen) {
        const r = tySo(mau(chu!, che), nen);
        bang.push(`${che} | ${kieu}${tt || " (mặc định)"} | ${chu} trên ${ten} | ${r.toFixed(2)}:1`);
        expect(r, `${che} ${kieu}${tt}: ${chu} trên ${ten} = ${r.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  afterAll(() => {
    if (process.env.IN_BANG_TUONG_PHAN) console.log(["chế độ | trạng thái | chữ trên nền | tỉ lệ", ...bang].join("\n"));
  });

  it("[PUB3-TP-03] On photo mặc định TỰ mang lớp scrim token (không dựa vào gradient của trang, vốn giảm alpha theo vị trí): bỏ lớp đó thì chữ trắng trên ảnh trắng tụt dưới 4,5:1", () => {
    const d = khai(".page .pub3 .pub-nut--anh");
    expect(d.background).toBe("var(--pub-scrim)");
    for (const che of ["sang", "toi"] as const) {
      const khongNen = tySo(mau("--pub-on-footer", che), [255, 255, 255, 1]);
      expect(khongNen, `${che}: không scrim thì chỉ ${khongNen.toFixed(2)}:1`).toBeLessThan(4.5);
      const coNen = tySo(mau("--pub-on-footer", che), tron(mau("--pub-scrim", che), [255, 255, 255, 1]));
      expect(coNen).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("[PUB3-TP-04] gradient scrim của hero CHỈ làm nền đậm thêm (không có lớp sáng nào, không giảm độ đậm của nút): bảo đảm ở mọi vị trí = bảo đảm của chính nút ở 1440 / 820 / 390", () => {
    const hero = readFileSync(resolve(process.cwd(), "components/public/v3/sections/trang-chu/pub3-trang-chu.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const lop = [...hero.matchAll(/\.pub-hero-scrim(?:-trai)?\s*\{([^}]*)\}/g)].map((m) => m[1]!);
    expect(lop.length).toBe(2);
    for (const d of lop) expect(d).toMatch(/linear-gradient\([^)]*var\(--pub-scrim\),\s*transparent/);
    // nút On photo trong hero KHÔNG đặt opacity / nền sáng đè lên lớp scrim của chính nó
    expect(hero).not.toMatch(/\.pub-hero[^{]*\.pub-nut--anh[^{]*\{[^}]*(opacity|background)/);
  });

  it("[PUB3-TP-02] ĐỐI CHỨNG: đúng cặp lỗi cũ (trắng #fff trên #ffa24d Tối) bị bộ đo BẮT ≈ 1,99:1", () => {
    const r = tySo([255, 255, 255, 1], mau("--pub-cta-ink", "toi"));
    expect(r).toBeLessThan(2.1);
    expect(r).toBeGreaterThan(1.9);
  });
});
