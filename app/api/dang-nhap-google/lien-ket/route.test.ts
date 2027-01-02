// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const M = vi.hoisted(() => ({ auth: vi.fn(), signIn: vi.fn(), rate: vi.fn(), ve: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ auth: M.auth, signIn: M.signIn }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/audit/log", () => ({ logUserAudit: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: M.rate }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: M.ve }) }));
import { kyVe } from "@/lib/auth/ve-lien-ket";
import { GET } from "./route";

const GOOGLE_URL = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ redirect_uri: "https://satarobo.vn/api/auth/callback/google" })}`;
const goi = async (host = "satarobo.vn") => (await GET(new Request("https://0.0.0.0:3000/x", { headers: { host } }))).headers.get("location");
beforeEach(() => {
  for (const [k, v] of Object.entries({ PH_DANG_NHAP_GOOGLE_ENABLED: "true", AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "s", NEXTAUTH_URL: "", NEXTAUTH_SECRET: "a".repeat(40) })) vi.stubEnv(k, v);
  M.auth.mockReset().mockResolvedValue({ user: { id: "ph1" } });
  M.signIn.mockReset().mockResolvedValue(GOOGLE_URL);
  M.rate.mockReset().mockResolvedValue({ success: true });
  M.ve.mockReset().mockReturnValue({ value: kyVe({ userId: "ph1", tokenVersion: 0 }) });
});
afterEach(() => vi.unstubAllEnvs());

describe("[GG-LK-BD] sang Google để liên kết", () => {
  it("vé của chính người đang đăng nhập ⇒ tới Google", async () => expect(await goi()).toBe(GOOGLE_URL));
  it.each([
    ["không vé", () => M.ve.mockReturnValue(undefined)],
    ["vé giả", () => M.ve.mockReturnValue({ value: "a.b" })],
    ["vé của người khác", () => M.auth.mockResolvedValue({ user: { id: "ph2" } })],
    ["không phiên", () => M.auth.mockResolvedValue(null)],
    ["quá lượt", () => M.rate.mockResolvedValue({ success: false })],
  ])("🔴 %s ⇒ về hồ sơ báo lỗi, không gọi Google", async (_t, dat) => {
    dat();
    expect(await goi()).toBe("/portal/ho-so?google=loi");
    expect(M.signIn).not.toHaveBeenCalled();
  });
  it("🔴 host khác gốc ⇒ từ chối; URL lạ ⇒ không chuyển ra ngoài; cờ TẮT ⇒ 404", async () => {
    expect(await goi("admin.satarobo.vn")).toBe("/portal/ho-so?google=loi");
    M.signIn.mockResolvedValue("https://evil.example/");
    expect(await goi()).toBe("/portal/ho-so?google=loi");
    vi.stubEnv("PH_DANG_NHAP_GOOGLE_ENABLED", "");
    expect((await GET(new Request("https://x/"))).status).toBe(404);
  });
});
