/**
 * [GGD-DISC-RG] [ENG-P09] chỉ soi chuỗi `engine-goc` ngay trong file 'use client'. Một file client import GIÁ TRỊ từ `cham.ts`/`noi-dung-qua.ts`
 * không chứa chuỗi đó nhưng kéo cả khoá chấm vào bundle. Ca này canh đúng đường vòng đó.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const GOC = process.cwd();
function* duyet(d: string): Generator<string> {
  for (const ten of readdirSync(d)) {
    if (ten === "node_modules" || ten.startsWith(".")) continue;
    const p = join(d, ten);
    if (statSync(p).isDirectory()) yield* duyet(p);
    else if (/\.(ts|tsx)$/.test(ten) && !/\.test\./.test(ten)) yield p;
  }
}
const laClient = (nd: string) => /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use client["']/.test(nd);

describe("[GGD-DISC-RG] khoá chấm không vào bundle trình duyệt", () => {
  const client = ["app", "components", "lib"].flatMap((t) => [...duyet(join(GOC, t))]).filter((f) => laClient(readFileSync(f, "utf8")));

  it("[GGD-DISC-RG-01] file 'use client' chỉ `import type` từ lib/disc/ket-qua-cong-khai (trừ module thuần `kieu`)", () => {
    expect(client.length).toBeGreaterThan(20);
    const vi: string[] = [];
    for (const f of client) {
      for (const m of readFileSync(f, "utf8").matchAll(/import\s+(type\s+)?[^;]*?\s+from\s+["']([^"']*ket-qua-cong-khai\/[^"']+)["']/g)) {
        if (!m[1] && !/\/kieu$/.test(m[2]!)) vi.push(`${f} → ${m[2]}`);
      }
    }
    expect(vi).toEqual([]);
  });

  it("[GGD-DISC-RG-02] module chạm engine khai server-only; `kieu.ts` không import gì", () => {
    for (const t of ["cham.ts", "noi-dung-qua.ts"]) {
      expect(readFileSync(join(GOC, "lib/disc/ket-qua-cong-khai", t), "utf8"), t).toMatch(/^import "server-only";\r?$/m);
    }
    expect(readFileSync(join(GOC, "lib/disc/ket-qua-cong-khai/kieu.ts"), "utf8")).not.toMatch(/^import /m);
  });

  it("[GGD-DISC-RG-03] luật chữ theo điểm (client dùng) chỉ `import type`: không kéo theo khoá chấm", () => {
    const nd = readFileSync(join(GOC, "lib/disc/chu-theo-diem.ts"), "utf8");
    expect(nd).toMatch(/^import type /m); // đối chứng: đang đọc đúng tệp có import
    expect(nd).not.toMatch(/^import (?!type )/m);
    expect(nd).not.toMatch(/^export .* from /m);
  });
});
