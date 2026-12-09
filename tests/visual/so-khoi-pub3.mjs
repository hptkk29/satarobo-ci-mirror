#!/usr/bin/env node
/* global document, localStorage */
// So pixel TỪNG KHỐI V3 của trang kiểm `/test-ui/pub3` với ảnh chuẩn xuất từ Figma (ADR-PS-02 §7.1). Chạy TAY khi nghiệm thu, không vào CI.
//
//   node tests/visual/so-khoi-pub3.mjs [--next http://localhost:3000] [--theme light|dark] [--chuan <thư-mục>] [--out <thư-mục>] [--threshold 0.5] [--bat-buoc-chuan]
//
// - Mỗi phần tử `[data-pub3-khoi]` được chụp riêng ở 1440 và 390 (mặc định chủ đề Sáng) → `<out>/<khối>-<rộng>.png`.
// - Ảnh chuẩn: `<chuan>/<khối>-<rộng>.png` (PNG xuất từ khung/thành phần Figma). Có ảnh chuẩn ⇒ so bằng pixelmatch (threshold 0.1), ghi `<khối>-<rộng>-diff.png`
//   và báo % lệch (phần cao/rộng thừa tính là lệch). Chưa có ảnh chuẩn ⇒ chỉ chụp, báo «CHƯA SO» (thêm `--bat-buoc-chuan` ⇒ coi là lỗi).
// - Luôn kiểm tràn ngang (`scrollWidth === clientWidth`) ở 1440, 820, 390 và 375 — không cần ảnh chuẩn.
// - ẢNH FIGMA VÀ PROPS MẪU KHÔNG COMMIT (luật 8 của bộ thiết kế: dữ liệu giả; `app/ tests/ public/` lên gương public). Mặc định `<out>` và `<chuan>` nằm trong
//   `tests/visual/out/` đã gitignore. Trang kiểm 404 ở production trừ khi chạy `next start` với PUB3_KIEM=1.
// Thoát 0 = đạt; 1 = lệch > ngưỡng hoặc tràn ngang hoặc không chụp được; 2 = dùng sai / thiếu thư viện; 3 = thiếu ảnh chuẩn khi `--bat-buoc-chuan`.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const opt = (n, d) => {
  const i = argv.indexOf(n);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d;
};

const NEXT = opt("--next", "http://localhost:3000").replace(/\/$/, "");
const THEME = opt("--theme", "light");
const OUT = path.resolve(opt("--out", path.join(HERE, "out", "pub3")));
const CHUAN = path.resolve(opt("--chuan", process.env.PUB3_ANH_FIGMA || path.join(HERE, "out", "pub3", "chuan")));
const THRESHOLD = Number(opt("--threshold", "0.5"));
const WIDTHS = [1440, 390];
const TRAN_NGANG = [1440, 820, 390, 375];
const HEIGHT = { 1440: 900, 820: 1180, 390: 844, 375: 812 };
const URL_TRANG = `${NEXT}/test-ui/pub3`;

let PNG, pixelmatch;
try {
  ({ PNG } = await import("pngjs"));
  pixelmatch = (await import("pixelmatch")).default;
} catch {
  console.error("Thiếu pixelmatch/pngjs (đã có trong devDependencies; chạy pnpm install).");
  process.exit(2);
}
if (!["light", "dark"].includes(THEME)) {
  console.error("--theme phải là light hoặc dark");
  process.exit(2);
}
fs.mkdirSync(OUT, { recursive: true });

const tenTep = (khoi) => khoi.replace(/[^a-z0-9.~-]+/gi, "_");

function init(cfg) {
  const seed = (s) => () => ((s = (s + 0x6d2b79f5) | 0), (s = Math.imul(s ^ (s >>> 15), s | 1)), (s ^= s + Math.imul(s ^ (s >>> 7), s | 61)), ((s ^ (s >>> 14)) >>> 0) / 4294967296);
  Math.random = seed(20261201);
  try {
    localStorage.setItem("sata-theme", cfg.theme);
  } catch {
    /* localStorage bị chặn */
  }
}
const HIDE_CSS = `nextjs-portal,[data-nextjs-toast],[data-nextjs-dialog-overlay],#__next-build-watcher{display:none!important}
*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}html{scroll-behavior:auto!important}`;

