// PS-v3 N-5b — robots.txt: hai nhánh theo VERCEL_ENV (production / còn lại), khớp thân robots của tệp vàng V2, không phụ thuộc cờ V3.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "./robots";

afterEach(() => vi.unstubAllEnvs());

const VANG = (JSON.parse(readFileSync(resolve(process.cwd(), "tests/seo-vang/vang-v2.json"), "utf8")) as { golden: { robotsTxt: { body: string } } }).golden.robotsTxt.body;

describe("[PUB3-RB-01] nhánh KHÔNG phải production (TEST, preview, dev): chặn toàn bộ", () => {
  it.each([undefined, "", "preview", "development", "Production", "production "])("[PUB3-RB-01a] VERCEL_ENV=%j ⇒ Disallow: / và KHÔNG khai sitemap", (v) => {
    if (v === undefined) vi.stubEnv("VERCEL_ENV", undefined as unknown as string);
    else vi.stubEnv("VERCEL_ENV", v);
    const r = robots();
    expect(r.rules).toEqual({ userAgent: "*", disallow: "/" });
    expect(r.sitemap).toBeUndefined();
  });

  it("[PUB3-RB-01b] khớp thân robots.txt của tệp vàng V2 (biến thể non-production: `User-Agent: *` + `Disallow: /`)", () => {
    vi.stubEnv("VERCEL_ENV", "");
    const r = robots();
    const quy = r.rules as { userAgent: string; disallow: string };
    expect(`User-Agent: ${quy.userAgent}\nDisallow: ${quy.disallow}\n\n`).toBe(VANG);
  });
});

describe("[PUB3-RB-02] nhánh production: cho phép, chặn đúng đường nhạy cảm, khai sitemap", () => {
  it("[PUB3-RB-02a] VERCEL_ENV=production ⇒ allow / + 5 đường chặn + sitemap https://satarobo.vn/sitemap.xml", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const r = robots();
    expect(r.rules).toEqual([{ userAgent: "*", allow: "/", disallow: ["/admin/", "/api/", "/login", "/api/admin/", "/thong-tin-hoa-don/", "/disc/xem"] }]);
    expect(r.sitemap).toBe("https://satarobo.vn/sitemap.xml");
  });

  it("[PUB3-RB-02b] hai nhánh KHÁC nhau (đối chứng: nhánh production không rơi về chặn toàn bộ)", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const prod = JSON.stringify(robots());
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(JSON.stringify(robots())).not.toBe(prod);
  });
});

describe("[PUB3-RB-03] cờ V3 không đổi robots", () => {
  it.each(["production", ""])("[PUB3-RB-03a] VERCEL_ENV=%j: PUBLIC_V3_ROUTES=* + PUBLIC_V3_KHUNG=true ⇒ y hệt cờ TẮT", (env) => {
    vi.stubEnv("VERCEL_ENV", env);
    vi.stubEnv("PUBLIC_V3_ROUTES", "");
    vi.stubEnv("PUBLIC_V3_KHUNG", "");
    const tat = JSON.stringify(robots());
    vi.stubEnv("PUBLIC_V3_ROUTES", "*");
    vi.stubEnv("PUBLIC_V3_KHUNG", "true");
    expect(JSON.stringify(robots())).toBe(tat);
  });

  it("[PUB3-RB-03b] robots.ts không đọc cờ V3", () => {
    expect(readFileSync(resolve(process.cwd(), "app/robots.ts"), "utf8")).not.toMatch(/PUBLIC_V3_|danhSachRouteV3|isPublicV3KhungEnabled|daChuyenV3/);
  });
});
