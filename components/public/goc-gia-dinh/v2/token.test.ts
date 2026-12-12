/** [GGD2-TK-*] Token dùng chung của Góc gia đình V2: đủ hai chủ đề, không rò ra ngoài khối `.ggd2`, phông không đi vào khung toàn site. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
const CSS = doc("app/(public)/pub-design/ggd2-token.css").replace(/\/\*[\s\S]*?\*\//g, "");

/** Thân của khối luật có ĐÚNG bộ chọn `chon`. */
const khoi = (chon: string) => {
  const dau = `\n${chon}{`;
  const i = `\n${CSS}`.indexOf(dau);
  expect(i, chon).toBeGreaterThan(-1);
  const s = `\n${CSS}`.slice(i + dau.length);
  return s.slice(0, s.indexOf("}"));
};
const bien = (than: string) => new Map([...than.matchAll(/(--g2-[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));

describe("[GGD2-TK] token Sáng + Tối", () => {
  const sang = bien(khoi(".page .ggd2"));
  const toi = bien(khoi(".page.theme-dark .ggd2"));
  const laMau = (v: string) => v.startsWith("#");
  const KHONG_DOI = ["--g2-khan-cap", "--g2-on-khan-cap"];

  it("[GGD2-TK-01] mọi biến MÀU của bản Sáng đều có giá trị bản Tối (trừ cặp cố ý không đổi), và Tối không khai thừa", () => {
    const mauSang = [...sang].filter(([k, v]) => laMau(v) && !KHONG_DOI.includes(k)).map(([k]) => k);
    expect(mauSang).toHaveLength(35);
    expect([...toi.keys()].sort()).toEqual(mauSang.sort());
  });

  it("[GGD2-TK-02] vài giá trị khớp Variables của Figma ở cả hai chế độ", () => {
    expect([sang.get("--g2-action"), toi.get("--g2-action")]).toEqual(["#4e237d", "#d6b0f5"]);
    expect([sang.get("--g2-cta"), toi.get("--g2-cta")]).toEqual(["#f97316", "#fe8f2d"]);
    expect([sang.get("--g2-ink"), toi.get("--g2-ink")]).toEqual(["#1f1530", "#ffffff"]);
  });

  it("[GGD2-TK-03] mọi bộ chọn nằm trong `.page .ggd2` ⇒ trang không gắn lớp (cờ V2 tắt) không đổi gì", () => {
    const chon = [...CSS.replace(/@media[^{]*\{/g, "").matchAll(/([^{}]+)\{/g)].flatMap((m) => tach(m[1]!));
    expect(chon.length).toBeGreaterThan(60);
    expect(chon.filter((s) => !/^\.page(\.theme-dark)? \.ggd2(?![\w-])/.test(s))).toEqual([]);
  });

  it("[GGD2-TK-04] không đặt lại biến trần của chung.css", () => {
    expect(CSS).not.toMatch(/[{;]\s*--(line|muted|text|bg|panel|acc|field)\s*:/);
  });

  it.each(["components/public/pub-fonts.ts", "components/public/pub-root.tsx", "components/public/header.tsx", "components/public/floating-cta.tsx", "app/(public)/layout.tsx"])(
    "[GGD2-TK-05] %s không nạp phông / token V2",
    (p) => {
      expect(doc(p)).not.toMatch(/goc-gia-dinh\/v2\/phong|ggd2-token|Barlow_Condensed|LOP_GGD2/);
    },
  );

  it("[GGD2-TK-06] hai phông V2 không preload (trang cờ tắt không tải thêm gì)", () => {
    expect(doc("components/public/goc-gia-dinh/v2/phong.ts").match(/^\s*preload: false,$/gm)).toHaveLength(2);
  });
});

/** Tách danh sách bộ chọn theo dấu phẩy NGOÀI ngoặc. */
function tach(s: string): string[] {
  const ra: string[] = [];
  let sau = 0;
  let buf = "";
  for (const c of s) {
    if (c === "(" || c === "[") sau += 1;
    if (c === ")" || c === "]") sau -= 1;
    if (c === "," && sau === 0) {
      ra.push(buf.trim());
      buf = "";
    } else buf += c;
  }
  ra.push(buf.trim());
  return ra.filter(Boolean);
}
