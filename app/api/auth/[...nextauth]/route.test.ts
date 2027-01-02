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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const h = vi.hoisted(() => ({
  auth: vi.fn(async () => null as { user?: { id?: string; tokenVersion?: number } } | null),
  get: vi.fn(async (_r: unknown) => new Response(JSON.stringify({ user: { name: "A" } }), { headers: { "Set-Cookie": "x=1" } })),
  post: vi.fn(async (_r: unknown) => new Response(JSON.stringify({ user: { name: "A" } }))),
  hen: vi.fn(async (_ten: string, _tn: string) => {}),
  song: vi.fn(async (_id: string, _tv: number | undefined) => ({ live: true }) as { live: boolean }),
}));

vi.mock("@/lib/auth", () => ({ auth: h.auth, handlers: { GET: h.get, POST: h.post } }));
vi.mock("@/lib/goc-gia-dinh/server/su-kien-may-chu", () => ({ henGhiSuKien: h.hen }));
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

describe("[GG-CB] /api/auth/callback/google — dựng lại URL theo gốc công khai", () => {
  const goi = (host: string) => GET(new NextRequest("https://0.0.0.0:3000/api/auth/callback/google?code=c&state=s", { headers: { host, cookie: "a=b" } }));
  const bat = (v: string) => {
    vi.stubEnv("PH_DANG_NHAP_GOOGLE_ENABLED", v);
    vi.stubEnv("AUTH_GOOGLE_ID", "id");
    vi.stubEnv("AUTH_GOOGLE_SECRET", "bi-mat");
    vi.stubEnv("NEXTAUTH_URL", "");
  };
  afterEach(() => vi.unstubAllEnvs());
  it("PROD (`request.url` = 0.0.0.0) ⇒ handler nhận https://satarobo.vn, giữ query + cookie", async () => {
    bat("true");
    await goi("satarobo.vn");
    const r = h.get.mock.calls[0]![0] as NextRequest;
    expect(r.url).toBe("https://satarobo.vn/api/auth/callback/google?code=c&state=s");
    expect(r.headers.get("cookie")).toBe("a=b");
  });
  it("🔴 host khác gốc ⇒ /login?loi=google, KHÔNG gọi handler", async () => {
    bat("true");
    const r = await goi("evil.example");
    expect([r.status, r.headers.get("location")]).toEqual([303, "/login?loi=google"]);
    expect(h.get).not.toHaveBeenCalled();
  });
  it("cờ TẮT ⇒ giao handler y như cũ", async () => {
    bat("");
    await goi("evil.example");
    expect((h.get.mock.calls[0]![0] as NextRequest).url).toContain("0.0.0.0");
  });
});

describe("[GGD-DN] phễu Góc gia đình: đăng nhập được / không được", () => {
  const PHIEN = "__Secure-authjs.session-token=abc; Path=/; HttpOnly";
  const tra = (o: { cookie?: string[]; ve?: string }) => {
    const r = new Response(null, { status: o.ve ? 302 : 200, headers: o.ve ? { location: o.ve } : {} });
    for (const c of o.cookie ?? []) r.headers.append("set-cookie", c);
    return r;
  };
  const post = (p = "callback/credentials") => POST(req(p, "POST"));
  const google = () => GET(new NextRequest("https://satarobo.vn/api/auth/callback/google?code=c", { headers: { host: "satarobo.vn" } }));
  beforeEach(() => {
    h.hen.mockClear();
    for (const [k, v] of [["PH_DANG_NHAP_GOOGLE_ENABLED", "true"], ["AUTH_GOOGLE_ID", "id"], ["AUTH_GOOGLE_SECRET", "bi-mat"], ["NEXTAUTH_URL", ""]]) vi.stubEnv(k!, v);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("mật khẩu: có cookie phiên ⇒ được; không có (kể cả 200 kèm url lỗi) hoặc chỉ có lệnh xoá ⇒ không được; phản hồi giữ nguyên", async () => {
    const dung = tra({ cookie: ["authjs.csrf-token=x", PHIEN] });
    h.post.mockResolvedValueOnce(dung);
    expect(await post()).toBe(dung);
    expect(h.hen.mock.calls).toEqual([["auth_success", "chung"]]);
    h.hen.mockClear();
    h.post.mockResolvedValueOnce(tra({ cookie: ["authjs.callback-url=x"] })).mockResolvedValueOnce(tra({ cookie: ["authjs.session-token=; Max-Age=0"] }));
    await post();
    await post();
    expect(h.hen.mock.calls).toEqual([["auth_failure", "chung"], ["auth_failure", "chung"]]);
  });
  it("Google: có phiên ⇒ được; về /login kèm lỗi ⇒ không được; về chỗ khác không phiên (lượt liên kết tài khoản) ⇒ không đếm", async () => {
    h.get.mockResolvedValueOnce(tra({ cookie: [PHIEN], ve: "https://satarobo.vn/portal" }));
    await google();
    h.get.mockResolvedValueOnce(tra({ ve: "https://satarobo.vn/login?callbackUrl=%2F&loi=google" }));
    await google();
    h.get.mockResolvedValueOnce(tra({ ve: "https://satarobo.vn/portal/ho-so?google=xong" }));
    await google();
    expect(h.hen.mock.calls).toEqual([["auth_success", "chung"], ["auth_failure", "chung"]]);
  });
  it("đăng xuất, csrf, gia hạn phiên ⇒ không đếm", async () => {
    await post("signout");
    h.get.mockResolvedValueOnce(tra({ cookie: [PHIEN] }));
    await GET(req("session"));
    await GET(req("csrf"));
    expect(h.hen).not.toHaveBeenCalled();
  });
});
