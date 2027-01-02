// @vitest-environment jsdom
/** [GG-UI] Nút Google ở /login và /kich-hoat: cờ TẮT ⇒ không gì đổi; cờ BẬT ⇒ POST thuần, đúng đích, đúng host. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

const M = vi.hoisted(() => ({ host: "satarobo.vn", headers: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: M.headers }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("next/image", () => ({ default: () => <span /> }));
vi.mock("next-auth/react", () => ({ signIn: vi.fn(), getSession: vi.fn() }));
vi.mock("./kich-hoat/_actions", () => ({ requestActivationOtp: vi.fn(), activateAccount: vi.fn() }));
vi.mock("./kich-hoat/dang-ky-actions", () => ({ requestRegisterOtp: vi.fn(), registerParentAccount: vi.fn() }));
vi.mock("./kich-hoat/nhan-disc-actions", () => ({ requestDiscClaimOtp: vi.fn(), claimDiscResult: vi.fn() }));
vi.mock("@/lib/public-site/cutover", () => ({ daChuyenV3: () => true }));

import LoginPage from "./login/page";
import ActivatePage from "./kich-hoat/page";

const login = async (q: Record<string, string> = {}) => render(await LoginPage({ searchParams: Promise.resolve(q) })).container;
const kichHoat = async (q: Record<string, string> = {}) => render(await ActivatePage({ searchParams: Promise.resolve(q) })).container;
const formGoogle = (c: HTMLElement) => c.querySelector('form[action^="/api/dang-nhap-google"]');

beforeEach(() => {
  M.host = "satarobo.vn";
  M.headers.mockReset().mockImplementation(async () => new Headers({ host: M.host }));
  vi.stubEnv("PH_DANG_NHAP_GOOGLE_ENABLED", "true");
  vi.stubEnv("AUTH_GOOGLE_ID", "id");
  vi.stubEnv("AUTH_GOOGLE_SECRET", "bi-mat");
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
  vi.stubEnv("NEXTAUTH_URL", "");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("[GG-UI] nút Google", () => {
  it("🔴 cờ TẮT ⇒ không nút, không đọc header, `?error=` không hiện gì", async () => {
    vi.stubEnv("PH_DANG_NHAP_GOOGLE_ENABLED", "");
    const c = await login({ error: "OAuthCallbackError" });
    expect(c.innerHTML).not.toMatch(/google/i);
    expect(c.querySelector("#login-loi")).toBeNull();
    expect((await kichHoat({ "dang-ky": "1" })).innerHTML).not.toMatch(/google/i);
    expect(M.headers).not.toHaveBeenCalled();
  });
  it("/login: POST thuần mang đích đã lọc; đứng TRƯỚC biểu mẫu mật khẩu", async () => {
    const c = await login({ callbackUrl: "/portal/disc" });
    const f = formGoogle(c)!;
    expect(f.getAttribute("method")).toBe("post");
    expect(f.getAttribute("action")).toBe("/api/dang-nhap-google?callbackUrl=%2Fportal%2Fdisc");
    expect(f.textContent).toBe("Tiếp tục với Google");
    expect(f.compareDocumentPosition(c.querySelector('form[action="/api/dang-nhap"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    cleanup();
    expect(formGoogle(await login({ callbackUrl: "https://evil.example" }))!.getAttribute("action")).toBe("/api/dang-nhap-google?callbackUrl=%2Fdashboard");
  });
  it("lỗi Google (`?loi=google` hoặc `?error=` của Auth.js) ⇒ CÙNG một câu, không nói lý do", async () => {
    const chu: string[] = [];
    const truyVan: Record<string, string>[] = [{ loi: "google" }, { error: "OAuthCallbackError" }, { error: "OAuthAccountNotLinked" }];
    for (const q of truyVan) {
      chu.push((await login(q)).querySelector("#login-loi")!.textContent!);
      cleanup();
    }
    expect(new Set(chu).size).toBe(1);
    expect(chu[0]).not.toMatch(/nhân sự|đã có tài khoản|xác minh/);
  });
  it("cổng học viên ⇒ liên kết về host gốc; host nhân sự ⇒ không nút", async () => {
    M.host = "hocvien.satarobo.vn";
    let c = await login();
    expect(formGoogle(c)).toBeNull();
    expect(c.querySelector('a[href="https://satarobo.vn/login"]')?.textContent).toBe("Tiếp tục với Google");
    cleanup();
    M.host = "admin.satarobo.vn";
    c = await login();
    expect(c.innerHTML).not.toMatch(/google/i);
  });
  it("/kich-hoat: chỉ nhánh đăng ký có nút", async () => {
    expect(formGoogle(await kichHoat({ "dang-ky": "1" }))?.textContent).toBe("Đăng ký bằng Google");
    cleanup();
    expect((await kichHoat()).innerHTML).not.toMatch(/google/i);
  });
});
