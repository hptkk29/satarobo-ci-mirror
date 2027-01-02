// @vitest-environment node
// FA2 W3b — HÀNH VI THẬT của `proxy.ts` (không chỉ đọc nguồn): gọi default export với NextRequest giả, `@/lib/auth` được thay bằng vỏ mô phỏng Auth.js.
//   · F2: route 302 đọc thử Tủ sách KHÔNG được mang Set-Cookie (csrf/callback/phiên) dù Auth.js nối chúng vào; route khác GIỮ nguyên cookie.
//   · A-F1: người chưa đăng nhập vào /portal/** ở host `unknown` (test.satarobo.vn) bị đá /login?callbackUrl=<đích đã lọc>; luồng đổi mật khẩu không đổi.
// Ca [W3B-10..]. Không DB, không mạng.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

type Phien = { user: { id: string; role: string; roles: string[]; mustChangePassword?: boolean } } | null;

const COOKIE_AUTHJS = [
  "__Host-authjs.csrf-token=csrf-nguoi-gui; Path=/; HttpOnly; Secure; SameSite=lax",
  "__Secure-authjs.callback-url=https%3A%2F%2Ftest.satarobo.vn; Path=/; HttpOnly; Secure; SameSite=lax",
  "__Secure-authjs.session-token=phien-nguoi-gui; Path=/; HttpOnly; Secure; SameSite=lax",
];

// Vỏ mô phỏng Auth.js: chạy handler rồi NỐI cookie vào phản hồi (đúng thứ đo được trên TEST).
vi.mock("@/lib/auth", () => ({
  auth: (h: (req: unknown) => unknown) => async (req: unknown) => {
    const r = (await h(req)) as Response;
    for (const c of COOKIE_AUTHJS) r.headers.append("set-cookie", c);
    return r;
  },
}));

const PH: Phien = { user: { id: "u1", role: "PARENT", roles: ["PARENT"] } };
const PH_PHAI_DOI: Phien = { user: { id: "u1", role: "PARENT", roles: ["PARENT"], mustChangePassword: true } };
const NHAN_VIEN: Phien = { user: { id: "u2", role: "CENTER_MANAGER", roles: ["CENTER_MANAGER"] } };

async function goi(url: string, opts: { phien?: Phien; method?: string; header?: Record<string, string> } = {}): Promise<Response> {
  const { default: proxy } = await import("@/proxy");
  const u = new URL(url);
  const req = new NextRequest(url, { method: opts.method ?? "GET", headers: { host: u.host, ...(opts.header ?? {}) } });
  Object.assign(req, { auth: opts.phien ?? null });
  return (await (proxy as unknown as (r: NextRequest) => Promise<Response>)(req)) as Response;
}
const cookies = (r: Response) => r.headers.getSetCookie();
const BASE = "https://test.satarobo.vn";

