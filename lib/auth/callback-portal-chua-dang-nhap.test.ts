// FA2 W3b (A-F1) — người CHƯA đăng nhập vào /portal/* ở host `unknown` (localhost + test.satarobo.vn) phải bị đá `/login?callbackUrl=<đích đã lọc>`.
// Thuần + đọc nguồn proxy (không DB/trình duyệt). Ca [W3B-*].
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DO_DAI_TOI_DA_DICH_DANG_NHAP,
  DUONG_DOI_MAT_KHAU,
  dichKhiChuaDangNhapOCong,
  duongKemDich,
  quyetDinhBatDoiMatKhau,
  sanitizeCallbackUrl,
} from "@/lib/auth/route-policy";

describe("[W3B-01] dichKhiChuaDangNhapOCong — đích hợp lệ trong khu /portal giữ nguyên đường + query", () => {
  it.each([
    ["/portal", "", "/portal"],
    ["/portal/qua-tang", "", "/portal/qua-tang"],
    ["/portal/gia-dinh", "", "/portal/gia-dinh"],
    ["/portal/hoc-online", "", "/portal/hoc-online"],
    ["/portal/qua-tang", "?mon=disc", "/portal/qua-tang?mon=disc"],
    ["/portal/hoc-online/khoa/abc", "?bai=3&x=a%20b", "/portal/hoc-online/khoa/abc?bai=3&x=a%20b"],
  ])("%s%s ⇒ %s", (p, s, mong) => {
    expect(dichKhiChuaDangNhapOCong(p, s)).toBe(mong);
  });
});

