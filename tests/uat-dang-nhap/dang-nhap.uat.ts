/**
 * UAT đăng nhập (hotfix iPhone/iOS cũ, #1321) — chạy THẬT vào https://test.satarobo.vn bằng tài khoản `uat.phuhuynh`.
 * Mật khẩu chỉ đọc từ env UAT_PASSWORD (secret của repo), KHÔNG bao giờ in/ghi. Không tạo dữ liệu; chỉ đăng nhập/đăng xuất.
 * Mỗi project dùng ≤ 3 lượt đăng nhập đúng cho một định danh (giới hạn 5/định danh/phút) — workflow nghỉ 65s giữa hai project.
 */
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const GOC = "https://test.satarobo.vn";
const EMAIL = "uat.phuhuynh@satarobo.vn";
const MAT_KHAU = process.env.UAT_PASSWORD ?? "";

test.describe.configure({ mode: "serial" });
test.skip(!MAT_KHAU, "thiếu UAT_PASSWORD");

async function coCookiePhienDungCo(ctx: BrowserContext) {
  const cs = await ctx.cookies(GOC);
  const phien = cs.find((c) => /session-token/.test(c.name));
  expect(phien, "có cookie phiên").toBeTruthy();
  expect(phien!.secure, "Secure").toBe(true);
  expect(phien!.httpOnly, "HttpOnly").toBe(true);
  expect(phien!.sameSite, "SameSite").toBe("Lax");
  return `${phien!.name.replace(/token.*/, "token")} Secure=${phien!.secure} HttpOnly=${phien!.httpOnly} SameSite=${phien!.sameSite} Path=${phien!.path}`;
}

async function conPhien(page: Page, duong: string) {
  await page.goto(GOC + duong, { waitUntil: "load" });
  return !/\/login/.test(page.url());
}

test("[UAT-DN-01] 375px: biểu mẫu có sẵn, không tràn ngang, không gọi Sentry", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 } });
  const page = await ctx.newPage();
  const goi: string[] = [];
  page.on("request", (r) => goi.push(new URL(r.url()).host));
  await page.goto(`${GOC}/login`, { waitUntil: "networkidle" });
  const rong = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(rong).toBeLessThanOrEqual(375);
  await expect(page.locator("form[action='/api/dang-nhap'] input[name=identifier]")).toHaveCount(1);
  await expect(page.locator("form[action='/api/dang-nhap'] input[name=password]")).toHaveCount(1);
  expect(goi.filter((h) => /sentry|ingest/i.test(h))).toEqual([]);
  const r = await ctx.request.get(`${GOC}/monitoring`, { maxRedirects: 0 });
  expect(r.status()).toBe(404);
  await ctx.close();
});

test("[UAT-DN-02] đăng nhập bằng JavaScript → cookie phiên đúng cờ → refresh giữ phiên → /admin bị chặn → đăng xuất", async ({ browser }, info) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 } });
  const page = await ctx.newPage();
  await page.goto(`${GOC}/login?callbackUrl=%2Fportal`, { waitUntil: "networkidle" });
  await page.fill("input[name=identifier]", EMAIL);
  await page.fill("input[name=password]", MAT_KHAU);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !/\/login/.test(u.pathname), { timeout: 30_000 });
  info.annotations.push({ type: "dich-sau-dang-nhap", description: new URL(page.url()).pathname });
  info.annotations.push({ type: "cookie", description: await coCookiePhienDungCo(ctx) });
  expect(await conPhien(page, new URL(page.url()).pathname)).toBe(true); // refresh giữ phiên
  const resp = await page.goto(`${GOC}/admin`, { waitUntil: "load" });
  expect(!/^\/admin(\/|$)/.test(new URL(page.url()).pathname) || (resp?.status() ?? 0) >= 400, "phụ huynh không vào được /admin").toBe(true);
  await page.goto(`${GOC}/dang-xuat`, { waitUntil: "load" });
  expect(await conPhien(page, "/portal"), "sau đăng xuất /portal đá về /login").toBe(false);
  await ctx.close();
});

test("[UAT-DN-03] đăng nhập POST thuần KHÔNG JavaScript → cookie phiên đúng cờ → giữ phiên", async ({ browser }, info) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${GOC}/login?callbackUrl=%2Fportal`, { waitUntil: "load" });
  await page.fill("input[name=identifier]", EMAIL);
  await page.fill("input[name=password]", MAT_KHAU);
  // Tắt JS ⇒ requestAnimationFrame không chạy ⇒ chờ actionability treo: bấm cưỡng bức.
  await page.click("button[type=submit]", { force: true });
  await page.waitForURL((u) => !/\/login/.test(u.pathname), { timeout: 30_000 });
  info.annotations.push({ type: "dich-sau-dang-nhap", description: new URL(page.url()).pathname });
  info.annotations.push({ type: "cookie", description: await coCookiePhienDungCo(ctx) });
  expect(await conPhien(page, "/portal")).toBe(true);
  await page.goto(`${GOC}/dang-xuat`, { waitUntil: "load" });
  await ctx.close();
});

test("[UAT-DN-04] POST thuần sai mật khẩu: báo lỗi thân thiện, URL không chứa mật khẩu", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${GOC}/login`, { waitUntil: "load" });
  await page.fill("input[name=identifier]", "khong.co.uat@example.invalid");
  await page.fill("input[name=password]", "Sai-mat-khau-uat-1");
  await page.click("button[type=submit]", { force: true });
  await page.waitForURL(/loi=/, { timeout: 30_000 });
  expect(page.url()).not.toContain("Sai-mat-khau");
  await expect(page.locator("body")).toContainText("không đúng");
  await ctx.close();
});

test("[UAT-DN-05] redirect ngoài bị làm sạch; POST khác origin bị chặn và không phát cookie phiên", async ({ playwright }) => {
  const api = await playwright.request.newContext({ baseURL: GOC });
  const ok = await api.post("/api/dang-nhap", {
    form: { identifier: EMAIL, password: MAT_KHAU, callbackUrl: "//evil.example/x" },
    headers: { Origin: GOC, Referer: `${GOC}/login` },
    maxRedirects: 0,
  });
  expect(ok.status()).toBe(303);
  expect(ok.headers()["location"] ?? "").not.toMatch(/evil\.example/);
  await api.dispose();
  const api2 = await playwright.request.newContext({ baseURL: GOC });
  const chan = await api2.post("/api/dang-nhap", {
    form: { identifier: EMAIL, password: MAT_KHAU, callbackUrl: "/portal" },
    headers: { Origin: "https://evil.example" },
    maxRedirects: 0,
  });
  expect(chan.status()).toBe(303);
  expect(chan.headers()["location"] ?? "").toContain("loi=nguon-goc");
  expect((chan.headers()["set-cookie"] ?? "").includes("session-token")).toBe(false);
  const get = await api2.get("/api/dang-nhap", { maxRedirects: 0 });
  expect(get.status()).toBe(405);
  await api2.dispose();
});
