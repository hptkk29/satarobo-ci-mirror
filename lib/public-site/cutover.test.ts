// PS-v3 N-2 — chuyển route: fail-closed, hàm thuần.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { daChuyenV3 } from "./cutover";

describe("[PUB3-CO-01] daChuyenV3 fail-closed", () => {
  it.each([undefined, "", "   ", ",", " , ,"])("[PUB3-CO-01a] danh sách %j ⇒ TẮT", (ds) => {
    expect(daChuyenV3("tin-tuc", ds)).toBe(false);
  });

  it("[PUB3-CO-01b] chỉ khớp NGUYÊN khoá", () => {
    expect(daChuyenV3("tin-tuc", "tin")).toBe(false);
    expect(daChuyenV3("tin", "tin-tuc")).toBe(false);
    expect(daChuyenV3("tin-tuc", "tin-tuc.chi-tiet")).toBe(false);
    expect(daChuyenV3("tin-tuc", "TIN-TUC")).toBe(false);
    expect(daChuyenV3("tin-tuc", "tin-tuc lien-he")).toBe(false);
    expect(daChuyenV3("tin-tuc", "tin-tuc;lien-he")).toBe(false);
  });

  it("[PUB3-CO-01c] khoá có trong danh sách ⇒ BẬT (cắt khoảng trắng quanh mục)", () => {
    expect(daChuyenV3("tin-tuc", "tin-tuc")).toBe(true);
    expect(daChuyenV3("lien-he", " tin-tuc , lien-he ,")).toBe(true);
    expect(daChuyenV3("khoa-hoc", "tin-tuc,lien-he")).toBe(false);
  });

  it("[PUB3-CO-01d] `*` đứng riêng một mục ⇒ BẬT mọi route; dạng gần giống thì không", () => {
    expect(daChuyenV3("tin-tuc", "*")).toBe(true);
    expect(daChuyenV3("tin-tuc", "lien-he, *")).toBe(true);
    expect(daChuyenV3("tin-tuc", "tin*")).toBe(false);
    expect(daChuyenV3("tin-tuc", "**")).toBe(false);
    expect(daChuyenV3("tin-tuc", "true")).toBe(false);
  });

  it.each(["", " ", "*", "Tin-Tuc", " tin-tuc"])("[PUB3-CO-01e] khoá sai dạng %j ⇒ TẮT kể cả khi danh sách là `*`", (khoa) => {
    expect(daChuyenV3(khoa, "*")).toBe(false);
    expect(daChuyenV3(khoa, khoa)).toBe(false);
  });

  it("[PUB3-CO-01f] không đọc env, không đụng lib/flags", () => {
    const nguon = readFileSync(resolve(process.cwd(), "lib/public-site/cutover.ts"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(nguon).not.toMatch(/process\.env|@\/lib\/flags|\.\.\/flags/);
  });
});
