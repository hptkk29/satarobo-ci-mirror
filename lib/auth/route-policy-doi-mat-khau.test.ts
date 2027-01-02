import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { dichCongSauDangNhap, decideRoute, isAdminRoute, quyetDinhBatDoiMatKhau, type HostKind, type RouteInput, type RouteDecision } from "./route-policy";

/**
 * [FA-W5-RP] Cưỡng chế «PH đổi mật khẩu lần đầu» ở tầng luật thuần (proxy tầng 1).
 * Ca cốt lõi (mỗi ca có cặp «cấy lỗi → phải ĐỎ» ghi trong báo cáo W5b):
 *  1. CỜ TẮT ⇒ quyết định y hệt trước FA W5, dù claim `mustChangePassword = true` (PROD có thể đang có PH mang cờ này).
 *  2. CỜ BẬT + PH thuần + claim true ⇒ chỉ `/doi-mat-khau` được qua; `/api/**` ⇒ 403; còn lại ⇒ redirect có `callbackUrl` SẠCH.
 *  3. `callbackUrl` độc không lọt (open redirect).
 *  4. Nhân sự / PH không bị buộc / không phải PH ⇒ KHÔNG bị đụng.
 */

const PH: Pick<RouteInput, "role" | "roles" | "sessionValid"> = { role: "PARENT", roles: ["PARENT"], sessionValid: true };

function quyet(over: Partial<RouteInput> & { pathname: string; hostKind: HostKind }): RouteDecision {
  return decideRoute({ ...PH, ...over });
}

describe("[FA-W5-RP-01] cờ V2 TẮT ⇒ bảng quyết định không đổi", () => {
  const HOSTS: HostKind[] = ["portal", "public", "admin", "teacher", "sale", "elearning"];
  const DUONG = ["/", "/portal", "/portal/qua-tang", "/portal/gia-dinh?x=1", "/lich-hoc", "/api/portal/upload-url", "/api/auth/session", "/doi-mat-khau", "/login", "/dang-xuat", "/_next/static/a.js"];
  for (const hostKind of HOSTS) {
    for (const pathname of DUONG) {
      it(`${hostKind} ${pathname}: claim true + cờ tắt === không claim`, () => {
        const cu = decideRoute({ ...PH, hostKind, pathname, phCuongCheDoiMatKhau: false });
        const moi = decideRoute({ ...PH, hostKind, pathname, mustChangePassword: true, phCuongCheDoiMatKhau: false });
        expect(moi).toEqual(cu);
      });
    }
  }
  it("hàm thuần: cuongChe=false ⇒ null", () => {
    expect(quyetDinhBatDoiMatKhau({ hostKind: "portal", pathname: "/portal", laPhuHuynh: true, phaiDoiMatKhau: true, cuongChe: false })).toBeNull();
    expect(quyetDinhBatDoiMatKhau({ hostKind: "unknown", pathname: "/api/portal/x", laPhuHuynh: true, phaiDoiMatKhau: true, cuongChe: false })).toBeNull();
  });
});

