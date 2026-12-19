/**
 * LƯỚI TĨNH [NEWS-S4] — không đường nào GHI bảng `News` ngoài `lib/news/**`.
 *
 * Vì sao: bước duyệt chỉ có nghĩa khi MỌI đường ghi `status`/`isPublished` đi qua `lib/news/service.ts`
 * (máy trạng thái + phiên bản + audit). Lỗ cũ (S-4): `/admin/news` ghi thẳng `isPublished`, đi vòng duyệt.
 * Một `db.news.update(...)` mới ở chỗ khác — kể cả Agent API ở C2 — là ĐỎ ở đây. Không đọc DB.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";

const GOC = resolve(process.cwd());
const THU_MUC = ["app", "lib", "components", "scripts"];
const DUOC_PHEP = `lib${sep}news${sep}`;

function duyet(dir: string, ra: string[]): void {
  let ten: string[];
  try {
    ten = readdirSync(dir);
  } catch {
    return;
  }
  for (const t of ten) {
    const p = join(dir, t);
    if (statSync(p).isDirectory()) {
      if (t === "node_modules" || t === ".next") continue;
      duyet(p, ra);
    } else if (/\.(ts|tsx|mjs|cjs|js)$/.test(t) && !/\.(test|spec)\.(ts|tsx)$/.test(t)) ra.push(p);
  }
}

const boChuThich = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");

/** `.news.create(`, `.news.updateMany(`, `tx.news.upsert(`… — mọi phép GHI của delegate `news`. */
const GHI_DELEGATE = /\.news\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\s*\(/;
/** SQL thô ghi bảng News. */
const GHI_SQL = /(UPDATE|INSERT\s+INTO|DELETE\s+FROM)\s+"?News"?\b/i;

describe("[NEWS-S4] chỉ lib/news/** được ghi bảng News", () => {
  const tep: string[] = [];
  for (const d of THU_MUC) duyet(join(GOC, d), tep);

  it("lưới quét được tệp (không quét rỗng)", () => {
    expect(tep.length).toBeGreaterThan(500);
  });

  it("không tệp nào ngoài lib/news/** ghi News", () => {
    const vi: string[] = [];
    for (const p of tep) {
      const rel = relative(GOC, p);
      if (rel.startsWith(DUOC_PHEP)) continue;
      const ma = boChuThich(readFileSync(p, "utf8"));
      if (GHI_DELEGATE.test(ma) || GHI_SQL.test(ma)) vi.push(rel);
    }
    expect(vi, "Ghi News phải đi qua lib/news/service.ts").toEqual([]);
  });

  it("bắt đúng mẫu (kiểm chính lưới)", () => {
    expect(GHI_DELEGATE.test("await tx.news.update({ where })")).toBe(true);
    expect(GHI_DELEGATE.test("sdb.news.findMany({})")).toBe(false);
    expect(GHI_SQL.test('UPDATE "News" SET "isPublished" = true')).toBe(true);
  });
});
