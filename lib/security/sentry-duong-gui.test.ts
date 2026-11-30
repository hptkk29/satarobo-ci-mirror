/**
 * ĐƯỜNG GỬI Sentry (sự cố P0 30/11/2026):
 *   · tab mở TỪ TRƯỚC deploy còn chạy bundle cũ (Replay bật, không lọc) và gửi vào `/monitoring` ⇒ đường đó là NGÕ CỤT:
 *     không rewrite, không chuyển hướng. Bundle mới gửi `/monitoring-v2`.
 *   · server/edge CHỈ đọc `SENTRY_DSN`. Trước đây dự phòng sang `NEXT_PUBLIC_SENTRY_DSN` — giá trị bị nhúng lúc build vào
 *     cả bundle server, nên XOÁ biến lúc chạy không tắt được gì.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { decideRoute, isInfraPath } from "../auth/route-policy";

const DUONG_CU = ["/monitoring", "/monitoring/"];
const DUONG_MOI = ["/monitoring-v2", "/monitoring-v2/"];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.doUnmock("@sentry/nextjs");
  vi.resetModules();
});

describe("[SDG-A] next.config: tunnel đã đổi đường", () => {
  it("[SDG-01] rewrite tunnel chỉ ở /monitoring-v2; KHÔNG rewrite nào khớp /monitoring cũ", async () => {
    const cauHinh = (await import("../../next.config")).default as { rewrites?: () => Promise<unknown> };
    const kq = (await cauHinh.rewrites?.()) as unknown;
    const ds = (Array.isArray(kq) ? kq : Object.values((kq ?? {}) as Record<string, unknown[]>).flat()) as { source: string; destination: string }[];
    const tunnel = ds.filter((r) => /sentry\.io/.test(r.destination));
    expect(tunnel.map((r) => r.source)).toEqual(["/monitoring-v2(/?)", "/monitoring-v2(/?)"]);
    expect(ds.filter((r) => /^\/monitoring(?![-\w])/.test(r.source))).toEqual([]);
  }, 120_000);
});

describe("[SDG-B] proxy: cả hai đường đi thẳng, không bao giờ chuyển hướng", () => {
  const MOI_HOST = ["public", "admin", "portal", "teacher", "elearning", "vercel", "unknown", "local"] as const;

  it("[SDG-02] mọi host, chưa đăng nhập: /monitoring (để ra 404) và /monitoring-v2 (để vào rewrite) đều là `next`", () => {
    const sai: string[] = [];
    for (const p of [...DUONG_CU, ...DUONG_MOI]) {
      if (!isInfraPath(p)) sai.push(`${p}: không phải infra`);
      for (const hostKind of MOI_HOST) {
        const q = decideRoute({ hostKind: hostKind as never, pathname: p, role: null, sessionValid: false });
        if (q.type !== "next") sai.push(`${hostKind} ${p}: ${q.type}`);
      }
    }
    expect(sai).toEqual([]);
  });
});

describe("[SDG-C] server/edge chỉ đọc SENTRY_DSN", () => {
  async function nap(tep: "sentry.server.config" | "sentry.edge.config", env: { SENTRY_DSN?: string }) {
    vi.resetModules();
    const init = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ init, getClient: () => undefined, httpIntegration: () => ({}), requestDataIntegration: () => ({}) }));
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://khoacongkhai@o1.ingest.sentry.io/2");
    vi.stubEnv("SENTRY_DSN", env.SENTRY_DSN);
    if (tep === "sentry.server.config") await import("../../sentry.server.config");
    else await import("../../sentry.edge.config");
    return init;
  }

  it.each(["sentry.server.config", "sentry.edge.config"] as const)(
    "[SDG-03] %s: vắng hoặc rỗng SENTRY_DSN ⇒ KHÔNG init dù DSN công khai đang có; có SENTRY_DSN ⇒ init đúng DSN đó",
    async (tep) => {
      expect((await nap(tep, {})).mock.calls.length, "vắng biến").toBe(0);
      expect((await nap(tep, { SENTRY_DSN: "" })).mock.calls.length, "biến rỗng").toBe(0);
      const co = await nap(tep, { SENTRY_DSN: "https://khoaserver@o1.ingest.sentry.io/3" });
      expect(co.mock.calls.map((c) => (c[0] as { dsn: string }).dsn)).toEqual(["https://khoaserver@o1.ingest.sentry.io/3"]);
    },
    120_000,
  );
});
