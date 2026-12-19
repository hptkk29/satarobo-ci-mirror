// PS-v3 — ảnh TÁCH NỀN (robot/kit/linh vật) hiện đủ hình, không cắt tràn khung / phóng lớn (Owner 04/12/2026: «ảnh robot bị crop quá sát, phóng lớn hoặc thiếu độ nét»).
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { PubAnhGhiDeProvider } from "@/components/public/pub-design/pub-anh-ghi-de";
import { KICH_THUOC_ANH } from "@/components/public/pub-design/pub-anh-kich-thuoc";
import { ANH_KHOA_HOC } from "@/components/public/khoa-hoc/anh-khoa-hoc";
import { ANH_TACH_NEN } from "@/lib/pub-anh/tach-nen";

const doc = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
const ROBOT = "0f72f010d69f5bd7650a9e5a4f2a072a"; // Storm 489×900, nền trong suốt (hero Sata7, thẻ khoá)
const ANH_CHUP = "817119f3691f9cd172643974d8b5d84c"; // ảnh chụp ngày hội 1400×703 (không tách nền)

function cssV3(): { tep: string; noi: string }[] {
  const ra: { tep: string; noi: string }[] = [];
  const di = (d: string) => {
    for (const e of readdirSync(resolve(process.cwd(), d), { withFileTypes: true })) {
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) di(p);
      else if (e.name.endsWith(".css")) ra.push({ tep: p, noi: doc(p) });
    }
  };
  di("components/public/v3");
  return ra;
}

describe("[PUB3-TN-01] danh sách ảnh tách nền", () => {
  it("[PUB3-TN-01a] mọi mã là ảnh có thật của giao diện public, định dạng có kênh alpha (PNG/WebP)", () => {
    expect(ANH_TACH_NEN.size).toBeGreaterThan(40);
    for (const id of ANH_TACH_NEN) {
      const k = KICH_THUOC_ANH[id];
      const a = ANH_KHOA_HOC[id];
      expect(k || a, id).toBeTruthy();
      expect(["png", "webp"], id).toContain(k ? k[2] : a!.ext);
    }
  });
  it("[PUB3-TN-01b] ảnh chụp (JPG, ảnh người/lớp học) KHÔNG nằm trong danh sách", () => {
    expect(ANH_TACH_NEN.has(ANH_CHUP)).toBe(false);
    for (const [id, k] of Object.entries(KICH_THUOC_ANH)) if (k[2] === "jpg") expect(ANH_TACH_NEN.has(id), id).toBe(false);
  });
});

describe("[PUB3-TN-02] <PubAnh> gắn data-tach-nen", () => {
  it("[PUB3-TN-02a] ảnh tách nền ⇒ có; ảnh chụp ⇒ không", () => {
    expect(renderToStaticMarkup(<PubAnh id={ROBOT} alt="" sizes="100vw" />)).toContain('data-tach-nen=""');
    expect(renderToStaticMarkup(<PubAnh id={ANH_CHUP} alt="" sizes="100vw" />)).not.toContain("data-tach-nen");
  });
  it("[PUB3-TN-02b] admin đã thay ảnh ⇒ VẪN gắn (ảnh thay mang tỉ lệ ảnh gốc 489×900, không phải tỉ lệ khung — cover sẽ cắt lại)", () => {
    const html = renderToStaticMarkup(
      <PubAnhGhiDeProvider ghiDe={{ [ROBOT]: { url: "https://cdn.satarobo.vn/uploads/images/a.webp", w: 489, h: 900 } }}>
        <PubAnh id={ROBOT} alt="" sizes="100vw" />
      </PubAnhGhiDeProvider>,
    );
    expect(html).toContain("cdn.satarobo.vn");
    expect(html).toContain('data-tach-nen=""');
  });
});

describe("[PUB3-TN-03] mọi khung ảnh cover của V3 có luật contain cho ảnh tách nền", () => {
  it("[PUB3-TN-03a] với MỖI bộ chọn `img…{… object-fit: cover}` (trừ logo) có đúng bộ chọn đó + [data-tach-nen] → contain", () => {
    const ds = cssV3();
    const tatCa = ds.map((d) => d.noi).join("\n");
    const thieu: string[] = [];
    for (const { noi } of ds) {
      for (const m of noi.matchAll(/([^{}\n]+)\{[^}]*object-fit:\s*cover[^}]*\}/g)) {
        for (const bo of m[1]!.split(",").map((x) => x.trim()).filter(Boolean)) {
          if (!/\bimg\b/.test(bo) || bo.includes("[data-tach-nen]")) continue;
          if (!tatCa.includes(`${bo}[data-tach-nen]`)) thieu.push(bo);
        }
      }
    }
    expect(thieu).toEqual([]);
    expect(doc("components/public/v3/ui/pub3-ui.css")).toMatch(/\[data-tach-nen\] \{ object-fit: contain;/);
  });
  it("[PUB3-TN-04a] hero trang khoá: ảnh tách nền đứng nửa phải, đủ hình, không phủ lớp tối; ≤1023 thành khối dưới chữ", () => {
    const s = doc("components/public/v3/sections/khoa-hoc/pub3-khoa-hoc.css");
    expect(s).toContain(".page .pub3 .pub-kh-hero-anh img.pub-kh-hero-img[data-tach-nen] { object-fit: contain;");
    expect(s).toMatch(/\.pub-kh-hero:has\(img\.pub-kh-hero-img\[data-tach-nen\]\) \.pub-kh-hero-phu \{ display: none; \}/);
    expect(s).toMatch(/@media \(max-width: 1023\.98px\) \{\n {2}\.page \.pub3 \.pub-kh-hero:has\(img\.pub-kh-hero-img\[data-tach-nen\]\) \{ flex-direction: column;/);
    // token khoảng cách dùng trong luật mới phải tồn tại (đã gặp: --pub-space-10 không có ⇒ inset hỏng, ảnh biến mất)
    const token = doc("app/(public)/pub-design/pub3-token.css");
    for (const t of s.match(/var\(--pub-space-\d+\)/g) ?? []) expect(token, t).toContain(`${t.slice(4, -1)}:`);
  });
});
