// HF6 W4 §3 — callback sau đăng nhập/kích hoạt: chống open-redirect + PH đã đăng nhập đi thẳng tới đích trong cổng (proxy BRANCH 3).
// Thuần, không DB/trình duyệt. Ca [CBPH-*].
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { dichCongSauDangNhap, sanitizeCallbackUrl } from "@/lib/auth/route-policy";

describe("[CBPH-01] sanitizeCallbackUrl — chặn open-redirect", () => {
  const XAU = [
    "//evil.com",
    "///evil.com",
    "/\\evil.com",
    "/\\/evil.com",
    "\\\\evil.com",
    "http://evil.com",
    "https://evil.com",
    "HTTPS://evil.com",
    "javascript:alert(1)",
    "evil.com",
    "/portal@evil.com\\x",
    // Trình duyệt bỏ tab/xuống dòng khi phân tích URL ⇒ các ca này thành `//evil.com`.
    "/\t/evil.com",
    "/\n/evil.com",
    "/\r/evil.com",
    "/\u0000/evil.com",
    "/\u007f/evil.com",
    "/\u0085/evil.com",
    " //evil.com",
  ];
  it.each(XAU)("chặn %j", (x) => {
    expect(sanitizeCallbackUrl(x)).toBe("/");
  });

  it("đường dẫn nội bộ hợp lệ giữ nguyên (kể cả query, mã hoá %)", () => {
    expect(sanitizeCallbackUrl("/portal/qua-tang")).toBe("/portal/qua-tang");
    expect(sanitizeCallbackUrl("/portal/qua-tang?mon=disc")).toBe("/portal/qua-tang?mon=disc");
    expect(sanitizeCallbackUrl("/%0A")).toBe("/%0A"); // đã mã hoá = ký tự trong path, không phải xuống dòng thật
    expect(sanitizeCallbackUrl("/leads/123")).toBe("/leads/123");
  });

  it("khoảng trắng GIỮA đường dẫn (thường/Unicode) KHÔNG đổi được host (bị %-encode) ⇒ giữ, và vẫn cùng gốc", () => {
    for (const x of ["/ /evil.com", "/\u00a0/evil.com", "/\u2028/evil.com", "/\ufeff/evil.com", "/portal/qua-tang?q=a b"]) {
      expect(sanitizeCallbackUrl(x)).toBe(x);
      expect(new URL(x, "https://goc.invalid").origin).toBe("https://goc.invalid");
    }
  });

  it("đầu vào không phải chuỗi / rỗng ⇒ '/'", () => {
    expect(sanitizeCallbackUrl("")).toBe("/");
    expect(sanitizeCallbackUrl(undefined as unknown as string)).toBe("/");
    expect(sanitizeCallbackUrl(42 as unknown as string)).toBe("/");
  });
});

describe("[CBPH-02] dichCongSauDangNhap — PH đã đăng nhập chỉ được đưa tới đích trong /portal", () => {
  it("đích hộp quà ⇒ đi thẳng (giữ query)", () => {
    expect(dichCongSauDangNhap("/portal/qua-tang")).toEqual({ pathname: "/portal/qua-tang", search: "" });
    expect(dichCongSauDangNhap("/portal/qua-tang?mon=disc")).toEqual({ pathname: "/portal/qua-tang", search: "?mon=disc" });
    expect(dichCongSauDangNhap("/portal")).toEqual({ pathname: "/portal", search: "" });
  });

  it.each([
    null,
    undefined,
    "",
    "/",
    "/login",
    "/login?callbackUrl=%2Fportal",
    "/dashboard",
    "/admin/leads",
    "/portalx",
    "/portal-gia",
    "/portal/../admin",
    "/portal/%2e%2e/admin",
    "/portal/%2E%2E/%2E%2E/admin",
    "//evil.com/portal",
    "/\t/evil.com/portal",
    "https://evil.com/portal/qua-tang",
    "/\\evil.com/portal",
  ])("KHÔNG đi tới %j (nơi gọi giữ hành vi cũ /portal)", (x) => {
    expect(dichCongSauDangNhap(x as string | null | undefined)).toBeNull();
  });
});

describe("[CBPH-03] proxy BRANCH 3 nối đúng helper, chỉ cho PH thuần", () => {
  const src = readFileSync(path.join(process.cwd(), "proxy.ts"), "utf8");
  it("nhánh /login đã đăng nhập gọi dichCongSauDangNhap trong điều kiện isParentOnly, gán pathname + search riêng", () => {
    const i = src.indexOf('if (pathname === "/login" && session?.user)');
    expect(i).toBeGreaterThan(-1);
    const khoi = src.slice(i, i + 1400);
    // THAP-5: chỉ khi cờ PH tự đăng ký BẬT ⇒ PROD (cờ tắt) giữ hành vi cũ.
    expect(khoi).toMatch(/if \(isParentOnly && isPhTuDangKyEnabled\(\)\) \{\s*const dich = dichCongSauDangNhap\(req\.nextUrl\.searchParams\.get\("callbackUrl"\)\);/);
    expect(khoi).toContain("url.pathname = dich.pathname;");
    expect(khoi).toContain("url.search = dich.search;");
    // Hành vi cũ còn nguyên ngay sau (staff/GV và PH không có đích hợp lệ).
    expect(khoi).toMatch(/isParentOnly \? "\/portal" : isTeacherOnly \? "\/teacher" : "\/dashboard"/);
  });
});
