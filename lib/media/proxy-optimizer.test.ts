// @vitest-environment node
// Test ĐƯỜNG THẬT: matcher của proxy.ts có CHẠM `/_next/image` không (nếu không, khối chặn là mã chết) + proxy() trả 400 / cho qua đúng.
import { createRequire } from "node:module";
import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authInner = vi.fn(async (_req: unknown) => NextResponse.json({ via: "auth" }));
vi.mock("@/lib/auth", () => ({ auth: () => (req: unknown) => authInner(req) }));

import proxy, { config } from "../../proxy";

const require = createRequire(import.meta.url);
const KHOA = "news/ab/" + "c".repeat(32) + ".webp";
// proxy() nhận (req, event) như middleware của Next — khối chặn /_next/image không dùng event.
const goi = (pathAndQuery: string) => proxy(new NextRequest(`http://localhost${pathAndQuery}`) as never, {} as never);

describe("matcher của proxy.ts — dùng đúng bộ so khớp middleware của Next (không tự dựng regex)", () => {
  const { getMiddlewareMatchers } = require("next/dist/build/analysis/get-page-static-info") as {
    getMiddlewareMatchers: (m: unknown, c: unknown) => unknown[];
  };
  const { getMiddlewareRouteMatcher } = require("next/dist/shared/lib/router/utils/middleware-route-matcher") as {
    getMiddlewareRouteMatcher: (m: unknown[]) => (pathname: string, req: unknown, query: unknown) => boolean;
  };
  const khop = (p: string) => getMiddlewareRouteMatcher(getMiddlewareMatchers(config.matcher, {}))(p, { headers: {}, cookies: {} }, {});

  it("[CẤY-ĐỎ matcher] /_next/image ĐƯỢC khớp (nếu ai bỏ mục matcher riêng thì khối chặn không bao giờ chạy)", () => {
    expect(khop("/_next/image")).toBe(true);
  });
  it("hành vi cũ giữ nguyên: tài nguyên tĩnh vẫn loại; trang/API vẫn khớp", () => {
    expect(khop("/_next/static/chunks/a.js")).toBe(false);
    expect(khop("/logo.png")).toBe(false);
    expect(khop("/tin-tuc/bai-1")).toBe(true);
    expect(khop("/api/news-media/x")).toBe(true);
  });
});

describe("proxy() với /_next/image", () => {
  beforeEach(() => authInner.mockClear());

  it("[CẤY-ĐỎ] url → route kho ảnh tin tức (mọi cách viết) ⇒ 400, no-store, KHÔNG gọi auth()", async () => {
    for (const u of [
      `/api/news-media/${KHOA}`,
      encodeURIComponent(`/api/news-media/${KHOA}`),
      `/api/admin/news/media/${KHOA}`,
      `/x/../api/news-media/${KHOA}`,
      `https://satarobo.vn/api/news-media/${KHOA}`,
    ]) {
      const r = (await goi(`/_next/image?url=${u.startsWith("/") || u.startsWith("http") ? encodeURIComponent(u) : u}&w=640&q=75`)) as Response;
      expect([r.status, r.headers.get("cache-control")], u).toEqual([400, "no-store"]);
    }
    expect(authInner).not.toHaveBeenCalled();
  });

  it("ảnh dùng chung (V2, CDN) ⇒ đi thẳng (next), KHÔNG chạm auth()/cookie; cấu hình images không đổi", async () => {
    for (const u of ["/images/hero-v2.webp", "https://cdn.satarobo.vn/a.png"]) {
      const r = (await goi(`/_next/image?url=${encodeURIComponent(u)}&w=640&q=75`)) as Response;
      expect(r.status, u).toBe(200);
      expect(r.headers.get("x-middleware-next")).toBe("1");
    }
    expect(authInner).not.toHaveBeenCalled();
  });

  it("[HỒI QUY vòng 5] ảnh V2 có %25 trong query qua /_next/image ⇒ đi thẳng (200 next), không 400", async () => {
    for (const u of ["/images/hero-v2.webp?v=100%25", "/images/hero-v2.webp?v=a%2525b"]) {
      const r = (await goi(`/_next/image?url=${encodeURIComponent(u)}&w=640&q=75`)) as Response;
      expect([r.status, r.headers.get("x-middleware-next")], u).toEqual([200, "1"]);
    }
  });

  it("đường khác vẫn đi qua auth() như trước", async () => {
    await goi("/tin-tuc/bai-1");
    expect(authInner).toHaveBeenCalledTimes(1);
  });
});
