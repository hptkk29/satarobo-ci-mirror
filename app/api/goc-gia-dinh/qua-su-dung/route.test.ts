// @vitest-environment node
/** [GGD-DUNG-CK] qua-su-dung theo đúng lựa chọn cookie phân tích — không cần Postgres (câu ghi được giả). Phép ghi thật: `tests/disc-db/goc-gia-dinh-dung-qua.test.ts`. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ ghi: vi.fn(async (..._a: unknown[]) => 1) }));
vi.mock("@/lib/db", () => ({ db: { $executeRaw: m.ghi } }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true, remaining: 1, resetAt: 0 }) }));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ timMonChoNguoiDaNhan: async () => ({ id: "robot-giay" }) }));

import { CONSENT_COOKIE_NAME } from "@/lib/cookie-consent";
import { kyTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { khoaMay } from "@/lib/goc-gia-dinh/server/may-an-danh";
import { POST } from "./route";

const KHOA = "k".repeat(48);
const MAY = "b".repeat(32);
const LUOT = "c".repeat(32);
const ck = (analytics: boolean) => `${CONSENT_COOKIE_NAME}=${encodeURIComponent(JSON.stringify({ necessary: true, analytics, marketing: false }))}`;
const goi = (cookie: string, luot?: string) =>
  POST(
    new Request("http://localhost/api/goc-gia-dinh/qua-su-dung", {
      method: "POST",
      body: JSON.stringify({ nguon: "tu-sach", mon: "robot-giay", muc: "mo", luot }),
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", cookie: `sr_qua=${kyTheQua({ boQua: ["tu-sach"], bayGio: new Date(), khoa: KHOA })}; ${cookie}` },
    }),
  );
/** Tham số của câu INSERT: [chuỗi mẫu, id, deviceKey, …]. */
const khoaDaGhi = () => m.ghi.mock.calls.map((c) => c[2]);

const env0 = { ...process.env };
beforeEach(() => {
  Object.assign(process.env, { GOC_GIA_DINH_V2_ENABLED: "true", TU_SACH_ENABLED: "true", NEXTAUTH_SECRET: KHOA });
  m.ghi.mockClear();
});
afterEach(() => {
  process.env = { ...env0 };
});

describe("[GGD-DUNG-CK]", () => {
  it("[DCK-01] TỪ CHỐI ⇒ 204, không ghi, không cookie, dù gửi kèm mã tạm lẫn cookie máy cũ", async () => {
    const r = await goi(`${ck(false)}; sr_ggd_tb=${MAY}`, LUOT);
    expect([r.status, r.headers.get("set-cookie")]).toEqual([204, null]);
    expect(m.ghi).not.toHaveBeenCalled();
  });

  it("[DCK-02] CHƯA CHỌN ⇒ ghi theo mã tạm, không đặt cookie, không dùng cookie máy cũ; thiếu mã tạm ⇒ không ghi; mã sai dạng ⇒ 400", async () => {
    const r = await goi(`sr_ggd_tb=${MAY}`, LUOT);
    expect([r.status, r.headers.get("set-cookie")]).toEqual([204, null]);
    // Gửi chính mã của máy thật làm mã tạm cũng không trùng được khoá máy đó.
    await goi("", MAY);
    expect(khoaDaGhi()).toHaveLength(2);
    expect(khoaDaGhi()).not.toContain(khoaMay(MAY, KHOA));
    expect(JSON.stringify(m.ghi.mock.calls)).not.toMatch(new RegExp(`${MAY}|${LUOT}`));
    m.ghi.mockClear();
    expect((await goi(`sr_ggd_tb=${MAY}`)).status).toBe(204);
    expect((await goi("", "0905123456")).status).toBe(400);
    expect(m.ghi).not.toHaveBeenCalled();
  });

  it("[DCK-03] ĐỒNG Ý ⇒ khoá theo cookie máy, bỏ qua mã tạm, không đặt lại cookie; máy mới ⇒ đặt cookie 90 ngày", async () => {
    const cu = await goi(`${ck(true)}; sr_ggd_tb=${MAY}`, LUOT);
    expect(cu.headers.get("set-cookie")).toBeNull();
    expect(khoaDaGhi()).toEqual([khoaMay(MAY, KHOA)]);
    const moi = await goi(ck(true), LUOT);
    expect(moi.headers.get("set-cookie")).toMatch(new RegExp(`sr_ggd_tb=[0-9a-f]{32};.*Max-Age=${90 * 24 * 3600}`));
  });
});
