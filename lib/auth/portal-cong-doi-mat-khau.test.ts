// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

/**
 * [FA-W5-GATE] LƯỚI QUÉT TỆP — mọi điểm vào của cổng PH (app/(portal)/** và app/api/portal/**) PHẢI đi qua một cổng
 * «PH còn bị buộc đổi mật khẩu» (tầng 2, đọc DB). Proxy chỉ là đường nhanh theo claim JWT và KHÔNG chặn được Server Action gọi bằng id
 * ⇒ thêm điểm vào mới mà quên cổng ⇒ test này ĐỎ. Whitelist chỉ cho tệp có LÝ DO ghi rõ.
 *
 * Ba luật (đều trên mã đã bỏ chú thích + câu lệnh import — phải có LỜI GỌI cổng thật):
 *  1. tệp có `auth(` ⇒ có ≥ 1 token cổng;
 *  2. tệp có `auth(` ⇒ số lời gọi cổng ≥ số `auth(` (tệp nhiều action không được «một cổng che cả tệp»);
 *  3. MỌI `route.ts` và MỌI tệp `"use server"` ⇒ có ≥ 1 token cổng, kể cả khi không gọi `auth(` trực tiếp (đi qua helper khác).
 */
const GOC = resolve(__dirname, "../..");
const THU_MUC = ["app/(portal)", "app/api/portal"];

/** Token cổng: hoặc gọi thẳng cổng DB, hoặc gọi helper đã bọc cổng (xem `lib/portal/session.ts`, `phien-mien-phi.ts`, `phien-disc.ts`). */
const TOKEN_CONG = /\b(getPortalContext|requireActiveStudent|assertOwnsStudent|docPhienMienPhi|yeuCauPhienMienPhi|docPhienDisc|yeuCauPhienDisc|yeuCauDaDoiMatKhau|docPhaiDoiMatKhau)\b/g;

/** Ngoại lệ có lý do. KHÔNG thêm tệp vào đây để «cho xanh». */
const NGOAI_LE: Record<string, string> = {};

function duyet(dir: string, ra: string[]): void {
  for (const ten of readdirSync(dir)) {
    const p = join(dir, ten);
    if (statSync(p).isDirectory()) duyet(p, ra);
    else if (/\.(ts|tsx)$/.test(ten) && !/\.(test|spec)\.(ts|tsx)$/.test(ten)) ra.push(p);
  }
}

/** Bỏ chú thích khối + dòng + câu lệnh import để token/`auth(` nằm trong lời giải thích hoặc chỉ-import không được tính. */
function boChuThich(s: string): string {
  return s
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1")
    .replace(/^import\s[\s\S]*?\sfrom\s+["'][^"']+["'];?/gm, ""); // dòng import KHÔNG tính: phải có LỜI GỌI cổng thật
}