describe("[W3B-02] đích độc hại / ngoài khu cổng ⇒ null (nơi gọi đá /login TRẦN, không open-redirect)", () => {
  const XAU: Array<[string, string]> = [
    ["//evil.com", ""],
    ["https://evil.com/portal/qua-tang", ""],
    ["/\\evil.com", ""],
    ["/portal/\\evil.com", ""],
    ["javascript:alert(1)", ""],
    ["/portal/qua-tang", "?next=\\\\evil.com\t"],
    ["/portal\t/qua-tang", ""],
    ["/portal/..%2f..%2fadmin", "?x=http://evil.com"],
    ["/portal/../admin", ""],
    ["/portal/%2e%2e/admin", ""],
    ["/portal/%2E%2E/%2E%2E/login", ""],
    ["/login", ""],
    ["/dashboard", ""],
    ["/admin/leads", ""],
    ["/portalx", ""],
    ["/", ""],
    ["", ""],
  ];
  it.each(XAU)("%j%j ⇒ null", (p, s) => {
    expect(dichKhiChuaDangNhapOCong(p, s)).toBeNull();
  });

  it("`/portal//evil.com`: phân giải vẫn là đường nội bộ trong /portal (host KHÔNG đổi) ⇒ nếu trả đích thì phải cùng gốc, không bao giờ là //host", () => {
    const r = dichKhiChuaDangNhapOCong("/portal//evil.com", "");
    if (r !== null) {
      expect(r.startsWith("/portal")).toBe(true);
      expect(new URL(r, "https://goc.invalid").origin).toBe("https://goc.invalid");
    }
  });

  it("đường rất dài ⇒ null (bỏ đích), không rơi vào header quá lớn", () => {
    const dai = "/portal/" + "a".repeat(DO_DAI_TOI_DA_DICH_DANG_NHAP);
    expect(dichKhiChuaDangNhapOCong(dai, "")).toBeNull();
    expect(dichKhiChuaDangNhapOCong("/portal/qua-tang", "?q=" + "b".repeat(DO_DAI_TOI_DA_DICH_DANG_NHAP))).toBeNull();
    // sát trần vẫn nhận
    const sat = "/portal/" + "a".repeat(DO_DAI_TOI_DA_DICH_DANG_NHAP - "/portal/".length);
    expect(dichKhiChuaDangNhapOCong(sat, "")).toBe(sat);
  });

  it("đầu vào sai kiểu ⇒ null", () => {
    expect(dichKhiChuaDangNhapOCong(undefined as unknown as string, "")).toBeNull();
    expect(dichKhiChuaDangNhapOCong(null as unknown as string, "")).toBeNull();
    expect(dichKhiChuaDangNhapOCong("/portal/qua-tang", undefined as unknown as string)).toBe("/portal/qua-tang");
  });

  it("không bao giờ trả đích bắt đầu bằng // hay chứa scheme, với MỌI ca ở trên", () => {
    for (const [p, s] of XAU) {
      const r = dichKhiChuaDangNhapOCong(p, s);
      if (r === null) continue;
      expect(r.startsWith("//")).toBe(false);
      expect(r.toLowerCase()).not.toMatch(/https?:\/\//);
      expect(r.startsWith("/portal")).toBe(true);
    }
  });
});

describe("[W3B-03] vòng đi — /login đọc lại đúng đích và đi qua cổng ép đổi mật khẩu", () => {
  const DICH = ["/portal/qua-tang", "/portal/gia-dinh", "/portal/hoc-online", "/portal/qua-tang?mon=disc"];
  it.each(DICH)("%s: proxy gắn ?callbackUrl= ⇒ login-form (sanitizeCallbackUrl) trả đúng đích ⇒ không đổi qua vòng", (d) => {
    const dich = dichKhiChuaDangNhapOCong(d.split("?")[0], d.includes("?") ? "?" + d.split("?")[1] : "");
    expect(dich).toBe(d);
    // Mô phỏng URL proxy dựng: /login?callbackUrl=<mã hoá>; login-form đọc searchParams rồi sanitize.
    const u = new URL("https://test.invalid/login");
    u.searchParams.set("callbackUrl", dich as string);
    expect(sanitizeCallbackUrl(u.searchParams.get("callbackUrl") ?? "/dashboard")).toBe(d);
    // Liên kết «Kích hoạt tài khoản» mang cùng đích (luồng HF6 không đổi).
    expect(duongKemDich("/kich-hoat", u.searchParams.get("callbackUrl"))).toContain(encodeURIComponent(d.split("?")[0]));
  });

  it("PH còn bị buộc đổi mật khẩu: đích /portal/gia-dinh ⇒ /doi-mat-khau?callbackUrl=… (luồng FA đã PASS không đổi)", () => {
    const r = quyetDinhBatDoiMatKhau({
      hostKind: "unknown",
      pathname: "/portal/gia-dinh",
      laPhuHuynh: true,
      phaiDoiMatKhau: true,
      cuongChe: true,
    });
    expect(r).toEqual({ type: "redirectPath", path: DUONG_DOI_MAT_KHAU, callbackUrl: "/portal/gia-dinh" });
  });
});

describe("[W3B-04] proxy BRANCH 3 nối đúng — chỉ khi CHƯA đăng nhập, không phải Server Action, đứng sau cổng đổi mật khẩu", () => {
  const src = readFileSync(path.join(process.cwd(), "proxy.ts"), "utf8");
  const iBranch3 = src.indexOf("BRANCH 3");
  const iDoiMk = src.indexOf("if (batDoiMatKhau) return execute(req, batDoiMatKhau);");
  const iKhoi = src.indexOf("isPortalPath(pathname) && !session?.user");

  it("khối nằm trong BRANCH 3, SAU cổng đổi mật khẩu và TRƯỚC nhánh /teacher", () => {
    expect(iBranch3).toBeGreaterThan(-1);
    expect(iDoiMk).toBeGreaterThan(iBranch3);
    expect(iKhoi).toBeGreaterThan(iDoiMk);
    expect(iKhoi).toBeLessThan(src.indexOf("if (isTeacherPath(pathname))"));
  });

  it("điều kiện đủ: chưa phiên ∧ không next-action; đá /login mang dichKhiChuaDangNhapOCong(pathname, search)", () => {
    const khoi = src.slice(iKhoi - 10, iKhoi + 600);
    expect(khoi).toContain('!req.headers.has("next-action")');
    expect(khoi).toContain("dichKhiChuaDangNhapOCong(pathname, req.nextUrl.search)");
    expect(khoi).toMatch(/redirectTo\(req, "\/login", dich \? \{ callbackUrl: dich \} : undefined\)/);
  });

  it("không có nhánh thứ hai tự dựng callbackUrl cho /portal bằng tay (một cửa lọc)", () => {
    expect(src).not.toMatch(/callbackUrl:\s*pathname\b/);
    expect(src).not.toMatch(/callbackUrl:\s*req\.nextUrl\.(pathname|search)/);
  });
});
