// @vitest-environment node
/**
 * [FA-W5-CONG] Hai cổng DÙNG CHUNG của cổng PH (nền của hàng chục trang/action/route) phải chặn PH còn bị buộc đổi mật khẩu:
 *  • `getPortalContext`: `redirect` /doi-mat-khau — KHÔNG trả `null` (null ⇒ nơi gọi `redirect("/login")` ⇒ vòng lặp ở host portal) và KHÔNG đọc dữ liệu con.
 *  • `docPhienMienPhi`: `{ ok:false, loai:"PHAI_DOI_MAT_KHAU" }`; route/action rẽ nhánh «không phải CO_TAT» ⇒ 401/lỗi chung; `yeuCauPhienMienPhi` ⇒ /doi-mat-khau.
 *  • Cờ tắt (không bị buộc) ⇒ đi tiếp y hệt cũ.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  auth: vi.fn(),
  docPhai: vi.fn(),
  live: vi.fn(async (_id: string, _tv: number | undefined) => ({ live: true }) as { live: true } | { live: false; reason: string }),
  yeuCau: vi.fn(),
  studentFindMany: vi.fn(async () => [] as unknown[]),
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT:${to}`);
  }),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  redirect: h.redirect,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/auth", () => ({ auth: h.auth }));
vi.mock("@/lib/auth/live-session", () => ({ checkSessionLiveness: h.live }));
vi.mock("@/lib/db", () => ({ db: { student: { findMany: h.studentFindMany } } }));
vi.mock("@/lib/auth/phai-doi-mat-khau", () => ({
  docPhaiDoiMatKhau: h.docPhai,
  yeuCauDaDoiMatKhau: h.yeuCau,
  duongDoiMatKhau: () => "/doi-mat-khau",
}));
vi.mock("@/lib/portal/active-site-token", () => ({ makeToken: vi.fn(), verifyToken: vi.fn(() => null) }));
vi.mock("@/lib/portal/hv-token", () => ({ HV_COOKIE: "hv", docTokenCheDo: vi.fn(() => null) }));
vi.mock("@/lib/security/signing-key", () => ({ getSigningSecret: () => "x".repeat(32) }));

import { getPortalContext } from "./session";
import { docPhienMienPhi, yeuCauPhienMienPhi } from "./phien-mien-phi";

const PH = { user: { id: "ph1", role: "PARENT", roles: ["PARENT"] } };

beforeEach(() => {
  h.auth.mockReset().mockResolvedValue(PH);
  h.docPhai.mockReset().mockResolvedValue(false);
  h.yeuCau.mockReset().mockResolvedValue(undefined);
  h.studentFindMany.mockClear();
  h.redirect.mockClear();
});

describe("[FA-W5-CONG-01] getPortalContext", () => {
  it("⚠️ PH bị buộc đổi mật khẩu ⇒ REDIRECT (không trả null), và KHÔNG chạm dữ liệu con", async () => {
    h.yeuCau.mockRejectedValue(new Error("NEXT_REDIRECT:/doi-mat-khau"));
    await expect(getPortalContext()).rejects.toThrow("NEXT_REDIRECT:/doi-mat-khau");
    expect(h.yeuCau).toHaveBeenCalledWith("ph1");
    expect(h.studentFindMany).not.toHaveBeenCalled();
  });
  it("không bị buộc ⇒ đi tiếp tới đọc con (hành vi cũ)", async () => {
    await getPortalContext();
    expect(h.yeuCau).toHaveBeenCalledTimes(1);
    expect(h.studentFindMany).toHaveBeenCalled();
  });
  it("chưa đăng nhập / không phải PH ⇒ null, không hỏi cổng", async () => {
    h.auth.mockResolvedValue(null);
    expect(await getPortalContext()).toBeNull();
    h.auth.mockResolvedValue({ user: { id: "n1", role: "SUPER_ADMIN" } });
    expect(await getPortalContext()).toBeNull();
    expect(h.yeuCau).not.toHaveBeenCalled();
  });
});

describe("[FA-W5-CONG-02] docPhienMienPhi / yeuCauPhienMienPhi", () => {
  it("N1 (L5-D): phiên đã CHẾT (tokenVersion lệch / khoá) ⇒ CHUA_DANG_NHAP, không hỏi cổng đổi mật khẩu; tokenVersion của phiên được chuyển cho helper", async () => {
    h.auth.mockResolvedValue({ user: { id: "ph1", role: "PARENT", tokenVersion: 3 } });
    h.live.mockResolvedValueOnce({ live: false, reason: "session-invalidated" });
    expect(await docPhienMienPhi(true)).toEqual({ ok: false, loai: "CHUA_DANG_NHAP" });
    expect(h.live).toHaveBeenCalledWith("ph1", 3);
    expect(h.docPhai).not.toHaveBeenCalled();
  });
  it("bị buộc ⇒ PHAI_DOI_MAT_KHAU (không ok, không userId)", async () => {
    h.docPhai.mockResolvedValue(true);
    expect(await docPhienMienPhi(true)).toEqual({ ok: false, loai: "PHAI_DOI_MAT_KHAU" });
  });
  it("không bị buộc ⇒ ok", async () => {
    expect(await docPhienMienPhi(true)).toEqual({ ok: true, userId: "ph1" });
  });
  it("cờ tính năng tắt ⇒ CO_TAT TRƯỚC khi chạm phiên/DB (thứ tự cũ giữ nguyên)", async () => {
    expect(await docPhienMienPhi(false)).toEqual({ ok: false, loai: "CO_TAT" });
    expect(h.auth).not.toHaveBeenCalled();
    expect(h.docPhai).not.toHaveBeenCalled();
  });
  it("không phải PH ⇒ CHUA_DANG_NHAP, không hỏi cổng", async () => {
    h.auth.mockResolvedValue({ user: { id: "n1", role: "SUPER_ADMIN" } });
    expect(await docPhienMienPhi(true)).toEqual({ ok: false, loai: "CHUA_DANG_NHAP" });
    expect(h.docPhai).not.toHaveBeenCalled();
  });
  it("yeuCauPhienMienPhi: bị buộc ⇒ redirect /doi-mat-khau, KHÔNG /login", async () => {
    h.docPhai.mockResolvedValue(true);
    await expect(yeuCauPhienMienPhi(true)).rejects.toThrow("NEXT_REDIRECT:/doi-mat-khau");
    expect(h.redirect.mock.calls[0]?.[0]).not.toBe("/login");
  });
});
