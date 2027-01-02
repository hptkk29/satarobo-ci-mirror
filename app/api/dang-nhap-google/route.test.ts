// @vitest-environment node
/** `/api/dang-nhap-google` — cửa BẮT ĐẦU. `signIn`/`auth` giả; luồng Auth.js thật ở `lib/auth/google-dau-cuoi.test.ts`. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({ auth: vi.fn(), signIn: vi.fn(), rateLimit: vi.fn(), datCookie: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: M.datCookie }) }));
vi.mock("@/lib/auth", () => ({ auth: M.auth, signIn: M.signIn }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: M.rateLimit }));
import { GET, POST } from "./route";

const urlGoogle = (goc = "https://satarobo.vn") => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ redirect_uri: `${goc}/api/auth/callback/google`, state: "s" })}`;
async function goi(o: { host?: string; origin?: string; cb?: string } = {}) {
  const host = o.host ?? "satarobo.vn";
  // `request.url` cố ý là 0.0.0.0 như PROD.
  const q = o.cb === undefined ? "" : `?${new URLSearchParams({ callbackUrl: o.cb })}`;
  const r = await POST(new Request(`https://0.0.0.0:3000/api/dang-nhap-google${q}`, { method: "POST", headers: { host, origin: o.origin ?? `https://${host}` } }));
  return { status: r.status, den: r.headers.get("location") };
}

beforeEach(() => {
  vi.stubEnv("PH_DANG_NHAP_GOOGLE_ENABLED", "true");
  vi.stubEnv("AUTH_GOOGLE_ID", "id");
  vi.stubEnv("AUTH_GOOGLE_SECRET", "bi-mat");
  vi.stubEnv("NEXTAUTH_URL", "");
  M.auth.mockReset().mockResolvedValue(null);
  M.signIn.mockReset().mockResolvedValue(urlGoogle());
  M.rateLimit.mockReset().mockResolvedValue({ success: true });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("[GG-BD] bắt đầu đăng nhập Google", () => {
  it("đúng host gốc ⇒ 303 tới Google, mang đích đã lọc", async () => {
    expect(await goi({ cb: "/portal/disc?a=1" })).toEqual({ status: 303, den: urlGoogle() });
    expect(M.signIn).toHaveBeenCalledWith("google", { redirect: false, redirectTo: "/portal/disc?a=1" });
    // Vé liên kết bỏ dở bị xoá: lượt đăng nhập thường không được thành liên kết.
    expect(M.datCookie.mock.calls[0]![0]).toMatch(/lien-ket-google$/);
    expect(M.datCookie.mock.calls[0]![2]).toMatchObject({ maxAge: 0 });
  });
  it.each(["https://evil.example", "//evil.example", "/\\evil"])("🔴 đích độc %s ⇒ đích mặc định", async (cb) => {
    await goi({ cb });
    expect(M.signIn).toHaveBeenCalledWith("google", { redirect: false, redirectTo: "/dashboard" });
  });
  it("🔴 cờ TẮT hoặc thiếu khoá ⇒ 404, không gọi Auth.js", async () => {
    vi.stubEnv("AUTH_GOOGLE_SECRET", "");
    expect((await goi()).status).toBe(404);
    expect(M.signIn).not.toHaveBeenCalled();
  });
  it.each(["hocvien.satarobo.vn", "admin.satarobo.vn", "evil.example"])("🔴 host không phải gốc (%s) ⇒ từ chối", async (host) => {
    expect((await goi({ host })).den).toBe("/login?loi=google");
    expect(M.signIn).not.toHaveBeenCalled();
  });
  it("🔴 gửi từ site khác ⇒ từ chối; quá lượt ⇒ báo quá nhiều lần", async () => {
    expect((await goi({ origin: "https://evil.example" })).den).toBe("/login?loi=nguon-goc");
    M.rateLimit.mockResolvedValue({ success: false });
    expect((await goi()).den).toBe("/login?loi=qua-nhieu-lan");
    expect(M.signIn).not.toHaveBeenCalled();
  });
  it("đang có phiên ⇒ không mở lượt mới", async () => {
    M.auth.mockResolvedValue({ user: { id: "u" } });
    expect((await goi()).den).toBe("/login");
    expect(M.signIn).not.toHaveBeenCalled();
  });
  it("🔴 redirect URI lệch gốc / URL không phải Google / Auth.js ném ⇒ câu lỗi chung, log không mang thông điệp", async () => {
    for (const u of [urlGoogle("https://0.0.0.0:3000"), "https://satarobo.vn/login?error=Configuration", undefined]) {
      M.signIn.mockResolvedValue(u);
      expect((await goi()).den, String(u)).toBe("/login?loi=google");
    }
    M.signIn.mockRejectedValue(new Error("me.lan@gmail.com"));
    expect((await goi()).den).toBe("/login?loi=google");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("me.lan");
  });
  it("GET ⇒ 405", () => expect(GET().status).toBe(405));
});