beforeEach(() => {
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
  vi.stubEnv("SESSION_COOKIE_REFRESH_NAV_ONLY", "false");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("[W3B-10] F2 — route ảnh trang Tủ sách (công khai, CDN lưu) không mang Set-Cookie", () => {
  it.each([
    ["ẩn danh", null],
    ["phụ huynh đã đăng nhập (cookie PHIÊN không được lọt vào phản hồi public)", PH],
    ["nhân viên", NHAN_VIEN],
  ])("%s ⇒ 0 Set-Cookie", async (_ten, phien) => {
    for (const p of ["/api/tu-sach/trang/2/1", "/api/tu-sach/trang/2/3", "/api/tu-sach/trang/12/40"]) {
      const r = await goi(`${BASE}${p}`, { phien: phien as Phien });
      expect(cookies(r), `${p}`).toEqual([]);
    }
  });

  it("vẫn 0 Set-Cookie khi cờ làm mới-phiên-chỉ-điều-hướng BẬT (hai lớp lọc độc lập)", async () => {
    vi.stubEnv("SESSION_COOKIE_REFRESH_NAV_ONLY", "true");
    const r = await goi(`${BASE}/api/tu-sach/trang/2/3`, { phien: PH, header: { "sec-fetch-mode": "no-cors" } });
    expect(cookies(r)).toEqual([]);
  });

  it("KHÔNG lột nhầm các đường khác: /api/auth/*, portal, đường gần giống", async () => {
    for (const p of ["/api/auth/csrf", "/api/auth/session", "/api/tu-sach/tai/2", "/api/tu-sach/trang/2/3/x", "/api/tu-sach/trang/2", "/api/tu-sach/trang/a/3", "/login"]) {
      const r = await goi(`${BASE}${p}`, { phien: null });
      expect(cookies(r).length, `${p} phải giữ cookie`).toBe(COOKIE_AUTHJS.length);
    }
    const rp = await goi(`${BASE}/portal/qua-tang`, { phien: PH });
    expect(cookies(rp).length).toBe(COOKIE_AUTHJS.length);
  });
});

describe("[W3B-11] A-F1 — chưa đăng nhập vào /portal/** ở host unknown ⇒ /login MANG callbackUrl", () => {
  const dich = (r: Response) => {
    const loc = r.headers.get("location");
    expect(loc, "phải là chuyển hướng").not.toBeNull();
    return new URL(loc as string);
  };

  it.each(["/portal", "/portal/qua-tang", "/portal/gia-dinh", "/portal/hoc-online"])("%s ⇒ /login?callbackUrl=<chính nó>", async (p) => {
    const r = await goi(`${BASE}${p}`);
    expect([302, 307]).toContain(r.status);
    const u = dich(r);
    expect(u.origin).toBe(BASE);
    expect(u.pathname).toBe("/login");
    expect(u.searchParams.get("callbackUrl")).toBe(p);
  });

  it("giữ cả query: /portal/qua-tang?mon=disc", async () => {
    const u = dich(await goi(`${BASE}/portal/qua-tang?mon=disc&x=a%20b`));
    expect(u.searchParams.get("callbackUrl")).toBe("/portal/qua-tang?mon=disc&x=a%20b");
  });

  it("đường rất dài ⇒ /login TRẦN (không callbackUrl, không Location khổng lồ)", async () => {
    const u = dich(await goi(`${BASE}/portal/${"a".repeat(2500)}`));
    expect(u.pathname).toBe("/login");
    expect(u.searchParams.has("callbackUrl")).toBe(false);
    expect(u.href.length).toBeLessThan(200);
  });

  it.each(["/portal//evil.com", "/portal/%5Cevil.com", "/portal/a?next=//evil.com", "/portal/a?u=https://evil.com"])(
    "độc hại %s ⇒ đích (nếu có) vẫn là đường nội bộ trong /portal, cùng gốc, không //host",
    async (p) => {
      const u = dich(await goi(`${BASE}${p}`));
      expect(u.origin).toBe(BASE);
      expect(u.pathname).toBe("/login");
      const cb = u.searchParams.get("callbackUrl");
      if (cb !== null) {
        expect(cb.startsWith("/portal")).toBe(true);
        expect(cb.startsWith("//")).toBe(false);
        expect(new URL(cb, "https://goc.invalid").origin).toBe("https://goc.invalid");
      }
    },
  );

  it("`/portal/..//evil.com` bị chuẩn URL rút thành `//evil.com` (ngoài /portal) ⇒ proxy KHÔNG chuyển hướng tới đâu (không có đích để rò)", async () => {
    const r = await goi(`${BASE}/portal/..//evil.com`);
    const loc = r.headers.get("location");
    if (loc !== null) expect(new URL(loc).origin).toBe(BASE);
  });

  it("đã đăng nhập (PH) ⇒ KHÔNG chuyển hướng (layout lo vai trò)", async () => {
    const r = await goi(`${BASE}/portal/qua-tang`, { phien: PH });
    expect(r.headers.get("location")).toBeNull();
  });

  it("nhân viên (đã đăng nhập) mở /portal/qua-tang ⇒ proxy KHÔNG đá /login (layout đẩy về /dashboard theo luật cũ)", async () => {
    const r = await goi(`${BASE}/portal/qua-tang`, { phien: NHAN_VIEN });
    expect(r.headers.get("location")).toBeNull();
  });

  it("nhân viên mở /login?callbackUrl=/portal/qua-tang ⇒ về /dashboard, KHÔNG theo đích cổng PH (không mở rộng quyền)", async () => {
    const r = await goi(`${BASE}/login?callbackUrl=%2Fportal%2Fqua-tang`, { phien: NHAN_VIEN });
    const loc = r.headers.get("location");
    expect(loc).not.toBeNull();
    expect(new URL(loc as string).pathname).toBe("/dashboard");
  });

  it("Server Action (next-action) khi chưa đăng nhập ⇒ không 307 (action tự auth())", async () => {
    const r = await goi(`${BASE}/portal/qua-tang`, { method: "POST", header: { "next-action": "abc123" } });
    expect(r.headers.get("location")).toBeNull();
  });

  it("/login và /kich-hoat không bị vòng lặp: không chuyển hướng", async () => {
    for (const p of ["/login", "/kich-hoat", "/quen-mat-khau"]) {
      const r = await goi(`${BASE}${p}`);
      expect(r.headers.get("location"), p).toBeNull();
    }
  });

  it("luồng FA đã PASS: PH còn bị buộc đổi mật khẩu ⇒ /doi-mat-khau?callbackUrl=/portal/gia-dinh (không bị nhánh mới chen)", async () => {
    const u = dich(await goi(`${BASE}/portal/gia-dinh`, { phien: PH_PHAI_DOI }));
    expect(u.pathname).toBe("/doi-mat-khau");
    expect(u.searchParams.get("callbackUrl")).toBe("/portal/gia-dinh");
  });
});

describe("[W3B-20] bước gộp Google tự đổi phiên ⇒ proxy không được gắn lại phiên CŨ của người gửi", () => {
  const DUONG = `${BASE}/portal/hoan-tat-ho-so/xac-minh`;
  const coPhien = (r: Response) => cookies(r).some((c) => c.includes("session-token="));
  it.each(["false", "true"])("POST ⇒ bỏ cookie phiên, giữ csrf / callback (cờ làm mới = %s)", async (co) => {
    vi.stubEnv("SESSION_COOKIE_REFRESH_NAV_ONLY", co);
    const r = await goi(DUONG, { phien: PH, method: "POST", header: { "next-action": "x", "sec-fetch-mode": "cors" } });
    expect(coPhien(r)).toBe(false);
    expect(cookies(r)).toHaveLength(COOKIE_AUTHJS.length - 1);
  });
  it("đối chứng: mở trang (GET) và POST ở trang khác ⇒ phiên vẫn được làm mới như cũ", async () => {
    expect(coPhien(await goi(DUONG, { phien: PH }))).toBe(true);
    expect(coPhien(await goi(`${BASE}/portal/ho-so`, { phien: PH, method: "POST", header: { "next-action": "x" } }))).toBe(true);
  });
});