describe("[FA-W5-RP-02] cờ BẬT + PH thuần + claim true (host portal)", () => {
  const base = { hostKind: "portal" as const, mustChangePassword: true, phCuongCheDoiMatKhau: true };

  it("/portal/** ⇒ redirect /doi-mat-khau kèm callbackUrl đã sanitize", () => {
    expect(quyet({ ...base, pathname: "/portal/qua-tang" })).toEqual({ type: "redirectPath", path: "/doi-mat-khau", callbackUrl: "/portal/qua-tang" });
  });
  it("trang chủ `/` ⇒ redirect /doi-mat-khau KHÔNG callbackUrl", () => {
    expect(quyet({ ...base, pathname: "/" })).toEqual({ type: "redirectPath", path: "/doi-mat-khau" });
  });
  it("clean URL của portal (/lich-hoc) cũng bị chặn", () => {
    expect(quyet({ ...base, pathname: "/lich-hoc" })).toMatchObject({ type: "redirectPath", path: "/doi-mat-khau" });
  });
  it("/doi-mat-khau ⇒ next (không rewrite sang /portal/doi-mat-khau ⇒ 404)", () => {
    expect(quyet({ ...base, pathname: "/doi-mat-khau" })).toEqual({ type: "next" });
  });
  it("/api/portal/** (kể cả route tải quà) ⇒ deny 403, KHÔNG redirect, KHÔNG rơi isInfraPath", () => {
    expect(quyet({ ...base, pathname: "/api/portal/qua-tang/tai/disc/a/b.pdf" })).toEqual({ type: "deny", status: 403 });
    expect(quyet({ ...base, pathname: "/api/portal/upload-url" })).toEqual({ type: "deny", status: 403 });
    expect(quyet({ ...base, pathname: "/api/chat/stream" })).toEqual({ type: "deny", status: 403 });
  });
  it("/api/auth/** (đăng xuất/đăng nhập) KHÔNG bị chặn", () => {
    expect(quyet({ ...base, pathname: "/api/auth/session" })).toEqual({ type: "next" });
    expect(quyet({ ...base, pathname: "/api/auth/signout" })).toEqual({ type: "next" });
  });
  it("/dang-xuat, /login giữ luật cũ (không chặn, tránh vòng lặp thoát)", () => {
    const dx = quyet({ ...base, pathname: "/dang-xuat" });
    expect(dx).toEqual(quyet({ ...base, pathname: "/dang-xuat", mustChangePassword: false }));
    const lg = quyet({ ...base, pathname: "/login" });
    expect(lg).toEqual(quyet({ ...base, pathname: "/login", mustChangePassword: false }));
  });
  it("tài nguyên tĩnh /_next/** không bị chặn", () => {
    expect(quyet({ ...base, pathname: "/_next/static/chunk.js" })).toEqual({ type: "next" });
  });
  it("claim thiếu/false ⇒ proxy KHÔNG chặn (thẩm quyền là tầng DB)", () => {
    const khongClaim = quyet({ hostKind: "portal", pathname: "/portal/qua-tang", phCuongCheDoiMatKhau: true });
    const claimFalse = quyet({ hostKind: "portal", pathname: "/portal/qua-tang", mustChangePassword: false, phCuongCheDoiMatKhau: true });
    expect(khongClaim).toEqual(claimFalse);
    expect(khongClaim).not.toMatchObject({ path: "/doi-mat-khau" });
  });
  it("claim cũ false nhưng DB true: tầng 2 đá /doi-mat-khau ⇒ proxy phải CHO QUA (không rewrite 404, không vòng lặp)", () => {
    expect(quyet({ hostKind: "portal", pathname: "/doi-mat-khau", mustChangePassword: false, phCuongCheDoiMatKhau: true })).toEqual({ type: "next" });
  });
});

describe("[FA-W5-RP-03] callbackUrl độc không lọt", () => {
  const doc = ["//evil.example/x", "/\\evil.example", "/\t/evil.example", "/portal/../admin", "/portal/%2e%2e/admin", "https://evil.example/portal"];
  for (const p of doc) {
    it(`pathname ${JSON.stringify(p)} ⇒ callbackUrl (nếu có) là đường nội bộ sạch`, () => {
      const d = quyetDinhBatDoiMatKhau({ hostKind: "portal", pathname: p, laPhuHuynh: true, phaiDoiMatKhau: true, cuongChe: true });
      if (d && d.type === "redirectPath") {
        expect(d.path).toBe("/doi-mat-khau");
        const cb = d.callbackUrl ?? "/";
        expect(cb.startsWith("/")).toBe(true);
        expect(cb.startsWith("//")).toBe(false);
        expect(cb).not.toMatch(/[\\\t\r\n]/);
        expect(cb).not.toMatch(/^https?:/i);
        expect(cb).not.toContain("evil.example");
        // `sanitizeCallbackUrl` (có từ trước) giữ `..`; việc nắn đích nằm ở `dichCongSauDangNhap` — nơi `/doi-mat-khau` và `/dang-xuat` đều đi qua:
        // kết quả cuối CHỈ có thể là null hoặc một đường dưới /portal đã phân giải (không còn `..`).
        const dich = dichCongSauDangNhap(cb);
        if (dich) {
          expect(dich.pathname === "/portal" || dich.pathname.startsWith("/portal/")).toBe(true);
          expect(dich.pathname).not.toContain("..");
        }
      }
    });
  }
});

