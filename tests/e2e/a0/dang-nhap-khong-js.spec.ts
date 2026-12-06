/**
 * ĐĂNG NHẬP KHI JAVASCRIPT KHÔNG KHỞI ĐỘNG — sự cố iPhone đời cũ 29/11/2026 (hotfix PR #1321).
 *
 * Trình duyệt tắt JavaScript (`javaScriptEnabled: false`) gửi `<form method="post" action="/api/dang-nhap">` thuần. Các ca chứng minh:
 *   · form có sẵn trong HTML server; đăng nhập được; cookie phiên đi CÙNG phản hồi 303 (không mất giữa đường);
 *   · thiếu/lạ Origin ⇒ từ chối; sai mật khẩu ⇒ thông báo; (quá lượt ⇒ thông báo riêng: [DNJ-05] ở `dang-nhap-gioi-han.spec.ts`);
 *   · không có redirect 307/308 nào chen vào đường POST (mọi kết thúc là 303).
 * Môi trường: Postgres LOCAL (.env.test) như mọi spec a0.
 */
import { test, expect } from "@playwright/test";
import { resetDb, seedUser } from "../_helpers/seed";
import { testEmail, TEST_PASSWORD } from "../_helpers/fixtures";
import { HEADER_IP_E2E } from "../../../lib/security/client-ip";

// Bộ đếm lượt đăng nhập (email 5/phút, IP) nằm trong bộ nhớ SERVER và sống qua cả lần worker Playwright khởi động lại (CI `retries: 2`
// khởi động lại worker sau mỗi ca đỏ ⇒ `dem` về 0 ⇒ trùng email/IP của ca trước, còn dính trần ⇒ "quá nhiều lần" thay vì kết quả cần đo).
// `GOC` ngẫu nhiên theo worker tách định danh giữa các lần khởi động; KHÔNG nới giới hạn lượt của server.
const GOC = Math.floor(Math.random() * 60_000);
let dem = 0;
const ipMoi = () => {
  const n = GOC * 8 + ++dem;
  return `10.${90 + (n >> 16 & 7)}.${n >> 8 & 255}.${n & 255}`;
};

// MỖI CA MỘT EMAIL RIÊNG: bộ đếm `login:id:` (5 lượt/phút) nằm trong bộ nhớ tiến trình của server, `resetDb()` không xoá được.
// Dùng chung một email thì một ca cố ý vượt trần (như `[DNJ-05]` ở `dang-nhap-gioi-han.spec.ts`) làm các ca sau nhận "quá nhiều lần" thay vì kết quả chúng cần đo.
async function taoNguoi(): Promise<string> {
  const email = testEmail("dnk-admin", `${GOC}-${++dem}`);
  await seedUser({ email, role: "SUPER_ADMIN" });
  return email;
}

// ⚠️ KHÔNG dùng `.click()` trần trong khối tắt JavaScript. Bước "chờ phần tử ổn định" của Playwright đo hộp bao qua
// `requestAnimationFrame`, mà khi `javaScriptEnabled: false` rAF KHÔNG BAO GIỜ chạy (đo 01/12/2026: 8/8 lần chờ 5s đều hết giờ) ⇒
// click treo tới hết 30s ("element is not stable", CI gương run 46588448803: DNJ-01/04/05) hoặc qua do may rủi. `force: true` bỏ riêng
// bước chờ ấy; nút vẫn được cuộn vào tầm nhìn và bấm bằng chuột thật, còn kết quả (303 + cookie + đích) vẫn do các `expect` bên dưới đo.
const bamDangNhap = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "Đăng nhập" }).click({ force: true });

test.beforeEach(async () => {
  await resetDb();
});

