import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { laAnhKhoCucBo, urlAnhCongKhai, urlAnhTuyetDoi } from "./url-anh";

const DONG = "NEWS_MEDIA_LOCAL";
let cu: Record<string, string | undefined>;
beforeEach(() => {
  cu = { [DONG]: process.env[DONG], NEWS_MEDIA_DIR: process.env.NEWS_MEDIA_DIR, MEDIA_PUBLIC_URL: process.env.MEDIA_PUBLIC_URL };
  delete process.env.MEDIA_PUBLIC_URL;
  process.env[DONG] = "true";
  process.env.NEWS_MEDIA_DIR = "/tmp/khong-dung";
});
afterEach(() => {
  for (const [k, v] of Object.entries(cu)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe("giải URL ảnh tin tức dùng chung (renderer, ảnh bìa, thẻ danh sách, OG/JSON-LD)", () => {
  it("media:<khoá> ⇒ đường route kho khi cờ BẬT; URL https giữ nguyên; rỗng ⇒ null", () => {
    expect(urlAnhCongKhai("media:news/ab/abc.webp")).toBe("/api/news-media/news/ab/abc.webp");
    expect(urlAnhCongKhai("https://cdn.satarobo.vn/a.png")).toBe("https://cdn.satarobo.vn/a.png");
    expect(urlAnhCongKhai(null)).toBeNull();
    expect(urlAnhCongKhai("")).toBeNull();
  });
  it("[CẤY-ĐỎ media: thô] cờ TẮT hoặc khoá hỏng ⇒ null — KHÔNG BAO GIỜ trả nguyên `media:`", () => {
    process.env[DONG] = "false";
    expect(urlAnhCongKhai("media:news/ab/abc.webp")).toBeNull();
    process.env[DONG] = "true";
    for (const k of ["media:../x", "media:/etc/passwd", "media:news//x", "media:"]) expect(urlAnhCongKhai(k), k).toBeNull();
    expect(urlAnhTuyetDoi("media:news/ab/abc.webp", "https://satarobo.vn")).toBe("https://satarobo.vn/api/news-media/news/ab/abc.webp");
    process.env[DONG] = "false";
    expect(urlAnhTuyetDoi("media:news/ab/abc.webp", "https://satarobo.vn")).toBeNull();
  });
  it("CDN riêng (MEDIA_PUBLIC_URL) ghi đè; mediaBaseUrl ghi đè (xem trước admin)", () => {
    process.env.MEDIA_PUBLIC_URL = "https://media.satarobo.vn/";
    expect(urlAnhCongKhai("media:news/ab/abc.webp")).toBe("https://media.satarobo.vn/news/ab/abc.webp");
    expect(urlAnhCongKhai("media:news/ab/abc.webp", "/api/admin/news/media")).toBe("/api/admin/news/media/news/ab/abc.webp");
    expect(urlAnhTuyetDoi("media:news/ab/abc.webp", "https://satarobo.vn")).toBe("https://media.satarobo.vn/news/ab/abc.webp");
  });
  it("laAnhKhoCucBo: chỉ đường route kho (công khai/admin) — ảnh này được hiển thị unoptimized", () => {
    expect(laAnhKhoCucBo("/api/news-media/news/ab/abc.webp")).toBe(true);
    expect(laAnhKhoCucBo("/api/admin/news/media/news/ab/abc.webp")).toBe(true);
    for (const x of ["https://cdn.satarobo.vn/a.png", "/uploads/a.png", "media:news/ab/abc.webp", null, undefined, ""]) expect(laAnhKhoCucBo(x), String(x)).toBe(false);
  });
});

describe("BẰNG CHỨNG cấu hình next/image — vì sao ảnh kho cục bộ phát unoptimized (kiểm toán L5 #1356 mục 4)", () => {
  const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8").split(String.fromCharCode(13, 10)).join(String.fromCharCode(10));
  it("Next đang dùng: minimumCacheTTL mặc định 14400 giây và biến thể tối ưu được giữ ≥ max(max-age nguồn, minimumCacheTTL)", () => {
    const opt = doc("node_modules/next/dist/server/image-optimizer.js");
    expect(opt).toMatch(/minimumCacheTTL\s*=\s*14400/);
    expect(opt).toMatch(/Math\.max\(revalidate,\s*this\.nextConfig\.images\.minimumCacheTTL\)/);
  });
  it("next.config.ts KHÔNG đặt minimumCacheTTL ⇒ mặc định 4 giờ áp dụng; nếu ai đặt lại (nhỏ hơn) thì xem lại quyết định unoptimized trong lib/media/url-anh.ts", () => {
    expect(doc("next.config.ts")).not.toMatch(/minimumCacheTTL\s*:/);
  });
  it("images.localPatterns (test, #9738d03a9) LOẠI `/api/**` ⇒ optimizer tự trả 400 cho `/_next/image?url=/api/news-media/…`; khối chặn ở proxy.ts (chan-optimizer.ts) còn lại là lớp thứ hai", () => {
    const cfg = doc("next.config.ts");
    const khoi = cfg.slice(cfg.indexOf("localPatterns:"), cfg.indexOf("remotePatterns:"));
    expect(khoi, "localPatterns phải có trước remotePatterns").toMatch(/localPatterns\s*:/);
    // Mọi mẫu pathname phải KHÔNG khớp đường kho ảnh tin tức (và route admin xem trước).
    const mau = [...khoi.matchAll(/pathname:\s*"([^"]+)"/g)].map((m) => m[1]);
    expect(mau.length).toBeGreaterThan(0);
    const lp = doc("node_modules/next/dist/shared/lib/match-local-pattern.js");
    expect(lp).toMatch(/hasLocalMatch/);
    // Ghim đúng hai mẫu đã đo: "/!(api)/**" (mọi thứ trừ /api) và "/*" (tệp gốc một cấp) — không mẫu nào chứa /api/news-media.
    expect(mau).toEqual(["/!(api)/**", "/*"]);
  });
  it("optimizer tải ảnh nội bộ bằng request GIẢ không cookie (headers: {}) ⇒ không bao giờ đọc được route admin riêng tư; chặn tiền tố admin chỉ là lớp thêm", () => {
    const opt = doc("node_modules/next/dist/server/image-optimizer.js");
    const i = opt.indexOf("async function fetchInternalImage");
    expect(i).toBeGreaterThan(0);
    expect(opt.slice(i, i + 2500)).toMatch(/headers:\s*\{\}/);
  });
  it("route kho trả Cache-Control tái xác thực (không cache dài, không SWR, không immutable)", () => {
    const pv = doc("lib/media/phuc-vu.ts");
    const dong = pv.split(String.fromCharCode(10)).find((l) => l.trimStart().startsWith("const cache ="))!;
    expect(dong).toContain("public, max-age=60, must-revalidate");
    expect(dong).not.toMatch(/stale-while-revalidate|immutable|max-age=\d{4,}/);
  });
});
