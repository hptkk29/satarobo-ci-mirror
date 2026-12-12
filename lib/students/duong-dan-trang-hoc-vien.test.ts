import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * [LKH-*] Liên kết tới trang học viên — Owner 12/12/2026.
 * Admin chỉ có MỘT trang theo học viên: `app/(admin)/admin/students/[id]/edit/page.tsx`. Không có `students/[id]/page.tsx` ⇒ `/students/<id>` trần là 404.
 * Trước bản vá có 5 chỗ dựng `/students/${id}` (trang đơn ×2, hàng đợi quyền học, tìm kiếm, e-learning online) — cả 5 đều 404.
 */
const GOC = resolve(process.cwd(), "app");

function lietKe(thuMuc: string): string[] {
  const ra: string[] = [];
  for (const ten of readdirSync(thuMuc)) {
    const p = join(thuMuc, ten);
    const st = statSync(p);
    if (st.isDirectory()) ra.push(...lietKe(p));
    else if (/\.(ts|tsx)$/.test(ten) && !/\.test\.(ts|tsx)$/.test(ten)) ra.push(p);
  }
  return ra;
}

// `/students/${…}` ĐỨNG CUỐI chuỗi (không có `/edit` hay đoạn con nào sau) — trong dấu nháy/backtick.
const LIEN_KET_TRAN = /\/students\/\$\{[^}]+\}(?=["'`])/g;

describe("[LKH] liên kết tới học viên phải trỏ trang có thật", () => {
  it("[LKH-01] trang admin theo học viên chỉ là /students/[id]/edit (không có page.tsx ở cấp [id]) — nếu ai thêm trang đó, bỏ lưới này có chủ đích", () => {
    const gocHs = resolve(GOC, "(admin)", "admin", "students", "[id]");
    expect(statSync(resolve(gocHs, "edit", "page.tsx")).isFile()).toBe(true);
    expect(() => statSync(resolve(gocHs, "page.tsx"))).toThrow();
  });

  it("[LKH-02] không còn chỗ nào dựng `/students/${id}` trần làm liên kết (trừ revalidatePath)", () => {
    const loi: string[] = [];
    for (const f of lietKe(GOC)) {
      const src = readFileSync(f, "utf8");
      for (const m of src.matchAll(LIEN_KET_TRAN)) {
        const truoc = src.slice(Math.max(0, (m.index ?? 0) - 30), m.index ?? 0);
        if (/revalidatePath\(\s*[`"']$/.test(truoc)) continue; // làm mới cache theo đường dẫn, không phải liên kết
        loi.push(`${relative(process.cwd(), f)}: ${m[0]}`);
      }
    }
    expect(loi, "liên kết tới học viên phải có /edit").toEqual([]);
  });
});
