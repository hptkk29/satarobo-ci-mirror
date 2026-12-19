import { describe, expect, it } from "vitest";
import { decideRoute, type HostKind } from "./route-policy";

// `/api/dang-nhap` là đường POST công khai (trước đăng nhập). Không host nào được 307/308/rewrite nó — redirect đổi POST thành GET
// (hoặc mất thân biểu mẫu) và đăng nhập thuần chết im lặng. Phương thức không thuộc `decideRoute` (chỉ nhận đường dẫn) nên ca POST/GET
// trùng nhau về quyết định; ghi cả hai để người sau không phải đoán.
const HOSTS: HostKind[] = ["public", "admin", "portal", "teacher", "sale", "elearning"];
const NGUOI_DUNG = [
  { ten: "ẩn danh", role: null, roles: undefined, sessionValid: false },
  { ten: "PARENT đã đăng nhập", role: "PARENT" as const, roles: undefined, sessionValid: true },
  { ten: "nhân sự đã đăng nhập", role: "CENTER_MANAGER" as const, roles: undefined, sessionValid: true },
  { ten: "giáo viên đã đăng nhập", role: "TEACHER" as const, roles: undefined, sessionValid: true },
];

describe("[RP-DN] /api/dang-nhap đi thẳng ở MỌI host, mọi trạng thái đăng nhập", () => {
  for (const hostKind of HOSTS) {
    for (const u of NGUOI_DUNG) {
      for (const loginAtRoot of [false, true]) {
        it(`${hostKind} · ${u.ten} · loginAtRoot=${loginAtRoot} ⇒ next`, () => {
          const d = decideRoute({
            hostKind,
            pathname: "/api/dang-nhap",
            role: u.role,
            roles: u.roles,
            sessionValid: u.sessionValid,
            commonLoginAtRoot: loginAtRoot,
            teacherSiteEnabled: true,
            elearningEnabled: true,
          });
          expect(d).toEqual({ type: "next" });
        });
      }
    }
  }
});
