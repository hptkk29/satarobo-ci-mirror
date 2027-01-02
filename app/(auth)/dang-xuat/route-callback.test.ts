// @vitest-environment node
/**
 * [FA-W5-DX] `GET /dang-xuat` mang `callbackUrl` SAU KHI PH đổi mật khẩu bắt buộc (tokenVersion tăng ⇒ đăng nhập lại ⇒ vẫn về đúng onboarding/kho quà).
 *  • CỜ V2 TẮT ⇒ redirect y hệt cũ (không có `callbackUrl`), dù URL có tham số.
 *  • Chỉ khi `reason=password-changed`; chỉ đích trong khu `/portal` (qua `dichCongSauDangNhap`). Đích độc ⇒ bị bỏ, không open redirect.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const h = vi.hoisted(() => ({
  auth: vi.fn(async () => null as { user?: { id?: string } } | null),
  signOut: vi.fn(async (_o: { redirect: boolean }) => {}),
  thuHoi: vi.fn(async (_p: { userId: string }) => ({ chet: false, soDong: 0 })),
}));

vi.mock("@/lib/auth", () => ({ auth: h.auth, signOut: h.signOut }));
vi.mock("@/lib/push/thu-hoi", () => ({ thuHoiNeuTaiKhoanChet: h.thuHoi }));

import { GET } from "./route";

const BS = String.fromCharCode(92);

function goi(reason: string | null, callbackUrl: string | null) {
  const u = new URL("https://hocvien.satarobo.vn/dang-xuat");
  if (reason !== null) u.searchParams.set("reason", reason);
  if (callbackUrl !== null) u.searchParams.set("callbackUrl", callbackUrl);
  return GET(new NextRequest(u));
}
function dich(res: Response): URL {
  return new URL(res.headers.get("location") ?? "");
}

beforeEach(() => {
  h.auth.mockClear();
  h.signOut.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe("[FA-W5-DX-01] cờ V2 TẮT ⇒ y hệt trước FA W5", () => {
  it("không mang callbackUrl dù URL có tham số hợp lệ", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    const res = await goi("password-changed", "/portal/qua-tang");
    expect(res.status).toBe(303);
    const to = dich(res);
    expect(to.pathname).toBe("/login");
    expect(to.searchParams.get("reason")).toBe("password-changed");
    expect(to.searchParams.has("callbackUrl")).toBe(false);
  });
});

describe("[FA-W5-DX-02] cờ V2 BẬT", () => {
  beforeEach(() => vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true"));

  it("password-changed + đích /portal hợp lệ ⇒ /login?reason=…&callbackUrl=<đích>", async () => {
    const to = dich(await goi("password-changed", "/portal/gia-dinh?tiep=/portal/qua-tang"));
    expect(to.pathname).toBe("/login");
    expect(to.searchParams.get("reason")).toBe("password-changed");
    expect(to.searchParams.get("callbackUrl")).toBe("/portal/gia-dinh?tiep=/portal/qua-tang");
  });

  it("đích đúng dạng trang đổi mật khẩu tạo ra (tiep đã mã hoá %2F) sống sót tới /login?callbackUrl=", async () => {
    const dichTrang = `/portal/gia-dinh?${new URLSearchParams({ tiep: "/portal/qua-tang" }).toString()}`;
    expect(dichTrang).toBe("/portal/gia-dinh?tiep=%2Fportal%2Fqua-tang");
    const to = dich(await goi("password-changed", dichTrang));
    expect(to.pathname).toBe("/login");
    expect(to.searchParams.get("callbackUrl")).toBe(dichTrang);
  });

  it("⚠️ đích ĐỘC ⇒ bị bỏ (không open redirect, không lọt ra khỏi /portal)", async () => {
    const doc = [
      "//evil.example/portal",
      "https://evil.example/portal",
      `/${BS}evil.example`,
      "/\t/evil.example",
      "/admin/dashboard",
      "/portal/../admin",
      "/portal/%2e%2e/admin",
      "javascript:alert(1)",
      "/login",
      "/doi-mat-khau",
    ];
    for (const x of doc) {
      const res = await goi("password-changed", x);
      expect(res.status, x).toBe(303);
      const to = dich(res);
      expect(to.origin, x).toBe("https://hocvien.satarobo.vn");
      expect(to.pathname, x).toBe("/login");
      const cb = to.searchParams.get("callbackUrl");
      if (cb !== null) {
        expect(cb === "/portal" || cb.startsWith("/portal/") || cb.startsWith("/portal?"), x).toBe(true);
        expect(cb, x).not.toContain("..");
        expect(cb, x).not.toContain("evil.example");
      }
    }
  });

  it("reason KHÁC password-changed ⇒ KHÔNG mang callbackUrl (tham số này không là kênh chung)", async () => {
    for (const r of ["session-invalidated", "session-disabled", null]) {
      const to = dich(await goi(r, "/portal/qua-tang"));
      expect(to.searchParams.has("callbackUrl"), String(r)).toBe(false);
    }
  });

  it("thiếu callbackUrl ⇒ như cũ", async () => {
    const to = dich(await goi("password-changed", null));
    expect(to.searchParams.has("callbackUrl")).toBe(false);
    expect(h.signOut).toHaveBeenCalledWith({ redirect: false });
  });
});

describe("[GG-DX] sau khi nối Google với tài khoản có sẵn", () => {
  it("mang lý do «google-da-noi» sang /login; lý do lạ vẫn bị bỏ", async () => {
    expect(dich(await goi("google-da-noi", null)).searchParams.get("reason")).toBe("google-da-noi");
    expect(dich(await goi("bia-dat", null)).searchParams.has("reason")).toBe(false);
  });
});
