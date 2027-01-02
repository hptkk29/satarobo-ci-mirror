/** [KHOA-BE] Khoá chế độ trẻ em giữ ở máy chủ (Owner 02/01/2027, P0): tải lại, tab mới, gõ thẳng địa chỉ, gọi API / action đều không vượt được. */
import { describe, expect, it } from "vitest";
import type { HostKind } from "@/lib/auth/route-policy";
import { makeToken } from "./active-site-token";
import { docTokenKhoaBe, quyetDinhKhoaBe, taoTokenKhoaBe, type KhoaBe } from "./khoa-be";

const KHOA = "k".repeat(40);
const K: KhoaBe = { userId: "ph1", thanhVienId: "be1", trangThai: "lam", luuCau: false };
const hoi = (pathname: string, them: Partial<{ hostKind: HostKind; method: string; laServerAction: boolean }> = {}) => quyetDinhKhoaBe({ hostKind: "portal", pathname, method: "GET", laServerAction: false, ...them });
const VE_MAN_BE = { type: "redirectPath", path: "/portal/disc/lam-bai" };
const CHAN = { type: "deny", status: 403 };

describe("[KHOA-BE-01] token", () => {
  it("đọc lại đúng; sửa bé, sửa chữ ký, sai khoá, của tài khoản khác ⇒ không nhận", () => {
    const t = taoTokenKhoaBe(K, KHOA);
    expect(docTokenKhoaBe(t, "ph1", KHOA)).toEqual(K);
    expect(docTokenKhoaBe(t.replace("be1|ph1|be1", "be1|ph1|be2"), "ph1", KHOA)).toBeNull();
    expect(docTokenKhoaBe(t.slice(0, -2), "ph1", KHOA)).toBeNull();
    expect(docTokenKhoaBe(t, "ph1", "x".repeat(40))).toBeNull();
    expect(docTokenKhoaBe(t, "ph2", KHOA)).toBeNull();
    expect(docTokenKhoaBe(undefined, "ph1", KHOA)).toBeNull();
  });
  it("token ký cho việc khác (chế độ học sinh, vé đổi mã) không dùng chéo được", () => {
    expect(docTokenKhoaBe(makeToken("hv1|ph1|be1|lam|0", KHOA), "ph1", KHOA)).toBeNull();
    expect(docTokenKhoaBe(makeToken("be1|ph1|be1|mo|0", KHOA), "ph1", KHOA)).toBeNull();
  });
});

describe("[KHOA-BE-02] đang khoá: từ chối mặc định", () => {
  it.each(["/", "/portal", "/portal/disc", "/disc", "/portal/disc/bao-cao-cua-anh", "/portal/ho-so", "/hoc-phi", "/portal/hoc-sinh", "/portal/tinh-nang-chua-co"])("trang %s ⇒ về màn của bé", (p) => {
    expect(hoi(p)).toEqual(VE_MAN_BE);
  });
  it.each(["/api/portal/upload-url", "/api/disc/gi-do", "/api/hoa-don/1/tai-pdf", "/api/portal/disc/che-do-be/khac"])("API %s ⇒ 403", (p) => {
    expect(hoi(p)).toEqual(CHAN);
    expect(hoi(p, { hostKind: "admin" })).toEqual(CHAN);
    expect(hoi(p, { hostKind: "public" })).toEqual(CHAN);
  });
  it("Server Action bị chặn ở MỌI đường, kể cả trang của bé và trang công khai", () => {
    for (const p of ["/portal/disc/lam-bai", "/portal/disc", "/login", "/api/portal/disc/che-do-be", "/tu-sach", "/portal/x.png"]) expect(hoi(p, { method: "POST", laServerAction: true })).toEqual(CHAN);
  });
  it("trang của bé chỉ đọc: POST kiểu form (action không kèm header) ⇒ 403", () => {
    expect(hoi("/portal/disc/lam-bai", { method: "POST" })).toEqual(CHAN);
  });
});

describe("[KHOA-BE-03] những gì vẫn đi được", () => {
  it("trang và API của bé, tệp hạ tầng, đăng nhập / đăng xuất", () => {
    for (const p of ["/portal/disc/lam-bai", "/disc/lam-bai", "/_next/data/x", "/manifest.json", "/api/auth/session", "/login", "/dang-xuat"]) expect(hoi(p)).toBeNull();
    expect(hoi("/api/portal/disc/che-do-be", { method: "POST" })).toBeNull();
  });
  it("trang công khai và form để lại số vẫn dùng được; cổng và khu học online thì không", () => {
    for (const hostKind of ["public", "unknown"] as const) {
      expect(hoi("/tu-sach", { hostKind })).toBeNull();
      expect(hoi("/api/leads", { hostKind, method: "POST" })).toBeNull();
    }
    expect(hoi("/portal/disc", { hostKind: "unknown" })).toEqual(VE_MAN_BE);
    expect(hoi("/elearning/online", { hostKind: "public" })).toEqual({ type: "redirectHost", host: "portal", path: "/portal/disc/lam-bai", status: 307 });
  });
});
