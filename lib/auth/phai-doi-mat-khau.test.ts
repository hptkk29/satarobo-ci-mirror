// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * [FA-W5-DB] Tầng THẨM QUYỀN của cưỡng chế đổi mật khẩu PH — đọc DB, không tin JWT.
 *  - Cờ V2 TẮT ⇒ false và KHÔNG chạm DB (PROD không thêm truy vấn).
 *  - FAIL-CLOSED: không có bản ghi ⇒ true (chặn). Lỗi DB ⇒ ném (không đoán «không bị buộc»).
 *  - `yeuCauDaDoiMatKhau` ⇒ redirect /doi-mat-khau (KHÔNG /login: tránh vòng lặp host portal).
 */
const h = vi.hoisted(() => ({
  findUnique: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT:${to}`);
  }),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: h.findUnique } } }));
vi.mock("next/navigation", () => ({ redirect: h.redirect }));

import { docPhaiDoiMatKhau, duongDoiMatKhau, yeuCauDaDoiMatKhau } from "./phai-doi-mat-khau";

beforeEach(() => {
  h.findUnique.mockReset();
  h.redirect.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe("[FA-W5-DB-01] cờ V2 tắt ⇒ không chạm DB", () => {
  it("trả false, 0 truy vấn", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    h.findUnique.mockResolvedValue({ mustChangePassword: true });
    expect(await docPhaiDoiMatKhau("u_tat")).toBe(false);
    expect(h.findUnique).not.toHaveBeenCalled();
    await expect(yeuCauDaDoiMatKhau("u_tat")).resolves.toBeUndefined();
    expect(h.redirect).not.toHaveBeenCalled();
  });
});

describe("[FA-W5-DB-02] cờ V2 bật — fail-closed", () => {
  beforeEach(() => vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true"));

  it("DB nói true ⇒ true; chỉ chọn đúng cột mustChangePassword theo id", async () => {
    h.findUnique.mockResolvedValue({ mustChangePassword: true });
    expect(await docPhaiDoiMatKhau("u_1")).toBe(true);
    expect(h.findUnique).toHaveBeenCalledWith({ where: { id: "u_1" }, select: { mustChangePassword: true } });
  });
  it("DB nói false ⇒ false", async () => {
    h.findUnique.mockResolvedValue({ mustChangePassword: false });
    expect(await docPhaiDoiMatKhau("u_2")).toBe(false);
  });
  it("⚠️ KHÔNG có bản ghi ⇒ true (fail-closed)", async () => {
    h.findUnique.mockResolvedValue(null);
    expect(await docPhaiDoiMatKhau("u_3")).toBe(true);
  });
  it("⚠️ cột không phải boolean true (undefined) ⇒ KHÔNG coi là bị buộc, nhưng bản ghi mất ⇒ chặn", async () => {
    h.findUnique.mockResolvedValue({});
    expect(await docPhaiDoiMatKhau("u_4")).toBe(false);
  });
  it("lỗi DB ⇒ ném, không nuốt thành false", async () => {
    h.findUnique.mockRejectedValue(new Error("pooler chập"));
    await expect(docPhaiDoiMatKhau("u_5")).rejects.toThrow("pooler chập");
  });
  it("yeuCauDaDoiMatKhau: bị buộc ⇒ redirect /doi-mat-khau (không /login)", async () => {
    h.findUnique.mockResolvedValue({ mustChangePassword: true });
    await expect(yeuCauDaDoiMatKhau("u_6", "/portal/qua-tang")).rejects.toThrow("NEXT_REDIRECT:/doi-mat-khau?callbackUrl=%2Fportal%2Fqua-tang");
    expect(h.redirect.mock.calls[0]?.[0]).not.toContain("/login");
  });
  it("yeuCauDaDoiMatKhau: không bị buộc ⇒ đi tiếp", async () => {
    h.findUnique.mockResolvedValue({ mustChangePassword: false });
    await expect(yeuCauDaDoiMatKhau("u_7")).resolves.toBeUndefined();
  });
});

describe("[FA-W5-DB-03] duongDoiMatKhau — callbackUrl độc bị nắn", () => {
  it("không có / rỗng ⇒ /doi-mat-khau", () => {
    expect(duongDoiMatKhau()).toBe("/doi-mat-khau");
    expect(duongDoiMatKhau("")).toBe("/doi-mat-khau");
  });
  it("//evil, https://evil, <backslash>evil, tab ⇒ không mang ra ngoài", () => {
    const BS = String.fromCharCode(92);
    for (const x of ["//evil.example/x", "https://evil.example/x", `/${BS}evil.example`, "/\t/evil.example"]) {
      const d = duongDoiMatKhau(x);
      expect(d.startsWith("/doi-mat-khau")).toBe(true);
      // Đích (nếu còn) sau khi giải mã chỉ là MỘT đường nội bộ: đúng một `/` đầu, không scheme, không `\`, không tab/CR/LF ⇒ không ra khỏi host.
      const cb = new URL(d, "https://hocvien.satarobo.vn").searchParams.get("callbackUrl");
      if (cb !== null) {
        expect(cb.startsWith("/")).toBe(true);
        expect(cb.startsWith("//")).toBe(false);
        expect(cb).not.toMatch(/^[a-z][a-z0-9+.-]*:/i);
        expect(cb.includes(BS) || /[\t\r\n]/.test(cb)).toBe(false);
      }
      expect(new URL(d, "https://hocvien.satarobo.vn").origin).toBe("https://hocvien.satarobo.vn");
    }
  });
  it("không tự trỏ về chính /doi-mat-khau (chống vòng lặp)", () => {
    expect(duongDoiMatKhau("/doi-mat-khau")).toBe("/doi-mat-khau");
    expect(duongDoiMatKhau("/doi-mat-khau?callbackUrl=%2Fportal")).toBe("/doi-mat-khau");
  });
});
