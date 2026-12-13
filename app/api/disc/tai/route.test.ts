// [HF4-TAI] /api/disc/tai ĐÃ GỠ: mọi yêu cầu (token đúng/sai/thiếu, html/pdf/json, thân hỏng) ⇒ CÙNG một 404, không chạm store.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const h = vi.hoisted(() => ({ timTheoHashToken: vi.fn() }));
vi.mock("@/lib/disc/store-prisma", () => ({ taiStore: { timTheoHashToken: h.timTheoHashToken } }));

import { POST } from "./route";

const post = (body: string) => new Request("http://localhost/api/disc/tai", { method: "POST", body, headers: { "content-type": "application/json" } });

describe("[HF4-TAI] POST /api/disc/tai — không còn đường tải báo cáo đầy đủ công khai", () => {
  beforeEach(() => vi.stubEnv("DISC_ENABLED", "true"));
  afterEach(() => vi.unstubAllEnvs());
  it("cờ DISC tắt ⇒ 404 rỗng (cổng cờ đứng đầu)", async () => {
    vi.stubEnv("DISC_ENABLED", "false");
    const r = await POST(post("{}"));
    expect(r.status).toBe(404);
    expect(await r.text()).toBe("");
  });
  it.each([
    ["token dạng hợp lệ + html", JSON.stringify({ token: "a".repeat(32), dinhDang: "html" })],
    ["token + pdf", JSON.stringify({ token: "a".repeat(32), dinhDang: "pdf" })],
    ["thiếu token", "{}"],
    ["thân hỏng", "{hong"],
  ])("%s ⇒ 404 đồng nhất, no-store, không nội dung báo cáo", async (_t, body) => {
    const r = await POST(post(body));
    expect(r.status).toBe(404);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("referrer-policy")).toBe("no-referrer");
    expect(await r.json()).toEqual({ ok: false, loi: "TOKEN_KHONG_HOP_LE" });
    expect(h.timTheoHashToken).not.toHaveBeenCalled();
  });
  it("mã route không còn dựng báo cáo (không import tai-bao-cao/store, không GET)", () => {
    const ma = readFileSync(resolve(process.cwd(), "app/api/disc/tai/route.ts"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(ma).not.toMatch(/tai-bao-cao|store-prisma|dungBaoCaoHtml|taiBaoCao/);
    expect(ma).not.toMatch(/export\s+async\s+function\s+GET/);
  });
});