describe("[FA-W5-RP-04] không đụng nhân sự / PH không bị buộc / vai khác", () => {
  it("nhân sự (SUPER_ADMIN) + claim true ⇒ không đổi", () => {
    const a = decideRoute({ hostKind: "admin", pathname: "/dashboard", role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"], sessionValid: true, phCuongCheDoiMatKhau: true });
    const b = decideRoute({ hostKind: "admin", pathname: "/dashboard", role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"], sessionValid: true, phCuongCheDoiMatKhau: true, mustChangePassword: true });
    expect(b).toEqual(a);
  });
  it("PH kiêm nhân sự (không phải PH thuần) ⇒ hàm thuần trả null", () => {
    expect(quyetDinhBatDoiMatKhau({ hostKind: "portal", pathname: "/portal", laPhuHuynh: false, phaiDoiMatKhau: true, cuongChe: true })).toBeNull();
  });
  it("PH không bị buộc ⇒ null", () => {
    expect(quyetDinhBatDoiMatKhau({ hostKind: "portal", pathname: "/portal", laPhuHuynh: true, phaiDoiMatKhau: false, cuongChe: true })).toBeNull();
  });
});

describe("[FA-W5-RP-05] host `unknown` (test.satarobo.vn) — CÙNG hàm thuần", () => {
  const u = (pathname: string) => quyetDinhBatDoiMatKhau({ hostKind: "unknown", pathname, laPhuHuynh: true, phaiDoiMatKhau: true, cuongChe: true });
  it("/portal/** ⇒ redirect có callbackUrl", () => {
    expect(u("/portal/qua-tang")).toEqual({ type: "redirectPath", path: "/doi-mat-khau", callbackUrl: "/portal/qua-tang" });
  });
  it("/api/portal/** ⇒ deny; /api/auth/** ⇒ null", () => {
    expect(u("/api/portal/upload-url")).toEqual({ type: "deny", status: 403 });
    expect(u("/api/auth/session")).toBeNull();
  });
  it("/doi-mat-khau ⇒ next; trang công khai của Sata Robo (/goc-gia-dinh) KHÔNG thuộc cổng PH ⇒ null", () => {
    expect(u("/doi-mat-khau")).toEqual({ type: "next" });
    expect(u("/goc-gia-dinh")).toBeNull();
    expect(u("/")).toBeNull();
  });
});

describe("[FA-W5-RP-06] nối dây proxy.ts — cả hai nhánh dùng CÙNG hàm thuần, claim lấy từ phiên", () => {
  const proxy = readFileSync(resolve(__dirname, "../../proxy.ts"), "utf8");

  it("BRANCH 2 (decideRoute): truyền claim mustChangePassword của phiên", () => {
    expect(proxy).toMatch(/decideRoute\(\{[\s\S]*?mustChangePassword: session\?\.user\?\.mustChangePassword === true[\s\S]*?\}\)/);
  });
  it("BRANCH 3 (host unknown = test.satarobo.vn): gọi quyetDinhBatDoiMatKhau với hostKind unknown, cờ V2 và claim; chạy TRƯỚC mọi luật /teacher /elearning /admin", () => {
    const i = proxy.indexOf("quyetDinhBatDoiMatKhau({");
    expect(i).toBeGreaterThan(0);
    const khoi = proxy.slice(i, i + 400);
    expect(khoi).toContain('hostKind: "unknown"');
    expect(khoi).toContain("isGocGiaDinhV2Enabled()");
    expect(khoi).toContain("session?.user?.mustChangePassword === true");
    expect(proxy.slice(i)).toMatch(/if \(batDoiMatKhau\) return execute\(req, batDoiMatKhau\)/);
    // luật cũ của BRANCH 3 phải nằm SAU cổng (nơi khác trong tệp có thể có cùng câu lệnh ở nhánh trước ⇒ tìm từ vị trí cổng trở đi)
    expect(proxy.indexOf("if (isTeacherPath(pathname))", i)).toBeGreaterThan(i);
    // luật cũ của BRANCH 3 phải nằm SAU cổng (nơi khác trong tệp có thể có cùng câu lệnh ở nhánh trước ⇒ tìm từ vị trí cổng trở đi)
    expect(proxy.indexOf("if (isElearningPath(pathname))", i)).toBeGreaterThan(i);
    // luật cũ của BRANCH 3 phải nằm SAU cổng (nơi khác trong tệp có thể có cùng câu lệnh ở nhánh trước ⇒ tìm từ vị trí cổng trở đi)
    expect(proxy.indexOf("if (isLegacyAdminPrefixed(pathname))", i)).toBeGreaterThan(i);
  });
  it("cả hai nhánh truyền header next-action vào luật (action lạ không bị chuyển tiếp 307)", () => {
    // hai nhánh host + khoá chế độ trẻ em (02/01/2027, `lib/portal/khoa-be.ts`)
    expect(proxy.match(/laServerAction: req\.headers\.has\("next-action"\)/g)?.length).toBe(3);
    expect(proxy.indexOf("quyetDinhKhoaBe({")).toBeLessThan(proxy.indexOf("decideRoute({"));
  });
  it("execute() xử lý `deny` bằng 403 (không redirect cho API)", () => {
    expect(proxy).toMatch(/case "deny":[\s\S]*?status: decision\.status/);
  });
});

describe("[FA-W5-RP-07] Server Action (header next-action) không được chuyển tiếp sang /doi-mat-khau", () => {
  const base = { hostKind: "portal" as const, mustChangePassword: true, phCuongCheDoiMatKhau: true };
  it("portal: action ở /portal/** hoặc clean URL ⇒ deny 403 (không redirect 307 giữ POST)", () => {
    expect(quyet({ ...base, pathname: "/portal/qua-tang", laServerAction: true })).toEqual({ type: "deny", status: 403 });
    expect(quyet({ ...base, pathname: "/lich-hoc", laServerAction: true })).toEqual({ type: "deny", status: 403 });
    expect(quyet({ ...base, pathname: "/", laServerAction: true })).toEqual({ type: "deny", status: 403 });
  });
  it("chính /doi-mat-khau ⇒ next (action đổi mật khẩu phải chạy được)", () => {
    expect(quyet({ ...base, pathname: "/doi-mat-khau", laServerAction: true })).toEqual({ type: "next" });
  });
  it("không phải action ⇒ vẫn redirect như cũ", () => {
    expect(quyet({ ...base, pathname: "/portal/qua-tang" })).toMatchObject({ type: "redirectPath" });
  });
  it("host unknown: action ở /portal/** ⇒ deny; trang công khai (/goc-gia-dinh) có action của khách ⇒ KHÔNG đụng", () => {
    const u = (pathname: string) => quyetDinhBatDoiMatKhau({ hostKind: "unknown", pathname, laPhuHuynh: true, phaiDoiMatKhau: true, cuongChe: true, laServerAction: true });
    expect(u("/portal/gia-dinh")).toEqual({ type: "deny", status: 403 });
    expect(u("/goc-gia-dinh")).toBeNull();
    expect(u("/doi-mat-khau")).toEqual({ type: "next" });
  });
  it("cờ TẮT ⇒ laServerAction không làm đổi quyết định", () => {
    for (const pathname of ["/portal/qua-tang", "/", "/lich-hoc", "/doi-mat-khau"]) {
      const cu = decideRoute({ ...PH, hostKind: "portal", pathname, phCuongCheDoiMatKhau: false });
      const moi = decideRoute({ ...PH, hostKind: "portal", pathname, mustChangePassword: true, laServerAction: true, phCuongCheDoiMatKhau: false });
      expect(moi).toEqual(cu);
    }
  });
});

describe("[FA-W5-RP-08] /doi-mat-khau ở host portal — giá trị TUYỆT ĐỐI (không chỉ so hai phía cùng mã)", () => {
  it("cờ TẮT: PH vào /doi-mat-khau ⇒ luật cũ (rewrite sang /portal/doi-mat-khau)", () => {
    expect(quyet({ hostKind: "portal", pathname: "/doi-mat-khau", phCuongCheDoiMatKhau: false })).toEqual({ type: "rewrite", path: "/portal/doi-mat-khau" });
  });
  it("cờ BẬT: PH (kể cả claim thiếu) vào /doi-mat-khau ⇒ next", () => {
    expect(quyet({ hostKind: "portal", pathname: "/doi-mat-khau", phCuongCheDoiMatKhau: true })).toEqual({ type: "next" });
  });
  it("cờ BẬT nhưng KHÔNG phải PH (nhân sự) ⇒ không dùng nhánh này (luật cũ)", () => {
    const nv = decideRoute({ hostKind: "portal", pathname: "/doi-mat-khau", role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"], sessionValid: true, phCuongCheDoiMatKhau: true });
    expect(nv).not.toEqual({ type: "next" });
  });
  it("host unknown (BRANCH 3): /doi-mat-khau không phải route admin ⇒ luật cũ của nhánh không đá/rewrite nó (claim cũ false vẫn tới được)", () => {
    expect(isAdminRoute("/doi-mat-khau")).toBe(false);
  });
});
