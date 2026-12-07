// @vitest-environment node
/**
 * [GGD-IN-PHU-*] QA W2-19 (30/11/2026): in không kèm «đồ hoạ nền» (mặc định của hộp thoại in) thì Chromium TÔ TRẮNG mọi hộp có khai nền.
 * Lớp trang trí `.card:hover::after` của `public/pub/fx.js` nằm trên chữ ⇒ bấm «Tải bản PDF» trong thẻ là ra giấy trắng.
 * Lưới này đọc CSS của fx.js: lớp phủ nào có nền mà không được tắt khi in ⇒ đỏ.
 * Đo HÀNH VI (trình duyệt thật, bấm nút, giữ con trỏ, xuất PDF, đo mực): `node scripts/goc-gia-dinh/do-in-so.mjs` (chạy tay, cần máy chủ).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const FX = readFileSync(resolve(process.cwd(), "public/pub/fx.js"), "utf8").replace(/\r\n/g, "\n");
const dau = FX.indexOf("var css = `");
const CSS = FX.slice(dau + 11, FX.indexOf("`;", dau + 11)).replace(/\/\*[\s\S]*?\*\//g, "");

/** Cắt khối `@media print{…}` (cân ngoặc) ra khỏi phần còn lại. */
function tachKhoiIn(css: string): { in_: string; conLai: string } {
  const i = css.indexOf("@media print{");
  if (i < 0) return { in_: "", conLai: css };
  let j = css.indexOf("{", i) + 1;
  for (let sau = 1; j < css.length && sau > 0; j += 1) sau += css[j] === "{" ? 1 : css[j] === "}" ? -1 : 0;
  return { in_: css.slice(css.indexOf("{", i) + 1, j - 1), conLai: css.slice(0, i) + css.slice(j) };
}
const { in_: KHOI_IN, conLai: CON_LAI } = tachKhoiIn(CSS);

const luat = (css: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ chon: m[1]!.trim().split(",").map((s) => s.trim()), than: m[2]! }));
/** Bỏ trạng thái / tiền tố chế độ: cùng một lớp phủ. */
const goc = (s: string) => s.replace(/:hover|:focus-visible|\[data-fx-in\]|\[data-fx-off\]/g, "").replace(/^(html:not\(\.fx-lite\)|\.fx-lite|\.fx-on)\s+/, "").trim();
const tatKhiIn = (khai: RegExp) => new Set(luat(KHOI_IN).filter((r) => khai.test(r.than)).flatMap((r) => r.chon.map(goc)));

describe("[GGD-IN-PHU] trên giấy không còn lớp trang trí nào phủ chữ", () => {
  it("đọc đúng CSS (đối chứng dương) và khối in tồn tại", () => {
    expect(CSS).toContain(".card::after");
    expect(KHOI_IN.length).toBeGreaterThan(100);
  });

  it("mọi lớp giả position:absolute CÓ NỀN đều bị bỏ khi in (content:none !important)", () => {
    const phu = new Set(
      luat(CON_LAI)
        .filter((r) => /position:\s*absolute/.test(r.than) && /background/.test(r.than))
        .flatMap((r) => r.chon.filter((s) => /::(before|after)/.test(s)).map(goc)),
    );
    expect(phu.size).toBeGreaterThanOrEqual(8);
    expect(phu).toContain(".card::after");
    expect(phu).toContain(".card::before");
    const daTat = tatKhiIn(/content:\s*none\s*!important/);
    expect([...phu].filter((s) => !daTat.has(s))).toEqual([]);
  });

  it("mọi lớp phủ position:fixed CÓ NỀN của hiệu ứng đều bị giấu khi in", () => {
    const co = new Set(
      luat(CON_LAI)
        .filter((r) => /position:\s*fixed/.test(r.than) && /background/.test(r.than))
        .flatMap((r) => r.chon.map(goc))
        .filter((s) => /^\.fx-[a-z-]+$/.test(s)),
    );
    expect(co).toContain(".fx-wipe");
    const daGiau = tatKhiIn(/display:\s*none\s*!important/);
    expect([...co].filter((s) => !daGiau.has(s))).toEqual([]);
  });

  it("khối in chỉ gỡ trang trí: không giấu thẻ, chữ hay khối nội dung nào", () => {
    for (const r of luat(KHOI_IN)) {
      const giaLop = r.chon.every((s) => /::(before|after)$/.test(s));
      const hieuUng = r.chon.every((s) => /^\.fx-(wipe|scanbar|prog|cur|dot|rip)$/.test(s));
      expect(giaLop || hieuUng, r.chon.join(",")).toBe(true);
    }
  });
});
