// @vitest-environment node
/**
 * [HOCON-LUOI-*] Lưới tĩnh cho nhánh `/portal/hoc-online/**` (W8): mã mới KHÔNG được
 *  · nhận/ghép `studentId` (danh tính chỉ từ phiên qua `lib/portal/hoc-online.ts`),
 *  · import `@/lib/db` trần (AUTH-01 — portal dùng `portalDb`),
 *  · đụng khoá media / vé media / đề thi (`mediaRef`, `ve-media`, `capVeMedia`, `assessmentId`, `contentJson`),
 *  · chứa `dangerouslySetInnerHTML`.
 * Bỏ chú thích trước khi quét (dòng giải thích không được «tự khớp» mẫu — bài học luật 11).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const GOC = resolve(process.cwd(), "app/(portal)/portal/hoc-online");
const boChuThich = (s: string) =>
  s
    .split(/\r?\n/)
    .filter((d) => !/^\s*\/\//.test(d))
    .join("\n")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(\s)\/\/.*$/gm, "$1");

function tep(dir: string): string[] {
  const ra: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) ra.push(...tep(p));
    else if (/\.(ts|tsx)$/.test(n) && !/\.test\./.test(n)) ra.push(p);
  }
  return ra;
}
const NGUON = tep(GOC);
const DOC = NGUON.map((f) => [f, boChuThich(readFileSync(f, "utf8"))] as const);

describe("[HOCON-LUOI-01] nhánh hoc-online", () => {
  it("quét được tệp (chốt chặn: lưới không rỗng)", () => {
    expect(NGUON.length).toBeGreaterThanOrEqual(6);
  });
  for (const [ten, mau] of [
    ["không dùng `studentId` (danh tính chỉ từ phiên)", /studentId/],
    ["không import `@/lib/db` trần", /from\s+["']@\/lib\/db["']/],
    ["không đụng khoá media / vé media", /mediaRef|ve-media|capVeMedia|kiemVeMedia|coverImageKey/],
    ["không đụng đề thi", /assessmentId|contentJson/],
    ["không `dangerouslySetInnerHTML`", /dangerouslySetInnerHTML/],
  ] as const) {
    it(ten, () => {
      const loi = DOC.filter(([, s]) => mau.test(s)).map(([f]) => f.replace(GOC, "hoc-online"));
      expect(loi).toEqual([]);
    });
  }
});