test.describe("[DNJ] trình duyệt không chạy JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("[DNJ-01] form nằm sẵn trong HTML; điền + bấm Đăng nhập ⇒ rời /login, có cookie phiên", async ({ page, context }) => {
    const EMAIL = await taoNguoi();
    await page.setExtraHTTPHeaders({ [HEADER_IP_E2E]: ipMoi() });
    await page.goto("/login");
    await expect(page.locator('form[action="/api/dang-nhap"][method="post"]')).toBeVisible();
    await expect(page.getByRole("button", { name: /Hiện ký tự/ })).toHaveCount(0);
    await page.locator("#identifier").fill(EMAIL);
    await page.locator("#password").fill(TEST_PASSWORD);
    await bamDangNhap(page);
    await expect(page).not.toHaveURL(/\/login(\?|$)/, { timeout: 30_000 });
    const cookies = await context.cookies();
    expect(cookies.some((c) => /session-token/.test(c.name) && c.value.length > 20)).toBe(true);
  });

  test("[DNJ-04] sai mật khẩu ⇒ ở lại /login với thông báo, giữ đích; mật khẩu không có trên URL", async ({ page }) => {
    const EMAIL = await taoNguoi();
    await page.setExtraHTTPHeaders({ [HEADER_IP_E2E]: ipMoi() });
    await page.goto("/login?callbackUrl=%2Fdashboard");
    await page.locator("#identifier").fill(EMAIL);
    await page.locator("#password").fill("SaiMatKhau@999");
    await bamDangNhap(page);
    await expect(page.getByText("Thông tin đăng nhập hoặc mật khẩu không đúng").first()).toBeVisible({ timeout: 15_000 });
    expect(page.url()).toMatch(/\/login\?loi=thong-tin/);
    expect(page.url()).not.toContain("SaiMatKhau");
    expect(page.url()).not.toContain(encodeURIComponent(EMAIL));
  });

  // [DNJ-05] (6 lần sai ⇒ "quá nhiều lần") đã TÁCH sang `dang-nhap-gioi-han.spec.ts`: nó chỉ đo được khi cổng chặn tần suất BẬT,
  // còn job CI "E2E A0" đặt `LOGIN_RATELIMIT_DISABLED=1` cho cả shard. Spec đó có bước CI riêng với cổng bật (ci-guong/ci.yml).
});

test.describe("[DNJ] giao thức của /api/dang-nhap (không trình duyệt)", () => {
  const goi = (request: import("@playwright/test").APIRequestContext, baseURL: string, opts: { email: string; origin?: string | null; mk?: string; callbackUrl?: string }) =>
    request.post("/api/dang-nhap", {
      form: { identifier: opts.email, password: opts.mk ?? TEST_PASSWORD, ...(opts.callbackUrl ? { callbackUrl: opts.callbackUrl } : {}) },
      headers: {
        [HEADER_IP_E2E]: ipMoi(),
        ...(opts.origin === null ? {} : { origin: opts.origin ?? baseURL }),
      },
      maxRedirects: 0,
    });

  test("[DNJ-02] thành công ⇒ ĐÚNG 303, Location tương đối, và Set-Cookie phiên nằm TRÊN CHÍNH phản hồi đó", async ({ request, baseURL }) => {
    const email = await taoNguoi();
    const res = await goi(request, baseURL!, { email, callbackUrl: "/dashboard" });
    expect(res.status()).toBe(303);
    expect(res.headers()["location"]).toBe("/dashboard");
    const setCookie = res.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie").map((h) => h.value);
    const phien = setCookie.filter((v) => /session-token=[^;]{20,}/.test(v));
    expect(phien.length).toBeGreaterThan(0);
    // Cờ THẬT của cookie phiên trên chính phản hồi 303 (vitest không dựng được vì cookie do Next gộp vào response ở tầng route).
    for (const v of phien) {
      expect(v, "HttpOnly").toMatch(/;\s*httponly/i);
      expect(v, "SameSite=Lax").toMatch(/;\s*samesite=lax/i);
      expect(v, "Path=/").toMatch(/;\s*path=\/(;|$)/i);
      // Secure chỉ khi chạy https (Auth.js suy từ x-forwarded-proto/URL); localhost http thì KHÔNG có — prod https phải có.
      if (baseURL!.startsWith("https:")) expect(v, "Secure").toMatch(/;\s*secure/i);
    }
  });

  test("[DNJ-03] thiếu Origin (và Referer) ⇒ 303 /login?loi=nguon-goc, KHÔNG cookie phiên; Origin lạ cũng vậy", async ({ request, baseURL }) => {
    const email = await taoNguoi();
    for (const origin of [null, "https://ke-xau.test", "null"]) {
      const res = await goi(request, baseURL!, { email, origin });
      expect(res.status(), String(origin)).toBe(303);
      expect(res.headers()["location"], String(origin)).toBe("/login?loi=nguon-goc");
      expect(res.headersArray().some((h) => h.name.toLowerCase() === "set-cookie" && /session-token/.test(h.value)), String(origin)).toBe(false);
    }
  });

  test("[DNJ-06] GET ⇒ 405; đích xấu bị bỏ về /dashboard; sai mật khẩu vẫn 303 (không 307/308/500)", async ({ request, baseURL }) => {
    const email = await taoNguoi();
    expect((await request.get("/api/dang-nhap", { maxRedirects: 0 })).status()).toBe(405);
    const xau = await goi(request, baseURL!, { email, callbackUrl: "/a/..//ke-xau.test" });
    expect(xau.status()).toBe(303);
    expect(xau.headers()["location"]).toBe("/dashboard");
    const sai = await goi(request, baseURL!, { email, mk: "SaiMatKhau@12345" });
    expect(sai.status()).toBe(303);
    expect(sai.headers()["location"]).toBe("/login?loi=thong-tin");
  });
});
