// Lưới quét THƯ MỤC: mọi màn dưới `app/(admin)/admin/*` phải có mặt trong `ADMIN_ROUTE_SEGMENTS`.
// Danh sách ấy gõ tay; quên khai thì admin host 308 sang public rồi 404 dù page tồn tại (sự cố `/btvn` 25/12/2026,
// cùng lỗi với /user-groups, /to-chuc trước đó). Localhost không lộ lỗi nên phải chặn ở đây.
import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { isAdminRoute } from "@/lib/auth/route-policy";

const GOC = resolve(process.cwd(), "app/(admin)/admin");

function coPage(dir: string): boolean {
  if (existsSync(join(dir, "page.tsx"))) return true;
  return readdirSync(dir, { withFileTypes: true }).some((d) => d.isDirectory() && coPage(join(dir, d.name)));
}

const man = readdirSync(GOC, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !/^[_([]/.test(d.name) && coPage(join(GOC, d.name)))
  .map((d) => d.name);

describe("[RP-THUMUC] mọi màn admin đều được admin host phục vụ", () => {
  it("[RP-THUMUC-01] không màn nào thiếu trong ADMIN_ROUTE_SEGMENTS", () => {
    expect(man).toContain("attendance"); // đối chứng: phép quét có đọc được thư mục
    expect(man.filter((m) => !isAdminRoute(`/${m}`))).toEqual([]);
  });
});
