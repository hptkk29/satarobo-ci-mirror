/**
 * [NEWS-RBAC] Bảng vai × quyền tin tức — TRƯỚC (origin/test) = SAU (C1-FIX, CURRENT_COMPAT, Owner 01/12).
 *
 * Trước C1, action tin tức gác bằng SO VAI: SUPER_ADMIN / CENTER_MANAGER / MARKETING làm được tạo, sửa, đăng, xoá.
 * Chuyển sang `can()` thì v1 phải giữ các grant ấy (MARKETING + news:delete); v2 theo seed đã ký ⇒ test này khoá:
 *  1. mọi grant CŨ ở v1 và v2 (chụp từ origin/test) vẫn còn — bỏ một grant ⇒ đỏ;
 *  2. v1: ba vai trên vẫn đủ tạo/sửa/đăng/xoá; v2: HO_MARKETING đủ, CENTER_MANAGER vẫn CHỈ news:view (quyết định đã ký Kiệt 09/07);
 *  3. quyền MỚI: approve/unpublish đúng bằng tập vai đang có publish; agents-manage chỉ SUPER_ADMIN.
 * Đọc nguồn thật (PERMISSIONS, ROLE_SEED) — không bản sao.
 */
import { describe, expect, it } from "vitest";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { ROLE_SEED } from "../../prisma/seed-roles";

/** CHỤP từ origin/test (0be4e2223) — v1: `lib/auth/permissions.ts`; v2: `prisma/seed-roles.ts`. */
const V1_TRUOC: Record<string, string[]> = {
  "news:view": ["SUPER_ADMIN", "CENTER_MANAGER", "HR", "TEACHER", "MARKETING"],
  "news:create": ["SUPER_ADMIN", "CENTER_MANAGER", "MARKETING"],
  "news:edit": ["SUPER_ADMIN", "CENTER_MANAGER", "MARKETING"],
  "news:publish": ["SUPER_ADMIN", "CENTER_MANAGER", "MARKETING"],
  "news:delete": ["SUPER_ADMIN", "CENTER_MANAGER"],
};
const V2_TRUOC: Record<string, string[]> = {
  HO_HR: ["news:view"],
  HO_MARKETING: ["news:create", "news:delete", "news:edit", "news:publish", "news:view"],
  CENTER_MANAGER: ["news:view"],
  TEACHER: ["news:view"],
};

const v1 = (key: string): readonly string[] => (PERMISSIONS as unknown as Record<string, readonly string[]>)[key] ?? [];
const v2 = (code: string): Set<string> => new Set((ROLE_SEED.find((r) => r.code === code)?.perms ?? []).map((p) => p.action));

describe("[NEWS-RBAC] grant cũ KHÔNG bị mất", () => {
  for (const [key, roles] of Object.entries(V1_TRUOC)) {
    it(`v1 ${key}: mọi vai trước đây vẫn được`, () => {
      expect(roles.filter((r) => !v1(key).includes(r))).toEqual([]);
    });
  }
  for (const [code, keys] of Object.entries(V2_TRUOC)) {
    it(`v2 ${code}: mọi quyền news:* trước đây vẫn được`, () => {
      expect(keys.filter((k) => !v2(code).has(k))).toEqual([]);
    });
  }
});

describe("[NEWS-RBAC] v1 giữ hành vi action cũ; v2 theo quyết định đã ký (Kiệt 09/07)", () => {
  const VIEC_CU = ["news:create", "news:edit", "news:publish", "news:delete"];
  it("v1: SUPER_ADMIN / CENTER_MANAGER / MARKETING đủ tạo, sửa, đăng, xoá (MARKETING giữ xoá như action cũ)", () => {
    for (const role of ["SUPER_ADMIN", "CENTER_MANAGER", "MARKETING"]) {
      expect(VIEC_CU.filter((k) => !v1(k).includes(role)), role).toEqual([]);
    }
  });
  it("v2: HO_MARKETING đủ tạo, sửa, đăng, xoá (SUPER_ADMIN bypass)", () => {
    expect(VIEC_CU.filter((k) => !v2("HO_MARKETING").has(k))).toEqual([]);
  });
  it("v2: CENTER_MANAGER KHÔNG có news:* nào ngoài news:view — quyết định ĐÃ KÝ Kiệt 09/07/2026, PR này không đổi", () => {
    expect([...v2("CENTER_MANAGER")].filter((a) => a.startsWith("news:"))).toEqual(["news:view"]);
  });
});

describe("[NEWS-RBAC] quyền MỚI cấp đúng phạm vi (OD-09)", () => {
  it("v1: approve / unpublish = đúng tập vai đang có publish", () => {
    expect([...v1("news:approve")].sort()).toEqual([...v1("news:publish")].sort());
    expect([...v1("news:unpublish")].sort()).toEqual([...v1("news:publish")].sort());
  });
  it("v2: vai nào có publish thì có approve + unpublish, và ngược lại", () => {
    for (const r of ROLE_SEED) {
      const ks = new Set(r.perms.map((p) => p.action));
      expect([r.code, ks.has("news:approve")]).toEqual([r.code, ks.has("news:publish")]);
      expect([r.code, ks.has("news:unpublish")]).toEqual([r.code, ks.has("news:publish")]);
    }
  });
  it("news:agents-manage chỉ SUPER_ADMIN (v1) và không vai v2 nào có sẵn", () => {
    expect(v1("news:agents-manage")).toEqual(["SUPER_ADMIN"]);
    expect(ROLE_SEED.filter((r) => r.perms.some((p) => p.action === "news:agents-manage")).map((r) => r.code)).toEqual([]);
  });
});
