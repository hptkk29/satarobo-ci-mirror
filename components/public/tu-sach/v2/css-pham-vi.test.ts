/**
 * [GGD-TS-CSS] `tu-sach-v2.css` được nạp CẢ KHI cờ V2 tắt (nằm cạnh trang cũ ở `app/(public)/tu-sach/page.tsx`) ⇒ mọi bộ chọn phải gắn với
 * lớp / id chỉ bản V2 dựng ra (`tsv…`), nếu không trang đang chạy đổi dáng.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
const CSS_GOC = doc("app/(public)/pub-design/tu-sach-v2.css").replace(/\/\*[\s\S]*?\*\//g, "");
/** `@keyframes` không chọn phần tử nào (bên trong là `from`/`to`/`%`) ⇒ tách riêng; tên phải mang tiền tố `tsv-` (kiểm bên dưới). */
const KEYFRAMES = [...CSS_GOC.matchAll(/@keyframes\s+([\w-]+)\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g)];
const CSS = KEYFRAMES.reduce((s, m) => s.replace(m[0], ""), CSS_GOC).replace(/@media[^{]*\{/g, "");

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

describe("[GGD-TS-CSS] cờ tắt: CSS V2 không chạm trang đang chạy", () => {
  it("mọi bộ chọn gắn lớp/id `tsv…`", () => {
    const chon = [...CSS.matchAll(/([^{}]+)\{/g)].flatMap((m) => tach(m[1]!));
    expect(chon.length).toBeGreaterThan(200);
    expect(chon.filter((s) => !/[.#]tsv/.test(s))).toEqual([]);
  });
  it("tên `@keyframes` mang tiền tố `tsv-` (không đè hiệu ứng của trang đang chạy)", () => {
    expect(KEYFRAMES.length).toBeGreaterThan(0);
    expect(KEYFRAMES.map((m) => m[1]).filter((ten) => !ten!.startsWith("tsv-"))).toEqual([]);
  });
  it("trang đang chạy không dựng lớp `tsv…` nào", () => {
    for (const p of ["components/public/tu-sach/tu-sach-trang.tsx", "components/public/tu-sach/tu-sach-view.tsx"]) expect(doc(p), p).not.toMatch(/\btsv/);
  });
});

/** Lấy thân của khối `@media (max-width:600px){…}` (ghép ngoặc), bỏ chú thích. */
function khoiToi600(): string {
  const nguon = doc("app/(public)/pub-design/tu-sach-v2.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const dau = nguon.indexOf("@media (max-width:600px){");
  expect(dau, "phải có khối @media (max-width:600px)").toBeGreaterThanOrEqual(0);
  let sau = 0;
  for (let i = nguon.indexOf("{", dau); i < nguon.length; i += 1) {
    if (nguon[i] === "{") sau += 1;
    if (nguon[i] === "}" && --sau === 0) return nguon.slice(nguon.indexOf("{", dau) + 1, i);
  }
  throw new Error("khối @media (max-width:600px) không đóng");
}

describe("[HF5-TS-FORM] chi tiết sách ở ≤600px: phiếu nhận nằm trong màn hình đầu", () => {
  const khoi = khoiToi600();
  it("phiếu đứng TRƯỚC ghi chú «Số điện thoại chỉ dùng…» (ghi chú không đẩy ô SĐT xuống); CTA vẫn đứng trước phiếu", () => {
    const thuTu = (re: RegExp) => Number(re.exec(khoi)?.[1] ?? NaN);
    expect(thuTu(/\.tsv-ct-dau>\.tsv-ct-form\{order:(\d+)\}/)).toBe(4);
    expect(thuTu(/\.tsv-ct-chu>\.tsv-ct-ghi\{order:(\d+)\}/)).toBe(5);
    // CTA (order 3) ở khối ≤899px; khối ≤600px không được đẩy nó ra sau phiếu.
    expect(khoi).not.toMatch(/\.tsv-ct-nut\{order:/);
    const hep = doc("app/(public)/pub-design/tu-sach-v2.css").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(hep).toMatch(/\.tsv-ct-chu>\.tsv-ct-nut\{order:3\}/);
  });
  it("chỉ GỌN khoảng cách/cỡ: không ẩn nội dung nào, không bỏ bìa", () => {
    expect(khoi).not.toMatch(/display:\s*none|visibility:\s*hidden|font-size:\s*0\b/);
    expect(khoi).toContain(".tsv-ct-dau>.tsv-ct-bia>.tsv-bc{width:76px;height:104px}");
  });
  it("thu gọn phần đầu phiếu của W4 (thẻ quyền lợi, khoảng cách giữa các ô), gắn theo `.tsv-ct-form`", () => {
    expect(khoi).toMatch(/\.tsv-ct-form \.ggd-qlc\{padding:12px 14px;gap:10px\}/);
    expect(khoi).toMatch(/\.tsv-ct-form \.g2-pn\{gap:10px\}/);
    expect(khoi).toMatch(/\.tsv-ct-form \.g2-pn-khoi\{gap:10px\}/);
  });
});
