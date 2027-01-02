// @vitest-environment node
/** [GGD-PHEU-CK] Phễu theo đúng lựa chọn cookie phân tích — không cần Postgres. Phép ghi thật: `tests/disc-db/goc-gia-dinh-pheu.test.ts`. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ ghi: vi.fn(async (_p: { deviceKey: string; persistent: boolean }) => undefined) }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true, remaining: 1, resetAt: 0 }) }));
vi.mock("@/lib/goc-gia-dinh/server/su-kien-may-chu", () => ({ ghiVaoPheu: m.ghi }));

import { CONSENT_COOKIE_NAME } from "@/lib/cookie-consent";
import { khoaMay } from "@/lib/goc-gia-dinh/server/may-an-danh";
import { POST } from "./route";

const KHOA = "k".repeat(48);
const MAY = "b".repeat(32);
const LUOT = "c".repeat(32);
const ck = (analytics: boolean) => `${CONSENT_COOKIE_NAME}=${encodeURIComponent(JSON.stringify({ necessary: true, analytics, marketing: false }))}`;
const goi = (cookie: string, luot?: string) =>
  POST(
    new Request("http://localhost/api/goc-gia-dinh/su-kien", {
      method: "POST",
      body: JSON.stringify({ luot, ds: [{ ten: "gift_hub_view", tinhNang: "chung" }] }),
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", cookie },
    }),
  );
const daGhi = () => m.ghi.mock.calls.map(([p]) => [p.deviceKey, p.persistent]);

const env0 = { ...process.env };
beforeEach(() => {
  Object.assign(process.env, { GOC_GIA_DINH_V2_ENABLED: "true", NEXTAUTH_SECRET: KHOA });
  m.ghi.mockClear();
});
afterEach(() => {
  process.env = { ...env0 };
});

it("[PCK-01] TỪ CHỐI ⇒ 204, không ghi, không cookie", async () => {
  const r = await goi(`${ck(false)}; sr_ggd_tb=${MAY}`, LUOT);
  expect([r.status, r.headers.get("set-cookie"), daGhi()]).toEqual([204, null, []]);
});

it("[PCK-02] CHƯA CHỌN ⇒ khoá tạm, không cookie; thiếu mã tạm ⇒ không ghi", async () => {
  const r = await goi(`sr_ggd_tb=${MAY}`, LUOT);
  expect([r.status, r.headers.get("set-cookie")]).toEqual([204, null]);
  await goi(`sr_ggd_tb=${MAY}`);
  expect(daGhi()).toEqual([[expect.stringMatching(/^[0-9a-f]{32}$/), false]]);
  expect(daGhi()[0]![0]).not.toBe(khoaMay(MAY, KHOA));
});

it("[PCK-03] ĐỒNG Ý ⇒ khoá cookie máy, bỏ qua mã tạm; máy mới ⇒ đặt cookie", async () => {
  expect((await goi(`${ck(true)}; sr_ggd_tb=${MAY}`, LUOT)).headers.get("set-cookie")).toBeNull();
  expect(daGhi()).toEqual([[khoaMay(MAY, KHOA), true]]);
  expect((await goi(ck(true), LUOT)).headers.get("set-cookie")).toMatch(/sr_ggd_tb=[0-9a-f]{32};/);
});
