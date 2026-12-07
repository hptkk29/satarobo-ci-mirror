/* global setTimeout, fetch, AbortSignal */
// Chụp SEO của site đang chạy (PS-v3 N-5b) để so TRƯỚC/SAU trên CÙNG môi trường — xem README.md; vang-v2.json chỉ là tham chiếu, không phải chuẩn tuyệt đối. CHỈ GET/HEAD, tuần tự, không theo redirect.
// Dùng:  node tests/seo-vang/chup.mjs <vang-v2.json> <ra.json> [base=http://localhost:3000] [--gap=ms] [--chiu-5xx]
// Danh sách route lấy từ khoá `routes` của tệp vàng (cùng tập ⇒ so được). Mặc định DỪNG khi gặp 5xx/429 (không dồn tải); `--chiu-5xx` ghi nhận mã 5xx và đi tiếp
// (dùng cho bản chạy local không DB: cả hai lượt TẮT/BẬT cùng 500 vẫn so được). KHÔNG dùng với máy TEST/PROD.
import { readFileSync, writeFileSync } from "node:fs";

const [VANG, OUT, ...rest] = process.argv.slice(2);
const pos = rest.filter((a) => !a.startsWith("--"));
const opt = (n) => rest.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const BASE = pos[0] || "http://localhost:3000";
const GAP = Number(opt("gap") ?? 700);
const CHIU_5XX = rest.includes("--chiu-5xx");
if (!VANG || !OUT) throw new Error("Dùng: chup.mjs <vang-v2.json> <ra.json> [base] [--gap=ms] [--chiu-5xx]");
const vang = JSON.parse(readFileSync(VANG, "utf8")).golden;
const UA = "psv3-seo-vang/1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let nReq = 0;

async function req(path, method = "GET") {
  await sleep(GAP);
  nReq++;
  const r = await fetch(BASE + path, { method, redirect: "manual", headers: { "user-agent": UA }, signal: AbortSignal.timeout(60000) });
  if ((r.status >= 500 || r.status === 429) && !CHIU_5XX) {
    console.error(`DỪNG: ${method} ${path} -> ${r.status}`);
    process.exit(2);
  }
  const body = method === "GET" ? await r.text() : "";
  return { status: r.status, location: r.headers.get("location"), type: (r.headers.get("content-type") || "").split(";")[0], body };
}
const dec = (s) => (s == null ? null : s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"));
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map((m) => [m[1].toLowerCase(), dec(m[2])]));
function parse(html) {
  const ld = [];
  for (const m of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (o) => {
        if (Array.isArray(o)) o.forEach(walk);
        else if (o) {
          if (o["@graph"]) walk(o["@graph"]);
          if (o["@type"]) ld.push([].concat(o["@type"]).join("+"));
        }
      };
      walk(JSON.parse(m[1]));
    } catch {
      ld.push("PARSE_ERROR");
    }
  }
  const dom = html.replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<style\b[\s\S]*?<\/style>/gi, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<svg\b[\s\S]*?<\/svg>/gi, "");
  const metas = [...dom.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0]));
  const links = [...dom.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0]));
  const all = (list, f, v) => list.filter(f).map(v);
  const one = (a) => (a.length === 0 ? null : a.length === 1 ? a[0] : a);
  const titles = [...dom.matchAll(/<title>([\s\S]*?)<\/title>/gi)].map((m) => dec(m[1]));
  return {
    title: one(titles),
    description: one(all(metas, (a) => a.name === "description", (a) => a.content)),
    canonical: one(all(links, (a) => a.rel === "canonical", (a) => a.href)),
    robotsMeta: one(all(metas, (a) => a.name === "robots", (a) => a.content)),
    googlebotMeta: one(all(metas, (a) => a.name === "googlebot", (a) => a.content)),
    ogUrl: one(all(metas, (a) => a.property === "og:url", (a) => a.content)),
    jsonLdTypes: ld.sort(),
    h1Count: (dom.match(/<h1[\s>]/gi) || []).length,
  };
}

const sm = await req("/sitemap.xml");
const locs = [...sm.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => dec(m[1].trim()));
const rb = await req("/robots.txt");
const routes = {};
for (const p of Object.keys(vang.routes)) {
  const r = await req(p);
  const rec = { status: r.status };
  if (r.location) rec.location = r.location.replace(BASE, "");
  if (r.type === "text/html" && !(r.status >= 300 && r.status < 400)) Object.assign(rec, parse(r.body));
  routes[p] = rec;
  console.log(r.status, p);
}
const redirects = {};
for (const p of Object.keys(vang.legacySlugRedirectsMeasured)) {
  const g = await req(p);
  const h = await req(p, "HEAD");
  redirects[p] = { get: g.status, head: h.status, location: (g.location || "").replace(BASE, "") || null };
}
const sorted = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
writeFileSync(
  OUT,
  JSON.stringify(
    {
      ghiChu: `Chụp bởi tests/seo-vang/chup.mjs, ${nReq} request.`,
      golden: {
        sitemap: { status: sm.status, contentType: sm.type, count: locs.length, urls: [...locs].sort() },
        robotsTxt: { status: rb.status, body: rb.body.replace(/\r\n/g, "\n") },
        routes: sorted(routes),
        routesFoundByLink: [],
        legacySlugRedirectsMeasured: redirects,
      },
    },
    null,
    2,
  ) + "\n",
);
console.log("xong", nReq, "request");
