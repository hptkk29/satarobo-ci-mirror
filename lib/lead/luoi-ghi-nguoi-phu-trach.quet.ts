/**
 * Bộ quét DÙNG CHUNG của lưới [GGD-LUOI-*] (không phải test). Hai tệp test dùng nó: cây `app/` · `lib/` · `components/` (chạy cả ở CI
 * gương) và cây `scripts/` (chỉ CI private vì `scripts/` không lên gương nguyên thư mục).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const GOC = process.cwd();

export const doc = (p: string) => readFileSync(resolve(GOC, p), "utf-8");

export function tep(thuMuc: string): string[] {
  return readdirSync(resolve(GOC, thuMuc)).flatMap((f) => {
    const p = `${thuMuc}/${f}`;
    if (statSync(join(GOC, p)).isDirectory()) return p === "lib/uat" ? [] : tep(p);
    return /\.(ts|tsx|mjs)$/.test(f) && !/\.(test|spec)\./.test(f) ? [p] : [];
  });
}

export function dem(ma: string): { neuRo: number; traiDoiTuong: number; sqlTho: number } {
  const ra = { neuRo: 0, traiDoiTuong: 0, sqlTho: [...ma.matchAll(/(UPDATE|INSERT INTO)\s+"Lead"\s[\s\S]{0,200}?"assignedToId"/g)].length };
  for (const m of ma.matchAll(/\.\s*lead\s*\.\s*(create|createMany|update|updateMany|upsert)\s*\(/g)) {
    let i = m.index + m[0].length;
    const dau = i;
    for (let sau = 1; i < ma.length && sau > 0; i += 1) {
      if (ma[i] === "(") sau += 1;
      else if (ma[i] === ")") sau -= 1;
    }
    const than = ma.slice(dau, i);
    if (/assignedToId|assignmentWrite|assignedTo\s*:\s*\{/.test(than)) ra.neuRo += 1;
    else if (/\bdata\s*:\s*[a-zA-Z_]\w*\s*[,}\r\n]|\bdata\s*[,}]|\.\.\.[a-zA-Z]/.test(than)) ra.traiDoiTuong += 1;
  }
  return ra;
}

/** Quét một tập thư mục: tệp nào ghi người phụ trách (nêu rõ / trải đối tượng) và tệp nào có SQL thô đặt người phụ trách. */
export function quet(thuMuc: readonly string[]): { that: Record<string, { neuRo: number; traiDoiTuong: number }>; sqlTho: string[] } {
  const that: Record<string, { neuRo: number; traiDoiTuong: number }> = {};
  const sqlTho: string[] = [];
  for (const p of thuMuc.flatMap(tep)) {
    const d = dem(doc(p));
    if (d.neuRo || d.traiDoiTuong) that[p] = { neuRo: d.neuRo, traiDoiTuong: d.traiDoiTuong };
    if (d.sqlTho) sqlTho.push(p);
  }
  return { that, sqlTho };
}