const demCong = (ma: string) => (ma.match(TOKEN_CONG) ?? []).length;
const demAuth = (ma: string) => (ma.match(/\bauth\(/g) ?? []).length;
const laUseServer = (tho: string) => /^\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*["']use server["']/.test(tho);

/** Trả danh sách vi phạm theo từng luật cho MỘT tệp (thuần, dùng cho cả mẫu giả). */
export function viPhamCuaTep(tho: string, laRoute: boolean): string[] {
  const ma = boChuThich(tho);
  const a = demAuth(ma);
  const g = demCong(ma);
  const loi: string[] = [];
  if (a > 0 && g === 0) loi.push("L1: có auth( nhưng không có cổng");
  if (a > 0 && g < a) loi.push(`L2: ${a} lần auth( nhưng chỉ ${g} lời gọi cổng`);
  if ((laRoute || laUseServer(tho)) && g === 0) loi.push("L3: route/use-server không có cổng");
  return loi;
}

export function quetTep(): { tong: number; coAuth: number; viPham: string[] } {
  const tep: string[] = [];
  for (const d of THU_MUC) duyet(join(GOC, d), tep);
  const viPham: string[] = [];
  let coAuth = 0;
  for (const f of tep) {
    const tho = readFileSync(f, "utf8");
    if (demAuth(boChuThich(tho)) > 0) coAuth++;
    const rel = relative(GOC, f).replace(/\\/g, "/");
    if (rel in NGOAI_LE) continue;
    const loi = viPhamCuaTep(tho, /(^|\/)route\.tsx?$/.test(rel));
    for (const l of loi) viPham.push(`${rel} — ${l}`);
  }
  return { tong: tep.length, coAuth, viPham };
}

describe("[FA-W5-GATE] mọi điểm vào cổng PH có cổng đổi mật khẩu", () => {
  it("không còn tệp nào vi phạm L1/L2/L3", () => {
    const r = quetTep();
    expect(r.coAuth).toBeGreaterThan(20); // lưới còn «thấy» các điểm vào (không rỗng vì đổi đường dẫn)
    expect(r.viPham, `Vi phạm:\n${r.viPham.join("\n")}`).toEqual([]);
  });

  it("các helper dùng chung và điểm vào lối-lách đã biết CÓ lời gọi cổng", () => {
    const doc = (rel: string) => boChuThich(readFileSync(join(GOC, rel), "utf8"));
    for (const rel of [
      "app/api/portal/upload-url/route.ts",
      "app/api/portal/anh-dai-dien/route.ts",
      "app/(portal)/portal/ho-so/actions.ts",
      "app/(portal)/portal/hoc-phi/actions.ts",
      "app/(portal)/portal/quy-dinh/actions.ts",
      "app/(portal)/portal/tin-nhan/actions.ts",
      "app/(portal)/portal/gioi-thieu/_actions.ts",
      "lib/portal/phien-mien-phi.ts",
      "lib/portal/session.ts",
    ]) {
      expect(demCong(doc(rel)), rel).toBeGreaterThan(0);
    }
  });

  it("assertOwnsStudent (nền của các action chỉ dựa vào nó) tự có cổng DB", () => {
    const ma = boChuThich(readFileSync(join(GOC, "lib/portal/session.ts"), "utf8"));
    const i = ma.indexOf("export async function assertOwnsStudent");
    expect(i).toBeGreaterThan(0);
    const than = ma.slice(i, ma.indexOf("\n}\n", i));
    expect(than).toMatch(/docPhaiDoiMatKhau\(/);
  });

  it("bộ quét thật sự BẮT tệp thiếu cổng (mẫu giả, không ghi đĩa)", () => {
    expect(viPhamCuaTep("const s = await auth();\nreturn s;", false)).toHaveLength(2); // L1 + L2
    expect(viPhamCuaTep("// getPortalContext ở đây chỉ là chú thích\nconst s = await auth();", false).length).toBeGreaterThan(0);
    expect(viPhamCuaTep('import { yeuCauDaDoiMatKhau } from "@/lib/x";\nconst s = await auth();', false).length).toBeGreaterThan(0); // chỉ import
    expect(viPhamCuaTep("const s = await auth();\nawait yeuCauDaDoiMatKhau(s.user.id);", false)).toEqual([]);
    // L2: hai action, một cổng
    expect(viPhamCuaTep("async function a(){ const s = await auth(); await docPhaiDoiMatKhau(s.user.id); }\nasync function b(){ const s = await auth(); }", false)).toEqual([
      "L2: 2 lần auth( nhưng chỉ 1 lời gọi cổng",
    ]);
    // L3: route không gọi auth( trực tiếp nhưng cũng không có cổng
    expect(viPhamCuaTep("export async function GET(){ return new Response('x'); }", true)).toEqual(["L3: route/use-server không có cổng"]);
    expect(viPhamCuaTep('"use server";\nexport async function f(){ return 1; }', false)).toEqual(["L3: route/use-server không có cổng"]);
    expect(viPhamCuaTep("export async function GET(){ await assertOwnsStudent('x'); }", true)).toEqual([]);
  });
});
