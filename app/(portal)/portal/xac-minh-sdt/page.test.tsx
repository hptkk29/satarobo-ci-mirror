// @vitest-environment node
/**
 * [XMSDT-PG-*] FLAG-AUDIT-0512 L4 — trang `/portal/xac-minh-sdt` khi cờ GGD V2 TẮT ⇒ 404 TRƯỚC phiên/DB (không đọc trạng thái SĐT, không dựng form gửi OTP Zalo).
 * Chạy qua `@/lib/flags` + `phien-mien-phi` THẬT. Không DB, không mạng.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ auth: vi.fn(), hocSinh: vi.fn(), trangThai: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NEXT_404"); }, redirect: (u: string) => { throw new Error(`NEXT_REDIRECT:${u}`); } }));
vi.mock("@/lib/auth", () => ({ auth: m.auth }));
vi.mock("@/lib/auth/live-session", () => ({ checkSessionLiveness: async () => ({ live: true }) }));
vi.mock("@/lib/auth/phai-doi-mat-khau", () => ({ docPhaiDoiMatKhau: async () => false, duongDoiMatKhau: () => "/doi-mat-khau" }));
vi.mock("@/lib/auth/route-policy", () => ({ dichCongSauDangNhap: () => null }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: m.hocSinh }));
vi.mock("@/lib/parents/xac-minh-sdt-prisma", () => ({ docTrangThaiSdtCuaToi: m.trangThai }));
vi.mock("./xac-minh-sdt-form", () => ({ XacMinhSdtForm: () => null }));

import Page from "./page";

const CO = ["DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED", "GOC_GIA_DINH_V2_ENABLED"] as const;
const cu = Object.fromEntries(CO.map((k) => [k, process.env[k]]));
const mo = () => Page({ searchParams: Promise.resolve({}) });

beforeEach(() => {
  process.env.DISC_ENABLED = process.env.SUC_KHOE_ENABLED = process.env.TU_SACH_ENABLED = "true"; // PROD hiện tại
  delete process.env.GOC_GIA_DINH_V2_ENABLED;
  m.auth.mockReset().mockResolvedValue({ user: { id: "u-ph", role: "PARENT", tokenVersion: 0 } });
  m.hocSinh.mockReset().mockResolvedValue(false);
  m.trangThai.mockReset().mockResolvedValue({ trangThai: "CHUA_XAC_MINH", soChe: "0905 *** 456" });
});
afterEach(() => {
  for (const k of CO) {
    if (cu[k] === undefined) delete process.env[k];
    else process.env[k] = cu[k];
  }
});

describe("[XMSDT-PG] trang xác minh SĐT theo cờ V2", () => {
  it.each([["vắng", undefined], ["false", "false"], ["TRUE (sai chữ hoa)", "TRUE"]])("[XMSDT-PG-01] 3 cờ tính năng bật + V2 %s ⇒ 404, không phiên, không đọc trạng thái SĐT", async (_ten, v2) => {
    if (v2 !== undefined) process.env.GOC_GIA_DINH_V2_ENABLED = v2;
    await expect(mo()).rejects.toThrow("NEXT_404");
    expect(m.auth).not.toHaveBeenCalled();
    expect(m.trangThai).not.toHaveBeenCalled();
  });
  it("[XMSDT-PG-02] V2 bật ⇒ PH đăng nhập thấy trang; chưa đăng nhập ⇒ /login; sai vai ⇒ /login (không mở khi quyền sai)", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    await expect(mo()).resolves.toBeTruthy();
    expect(m.trangThai).toHaveBeenCalledWith("u-ph");
    m.auth.mockResolvedValueOnce(null);
    await expect(mo()).rejects.toThrow("NEXT_REDIRECT:/login");
    m.auth.mockResolvedValueOnce({ user: { id: "u-nv", role: "SALES_CSM", tokenVersion: 0 } });
    await expect(mo()).rejects.toThrow("NEXT_REDIRECT:/login");
  });
});