/** Đọc PNG; so với ảnh chuẩn; trả % lệch (phần thừa tính là lệch, chia diện tích khổ lớn). */
function so(chup, chuan, diffPath) {
  const a = PNG.sync.read(fs.readFileSync(chup));
  const b = PNG.sync.read(fs.readFileSync(chuan));
  const W = Math.max(a.width, b.width);
  const H = Math.max(a.height, b.height);
  const dem = (img) => {
    const o = new PNG({ width: W, height: H });
    o.data.fill(255);
    PNG.bitblt(img, o, 0, 0, img.width, img.height, 0, 0);
    return o;
  };
  const A = dem(a);
  const B = dem(b);
  const diff = new PNG({ width: W, height: H });
  const lech = pixelmatch(A.data, B.data, diff.data, W, H, { threshold: 0.1 });
  fs.writeFileSync(diffPath, PNG.sync.write(diff));
  // phần thừa do hai ảnh khác kích thước: pixelmatch đã tính (nền trắng khác ảnh) — thêm phần diện tích không phủ được
  const thua = W * H - Math.min(a.width, b.width) * Math.min(a.height, b.height);
  return { phanTram: (lech / (W * H)) * 100, thua: thua > 0 ? (thua / (W * H)) * 100 : 0, a: [a.width, a.height], b: [b.width, b.height] };
}

const browser = await chromium.launch();
let hong = 0;
let thieuChuan = 0;
const dong = [];
try {
  for (const w of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT[w] }, deviceScaleFactor: 1, colorScheme: THEME, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", reducedMotion: "reduce" });
    try {
      await ctx.addInitScript(init, { theme: THEME });
      const page = await ctx.newPage();
      const resp = await page.goto(URL_TRANG, { waitUntil: "load", timeout: 90000 });
      if (!resp || resp.status() !== 200) {
        console.error(`KHÔNG MỞ ĐƯỢC ${URL_TRANG}: HTTP ${resp ? resp.status() : "?"} (production cần PUB3_KIEM=1)`);
        hong++;
        continue;
      }
      await page.addStyleTag({ content: HIDE_CSS });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const khoi = await page.$$eval("[data-pub3-khoi]", (els) => els.map((e) => e.getAttribute("data-pub3-khoi")));
      if (khoi.length === 0) {
        console.error("Không thấy phần tử [data-pub3-khoi] nào trên trang kiểm.");
        hong++;
        continue;
      }
      const daThay = new Map();
      for (const k of khoi) {
        // cùng một khối xuất hiện nhiều lần trên trang kiểm: lần thứ n đặt tên `<khối>~n`
        const lan = daThay.get(k) ?? 0;
        daThay.set(k, lan + 1);
        const el = page.locator(`[data-pub3-khoi="${k}"]`).nth(lan);
        const ten = lan === 0 ? k : `${k}~${lan + 1}`;
        const chup = path.join(OUT, `${tenTep(ten)}-${w}.png`);
        await el.screenshot({ path: chup, animations: "disabled" });
        const chuan = path.join(CHUAN, `${tenTep(ten)}-${w}.png`);
        if (!fs.existsSync(chuan)) {
          thieuChuan++;
          dong.push(`${ten}\t${w}\tCHƯA SO (thiếu ảnh chuẩn ${path.relative(process.cwd(), chuan)})`);
          continue;
        }
        const r = so(chup, chuan, path.join(OUT, `${tenTep(ten)}-${w}-diff.png`));
        const loi = r.phanTram > THRESHOLD;
        if (loi) hong++;
        dong.push(`${ten}\t${w}\t${r.phanTram.toFixed(3)}%${loi ? "  ✗ > " + THRESHOLD + "%" : "  ✓"}\tchụp ${r.a.join("×")} · chuẩn ${r.b.join("×")}`);
      }
    } finally {
      await ctx.close();
    }
  }
  // tràn ngang ở bốn khổ
  for (const w of TRAN_NGANG) {
    const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT[w] }, deviceScaleFactor: 1, colorScheme: THEME, reducedMotion: "reduce" });
    try {
      await ctx.addInitScript(init, { theme: THEME });
      const page = await ctx.newPage();
      const resp = await page.goto(URL_TRANG, { waitUntil: "load", timeout: 90000 });
      if (!resp || resp.status() !== 200) {
        hong++;
        dong.push(`tràn ngang\t${w}\tKHÔNG MỞ ĐƯỢC (HTTP ${resp ? resp.status() : "?"})`);
        continue;
      }
      await page.evaluate(() => document.fonts.ready);
      const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      const ok = sw === cw;
      if (!ok) hong++;
      dong.push(`tràn ngang\t${w}\t${ok ? "✓" : "✗"} scrollWidth ${sw} / clientWidth ${cw}`);
    } finally {
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
console.log(["khối\trộng\tkết quả", ...dong].join("\n"));
console.log(`\nngưỡng ${THRESHOLD}% · chủ đề ${THEME} · ảnh ghi ở ${path.relative(process.cwd(), OUT)} (gitignore) · thiếu ảnh chuẩn: ${thieuChuan} · lỗi: ${hong}`);
if (hong > 0) process.exit(1);
if (thieuChuan > 0 && flag("--bat-buoc-chuan")) process.exit(3);
process.exit(0);
