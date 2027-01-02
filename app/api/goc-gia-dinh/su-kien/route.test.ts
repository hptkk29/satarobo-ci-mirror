// @vitest-environment node
/** [GGD-PHEU-CK] Phễu theo đúng lựa chọn cookie phân tích — không cần Postgres. Phép ghi thật: `tests/disc-db/goc-gia-dinh-pheu.test.ts`. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ ghi: vi.fn(async (_p: { deviceKey: string }) => undefined) }));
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
const daGhi = () => m.ghi.mock.calls.map(([p]) => p.deviceKey);

const env0 = { ...process.env };
beforeEach(() => {
  Object.assign(process.env, { GOC_GIA_DINH_V2_ENABLED: "true", NEXTAUTH_SECRET: KHOA });
  m.ghi.mockClear();
});
afterEach(() => {
  process.env = { ...env0 };
});

it("[PCK-01] CHƯA CHỌN hoặc TỪ CHỐI ⇒ 204, không ghi, không cookie, kể cả khi trang cũ còn gửi mã tạm và máy còn cookie máy", async () => {
  for (const c of ["", `sr_ggd_tb=${MAY}`, `${ck(false)}; sr_ggd_tb=${MAY}`]) {
    const r = await goi(c, LUOT);
    expect([r.status, r.headers.get("set-cookie"), daGhi()]).toEqual([204, null, []]);
  }
});

it("[PCK-03] ĐỒNG Ý ⇒ khoá cookie máy; máy mới ⇒ đặt cookie", async () => {
  expect((await goi(`${ck(true)}; sr_ggd_tb=${MAY}`, LUOT)).headers.get("set-cookie")).toBeNull();
  expect(daGhi()).toEqual([khoaMay(MAY, KHOA)]);
  expect((await goi(ck(true))).headers.get("set-cookie")).toMatch(/sr_ggd_tb=[0-9a-f]{32};/);
});
