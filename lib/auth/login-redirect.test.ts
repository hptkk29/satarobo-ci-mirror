// A0-05 — login chung + redirect theo role (decideRoute + sanitizeCallbackUrl).
// Lõi đã có từ auth-hardening; test này ánh xạ AC A0-05. Pure, không DB/browser.
import { describe, it, expect } from "vitest";
import { decideRoute, sanitizeCallbackUrl } from "@/lib/auth/route-policy";

describe("[A0-05] login chung + redirect theo role", () => {
  it("[A0-05-T1-01] staff login (admin host) → /dashboard (AC1)", () => {
    const d = decideRoute({ hostKind: "admin", pathname: "/login", role: "SUPER_ADMIN", sessionValid: true });
    expect(d).toEqual({ type: "redirectPath", path: "/dashboard" });
  });

  it("[A0-05-T1-02] parent login (portal host) → / (AC2)", () => {
    const d = decideRoute({ hostKind: "portal", pathname: "/login", role: "PARENT", sessionValid: true });
    expect(d).toEqual({ type: "redirectPath", path: "/" });
  });

  it("[A0-05-T1-03] anonymous vào admin route → /login giữ callbackUrl (AC3)", () => {
    const d = decideRoute({ hostKind: "admin", pathname: "/leads", role: null, sessionValid: false });
    expect(d).toMatchObject({ type: "redirectPath", path: "/login", callbackUrl: "/leads" });
  });

  it("[A0-05-T4-01] parent cố vào admin route → redirect portal (AC4)", () => {
    const d = decideRoute({ hostKind: "admin", pathname: "/leads", role: "PARENT", sessionValid: true });
    expect(d).toMatchObject({ type: "redirectHost", host: "portal" });
  });

  it("[A0-05-T4-02] staff cố vào portal host → redirect admin (AC5)", () => {
    const d = decideRoute({ hostKind: "portal", pathname: "/lich-hoc", role: "TEACHER", sessionValid: true });
    expect(d).toMatchObject({ type: "redirectHost", host: "admin" });
  });

  it("[A0-05-T4-03] đa vai (staff+parent) → ưu tiên khu staff", () => {
    // PARENT+TEACHER: staff duy nhất là TEACHER = GV thuần → sau flip 10/07
    // (TEACHER_SITE_ENABLED default ON) đáp xuống SITE GV, không phải admin.
    const d = decideRoute({
      hostKind: "admin", pathname: "/leads", role: "PARENT",
      roles: ["PARENT", "TEACHER"], sessionValid: true,
    });
    expect(d).toMatchObject({ type: "redirectHost", host: "teacher" });
    // Kiêm vai admin thật (PARENT + CENTER_MANAGER) → vẫn ưu tiên admin.
    const d2 = decideRoute({
      hostKind: "admin", pathname: "/leads", role: "PARENT",
      roles: ["PARENT", "CENTER_MANAGER"], sessionValid: true,
    });
    expect(d2).toMatchObject({ type: "rewrite", path: "/admin/leads" });
  });

  it("[A0-05-T10-01/02/03] sanitizeCallbackUrl chặn open-redirect (AC6)", () => {
    expect(sanitizeCallbackUrl("//evil.com")).toBe("/");
    expect(sanitizeCallbackUrl("http://x")).toBe("/");
    expect(sanitizeCallbackUrl("https://x")).toBe("/");
    expect(sanitizeCallbackUrl("/admin\\..")).toBe("/");
    expect(sanitizeCallbackUrl("")).toBe("/");
    expect(sanitizeCallbackUrl("/leads/123")).toBe("/leads/123"); // path nội bộ hợp lệ giữ nguyên
  });

  // Khẳng định theo cách trình duyệt ĐỌC URL (WHATWG), không theo danh sách chuỗi: đầu ra không bao giờ rời gốc.
  const GOC = "https://satarobo.vn";
  const goc = (p: string) => new URL(sanitizeCallbackUrl(p), GOC).origin;

  it("[ORD-01] ký tự điều khiển ở MỌI vị trí đều bị từ chối", () => {
    for (let ma = 0; ma <= 127; ma = ma === 31 ? 127 : ma + 1) {
      const c = String.fromCharCode(ma);
      for (const p of [`/${c}/ke-xau.test`, `/${c}${c}/ke-xau.test`, `${c}//ke-xau.test`, `/portal${c}`]) {
        expect(sanitizeCallbackUrl(p), JSON.stringify(p)).toBe("/");
      }
    }
  });

  it("[ORD-02] các biến thể mã hoá, protocol-relative, khoảng trắng Unicode không rời gốc", () => {
    for (const p of [
      "//ke-xau.test",
      "/\\ke-xau.test",
      "///ke-xau.test",
      "/%09/ke-xau.test",
      "/%2F/ke-xau.test",
      "/%2f%2fke-xau.test",
      "/%5C%5Cke-xau.test",
      "/ /ke-xau.test",
      "/\u0085/ke-xau.test",
      "/\u00a0/ke-xau.test",
      "/\u2028/ke-xau.test",
      "/\uff0f/ke-xau.test",
      "/\u3000/ke-xau.test",
      "/..//ke-xau.test",
      "/.//ke-xau.test",
      "/@ke-xau.test",
      " //ke-xau.test",
      "HTTPS://ke-xau.test",
      "javascript:alert(1)",
    ]) {
      expect(goc(p), JSON.stringify(p)).toBe(GOC);
    }
  });

  it("[ORD-03] đường nội bộ hợp lệ (có query, hash, tiếng Việt) giữ nguyên", () => {
    for (const p of ["/", "/portal/lich-hoc?hv=2#tuan", "/tin-tức", "/admin/dashboard", "/a b"]) {
      expect(sanitizeCallbackUrl(p)).toBe(p);
    }
  });
});
