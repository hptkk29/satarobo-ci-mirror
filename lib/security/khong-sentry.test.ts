/**
 * [SEN-OFF] Sentry TẮT HOÀN TOÀN tại nguồn (P0 30/11/2026, Owner chốt 03/12).
 * Lưới ghim: không mã nguồn nào nạp SDK, không cấu hình khởi tạo, không tunnel/rewrite ingest, không DSN trong mã trình duyệt.
 * Bật lại Sentry = quyết định của Owner, phải sửa test này có lý do (không phải cách để qua lưới).
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const GOC = process.cwd();
const BO_QUA = new Set(["node_modules", ".next", ".git", "docs", "Document", "coverage", "playwright-report", "test-results", "bao-cao-ci"]);

function duyet(dir: string, ra: string[] = []): string[] {
  for (const ten of readdirSync(dir)) {
    if (BO_QUA.has(ten)) continue;
    const p = join(dir, ten);
    const st = statSync(p);
    if (st.isDirectory()) duyet(p, ra);
    else if (/\.(ts|tsx|mts|cts|js|mjs|cjs)$/.test(ten)) ra.push(relative(GOC, p).replace(/\\/g, "/"));
  }
  return ra;
}
const doc = (p: string) => readFileSync(join(GOC, p), "utf8").replace(/\r/g, "");
const boChuThich = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

describe("[SEN-OFF] Sentry tắt hoàn toàn tại nguồn", () => {
  const tep = duyet(GOC).filter((p) => !p.endsWith(".test.ts") && !p.endsWith(".test.tsx") && !p.startsWith("tests/") && !p.startsWith("scripts/"));

  it("[SEN-OFF-01] không có tệp cấu hình Sentry", () => {
    for (const t of ["sentry.server.config.ts", "sentry.edge.config.ts", "sentry.client.config.ts"]) expect(existsSync(join(GOC, t)), t).toBe(false);
  });

  it("[SEN-OFF-02] không mã nguồn nào (ngoài test/script) nạp @sentry hoặc gọi Sentry.init/withSentryConfig/captureRequestError", () => {
    expect(tep.length, "quét được mã nguồn (không quét rỗng)").toBeGreaterThan(200);
    const vi: string[] = [];
    for (const p of tep) {
      const s = boChuThich(doc(p));
      if (/@sentry\//.test(s) || /\bSentry\.init\s*\(/.test(s) || /withSentryConfig/.test(s) || /captureRequestError/.test(s)) vi.push(p);
    }
    expect(vi).toEqual([]);
  });

  it("[SEN-OFF-03] không còn đọc DSN: không NEXT_PUBLIC_SENTRY_DSN / SENTRY_DSN trong mã (DSN không thể vào bundle trình duyệt)", () => {
    const vi: string[] = [];
    for (const p of tep) if (/SENTRY_DSN/.test(boChuThich(doc(p)))) vi.push(p);
    expect(vi).toEqual([]);
  });

  it("[SEN-OFF-04] next.config.ts không còn tunnel /monitoring, sourcemap upload, rewrite ingest; instrumentation không nạp Sentry", () => {
    const nc = boChuThich(doc("next.config.ts"));
    expect(nc).not.toMatch(/tunnelRoute|monitoring|sentry/i);
    expect(nc).toMatch(/export default nextConfig;/);
    const ins = boChuThich(doc("instrumentation.ts"));
    expect(ins).not.toMatch(/sentry|onRequestError/i);
    const cli = boChuThich(doc("instrumentation-client.ts"));
    expect(cli).not.toMatch(/sentry|replay|dsn/i);
    expect(cli).toMatch(/giuTokenXemSom\(\);/);
  });

  it("[SEN-OFF-05] ĐỐI CHỨNG: bộ dò bắt được mã có Sentry (không xanh vì dò rỗng)", () => {
    const mau = 'import * as Sentry from "@sentry/nextjs";\nSentry.init({ dsn: process.env.NEXT_PUBLIC_SENTRY_DSN });\nexport default withSentryConfig(a);';
    expect(/@sentry\//.test(mau) && /\bSentry\.init\s*\(/.test(mau) && /withSentryConfig/.test(mau) && /SENTRY_DSN/.test(mau)).toBe(true);
  });
});
