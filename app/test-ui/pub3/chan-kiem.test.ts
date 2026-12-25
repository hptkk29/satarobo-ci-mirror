// PS-v3 — [PUB3-CK2] mọi trang kiểm dưới app/test-ui/pub3 đóng trên PRODUCTION THẬT độc lập PUB3_KIEM, VÀ chỉ mở khi HOST CỦA REQUEST là host TEST (fail-closed).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ host: null as string | null }));
vi.mock("next/headers", () => ({ headers: async () => ({ get: (k: string) => (k.toLowerCase() === "host" ? h.host : null) }) }));

import { chanKiem, kiemDuocMo } from "./chan-kiem";

const TEST = "test.satarobo.vn";

describe("[PUB3-CK2-01] kiemDuocMo: PROD / TEST × host", () => {
  it("[PUB3-CK2-01a] PRODUCTION THẬT luôn đóng, kể cả PUB3_KIEM=1 và host test", () => {
    expect(kiemDuocMo({ VERCEL_ENV: "production", NODE_ENV: "production" }, TEST)).toBe(false);
    expect(kiemDuocMo({ VERCEL_ENV: "production", NODE_ENV: "production", PUB3_KIEM: "1" }, TEST)).toBe(false);
    expect(kiemDuocMo({ NODE_ENV: "production", PUB3_KIEM: "1" }, TEST)).toBe(false); // không VERCEL_ENV, không CI ⇒ coi là production
  });
  it("[PUB3-CK2-01b] bản TEST / CI: cần ĐỦ PUB3_KIEM=1 VÀ host test", () => {
    expect(kiemDuocMo({ VERCEL_ENV: "test", NODE_ENV: "production" }, TEST)).toBe(false); // thiếu PUB3_KIEM
    expect(kiemDuocMo({ VERCEL_ENV: "test", NODE_ENV: "production", PUB3_KIEM: "1" }, TEST)).toBe(true);
    expect(kiemDuocMo({ NODE_ENV: "production", CI: "1", PUB3_KIEM: "1" }, TEST)).toBe(true);
    expect(kiemDuocMo({ VERCEL_ENV: "test", NODE_ENV: "production", PUB3_KIEM: "true" }, TEST)).toBe(false); // chỉ đúng "1"
  });
  it("[PUB3-CK2-01c] PROD cấu hình NHẦM (VERCEL_ENV=test / CI=1 + PUB3_KIEM=1) nhưng host là host PROD / thiếu host ⇒ ĐÓNG", () => {
    for (const env of [
      { VERCEL_ENV: "test", NODE_ENV: "production", PUB3_KIEM: "1" },
      { NODE_ENV: "production", CI: "1", PUB3_KIEM: "1" },
    ]) {
      for (const host of ["satarobo.vn", "www.satarobo.vn", "admin.satarobo.vn", "localhost:3000", "", null, undefined]) expect(kiemDuocMo(env, host), `${JSON.stringify(env)} @ ${String(host)}`).toBe(false);
    }
  });
  it("[PUB3-CK2-01d] dev (NODE_ENV khác production): mở, không cần host", () => {
    expect(kiemDuocMo({ NODE_ENV: "development" }, "localhost:3000")).toBe(true);
    expect(kiemDuocMo({ NODE_ENV: "development" }, null)).toBe(true);
    expect(kiemDuocMo({ NODE_ENV: "test" })).toBe(true);
  });
});

describe("[PUB3-CK2-03] chanKiem(): đọc host của request", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    h.host = null;
  });
  const dat = (host: string | null) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "test");
    vi.stubEnv("PUB3_KIEM", "1");
    h.host = host;
  };
  it("[PUB3-CK2-03a] đủ cờ + host test ⇒ mở (không ném)", async () => {
    dat(TEST);
    await expect(chanKiem()).resolves.toBeUndefined();
  });
  it("[PUB3-CK2-03b] đủ cờ + host prod / thiếu host ⇒ 404 (ném)", async () => {
    for (const host of ["satarobo.vn", "www.satarobo.vn", null]) {
      dat(host);
      await expect(chanKiem()).rejects.toThrow();
    }
  });
  it("[PUB3-CK2-03c] production thật + host test + PUB3_KIEM=1 ⇒ 404", async () => {
    dat(TEST);
    vi.stubEnv("VERCEL_ENV", "production");
    await expect(chanKiem()).rejects.toThrow();
  });
});

describe("[PUB3-CK2-02] mọi page.tsx dưới app/test-ui/pub3 đều `await chanKiem()`, không tự kiểm env", () => {
  const GOC = resolve(process.cwd(), "app/test-ui/pub3");
  const tep = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? tep(join(d, n)) : [join(d, n)]));
  const trang = tep(GOC).filter((f) => /[\\/]page\.tsx$/.test(f));
  const boChuThich = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  it("[PUB3-CK2-02a] quét đủ trang (không quét rỗng) và mỗi trang `await chanKiem()`", () => {
    expect(trang.length).toBeGreaterThanOrEqual(2);
    const loi = trang.filter((f) => !/\bawait\s+chanKiem\(\)/.test(boChuThich(readFileSync(f, "utf8")))).map((f) => relative(process.cwd(), f).replace(/\\/g, "/"));
    expect(loi).toEqual([]);
  });
  it("[PUB3-CK2-02b] không trang nào tự kiểm NODE_ENV / PUB3_KIEM (một cổng duy nhất)", () => {
    const loi = trang.filter((f) => /process\.env\.(NODE_ENV|PUB3_KIEM)/.test(boChuThich(readFileSync(f, "utf8")))).map((f) => relative(process.cwd(), f).replace(/\\/g, "/"));
    expect(loi).toEqual([]);
  });
});
