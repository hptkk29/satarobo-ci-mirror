// PS-v3 N-2 — ngữ cảnh site là hằng phía server; mọi tệp lib/public-site đều chặn client.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { layNguCanhSite } from "./site";

describe("[PUB3-SITE-01] layNguCanhSite", () => {
  it("[PUB3-SITE-01a] trả đúng hằng, đóng băng, không nhận đối số", () => {
    expect(layNguCanhSite()).toStrictEqual({ siteKey: "satarobo" });
    expect(Object.isFrozen(layNguCanhSite())).toBe(true);
    expect(layNguCanhSite).toHaveLength(0);
  });
});

describe("[PUB3-SITE-02] ranh giới bundle (ADR-PS-02 §3.2 dòng 8)", () => {
  const dir = resolve(process.cwd(), "lib/public-site");
  const tep = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

  it("[PUB3-SITE-02a] có đủ năm tệp nền", () => {
    expect(tep).toEqual(expect.arrayContaining(["cutover.ts", "kieu.ts", "revalidate.ts", "site.ts", "tokens.ts"]));
  });

  it.each(tep)("[PUB3-SITE-02b] %s mở đầu bằng import «server-only», không import component", (f) => {
    const nguon = readFileSync(resolve(dir, f), "utf8");
    expect(nguon.split(/\r?\n/)[0]).toBe('import "server-only";');
    expect(nguon).not.toMatch(/from\s+["'](@\/|(\.\.\/)+)components\//);
  });
});
