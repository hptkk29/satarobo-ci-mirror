// @vitest-environment node
/**
 * `/api/auth/[...nextauth]` — endpoint `session` KHÔNG trả phiên của tài khoản đã khoá / xoá / lệch tokenVersion (Owner 05/12, mục 6).
 * Đo 04/12 trên TEST: tài khoản QA đã khoá + xoá mềm vẫn GET `/api/auth/session` ra tên + vai (Auth.js chỉ giải mã JWT).
 *
 * Bất biến:
 *  [SES-01] phiên chết ⇒ thân `null` (đúng thân Auth.js trả cho người chưa đăng nhập), không cache, KHÔNG gọi handler (không phát
 *           lại cookie gia hạn), KHÔNG kèm Set-Cookie (không tự xoá cookie — sự cố 22/07 ở lib/auth.ts).
 *  [SES-02] phiên sống ⇒ giao cho handler Auth.js y như cũ.
 *  [SES-03] chưa đăng nhập ⇒ giao handler (Auth.js tự trả `null`), không hỏi DB.
 *  [SES-04] POST (useSession().update) cũng chặn như GET.
 *  [SES-05] endpoint KHÁC session (csrf, providers, callback, signout) không hỏi DB, giao handler.
 *  [SES-06] DB lỗi ⇒ coi như phiên chết (fail-closed).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const h = vi.hoisted(() => ({
  auth: vi.fn(async () => null as { user?: { id?: string; tokenVersion?: number } } | null),
  get: vi.fn(async (_r: unknown) => new Response(JSON.stringify({ user: { name: "A" } }), { headers: { "Set-Cookie": "x=1" } })),
  post: vi.fn(async (_r: unknown) => new Response(JSON.stringify({ user: { name: "A" } }))),
  song: vi.fn(async (_id: string, _tv: number | undefined) => ({ live: true }) as { live: boolean }),
}));

vi.mock("@/lib/auth", () => ({ auth: h.auth, handlers: { GET: h.get, POST: h.post } }));
vi.mock("@/lib/auth/live-session", () => ({ checkSessionLiveness: h.song }));

import { GET, POST } from "./route";

const req = (p: string, method = "GET") => new NextRequest(`https://test.satarobo.vn/api/auth/${p}`, { method });

beforeEach(() => {
  h.auth.mockReset().mockResolvedValue({ user: { id: "u1", tokenVersion: 3 } });
  h.get.mockClear();
  h.post.mockClear();
  h.song.mockReset().mockResolvedValue({ live: true });
});

describe("/api/auth/session — phiên của tài khoản đã thu hồi", () => {
  it("[SES-01] tài khoản khoá/xoá ⇒ null, no-store, không gọi handler, không Set-Cookie", async () => {
    h.song.mockResolvedValue({ live: false });
    const r = await GET(req("session"));
    expect(await r.text()).toBe("null");
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(r.headers.get("set-cookie")).toBeNull();
    expect(h.get).not.toHaveBeenCalled();
    expect(h.song).toHaveBeenCalledWith("u1", 3);
  });

  it("[SES-02] phiên sống ⇒ handler Auth.js", async () => {
    const r = await GET(req("session"));
    expect(h.get).toHaveBeenCalledTimes(1);
    expect(await r.json()).toEqual({ user: { name: "A" } });
  });

  it("[SES-03] chưa đăng nhập ⇒ handler, không hỏi DB", async () => {
    h.auth.mockResolvedValue(null);
    await GET(req("session"));
    expect(h.song).not.toHaveBeenCalled();
    expect(h.get).toHaveBeenCalledTimes(1);
  });

  it("[SES-04] POST session (update) của phiên chết ⇒ null, không gọi handler", async () => {
    h.song.mockResolvedValue({ live: false });
    const r = await POST(req("session", "POST"));
    expect(await r.text()).toBe("null");
    expect(h.post).not.toHaveBeenCalled();
  });

  it("[SES-05] endpoint khác session không hỏi DB", async () => {
    h.song.mockResolvedValue({ live: false });
    for (const p of ["csrf", "providers", "signout"]) await GET(req(p));
    await POST(req("callback/credentials", "POST"));
    expect(h.auth).not.toHaveBeenCalled();
    expect(h.song).not.toHaveBeenCalled();
    expect(h.get).toHaveBeenCalledTimes(3);
    expect(h.post).toHaveBeenCalledTimes(1);
  });

  it("[SES-06] DB lỗi ⇒ fail-closed (null)", async () => {
    h.song.mockRejectedValue(new Error("db down"));
    const r = await GET(req("session"));
    expect(await r.text()).toBe("null");
    expect(h.get).not.toHaveBeenCalled();
  });
});
