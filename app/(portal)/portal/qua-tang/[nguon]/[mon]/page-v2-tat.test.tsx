// @vitest-environment node
/**
 * [KQ-MON-V2-*] FLAG-AUDIT-0512 L1 — `/portal/qua-tang/<nguon>/<mon>` khi cờ GGD V2 TẮT ⇒ 404 TRƯỚC phiên/DB/cấu hình quà. Chạy qua `@/lib/flags`, `kho-qua/quyen`
 * và `phien-mien-phi` THẬT (mock phiên, dữ liệu, registry màn). Không DB, không mạng.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  theQua: vi.fn(),
  timUser: vi.fn(),
  timLead: vi.fn(),
  cauHinh: vi.fn(),
  moi: vi.fn(),
  man: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NEXT_404"); }, redirect: () => { throw new Error("NEXT_REDIRECT"); } }));
vi.mock("next/headers", () => ({ headers: async () => new Map([["host", "test.satarobo.vn"]]) }));
vi.mock("@/lib/auth", () => ({ auth: m.auth }));
vi.mock("@/lib/auth/live-session", () => ({ checkSessionLiveness: async () => ({ live: true }) }));
vi.mock("@/lib/auth/phai-doi-mat-khau", () => ({ docPhaiDoiMatKhau: async () => false, duongDoiMatKhau: () => "/doi-mat-khau" }));
vi.mock("@/lib/db", () => ({ db: { user: { findFirst: m.timUser }, lead: { findMany: m.timLead } } }));
vi.mock("@/lib/goc-gia-dinh/doc-the-qua", () => ({ boQuaDaNhan: () => m.theQua() }));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaChoNguoiDaNhan: (n: string) => m.cauHinh(n), boQuaDeMoiVaCapMoi: m.moi }));
vi.mock("@/lib/portal/kho-qua/tai", () => ({ nguonTaiMon: () => null }));
vi.mock("@/components/portal/kho-qua/registry", () => ({ manMonKho: m.man }));
vi.mock("@/components/public/goc-gia-dinh/v2/phong", () => ({ LOP_GGD2: "ggd2" }));

import Page from "./page";

const CO = ["DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED", "GOC_GIA_DINH_V2_ENABLED"] as const;
const cu = Object.fromEntries(CO.map((k) => [k, process.env[k]]));
const mo = (nguon = "tu-sach", mon = "robot-giay") => Page({ params: Promise.resolve({ nguon, mon }) });

beforeEach(() => {
  process.env.DISC_ENABLED = process.env.SUC_KHOE_ENABLED = process.env.TU_SACH_ENABLED = "true"; // PROD hiện tại
  delete process.env.GOC_GIA_DINH_V2_ENABLED;
  m.auth.mockReset().mockResolvedValue({ user: { id: "u-ph", role: "PARENT", tokenVersion: 0 } });
  m.theQua.mockReset().mockResolvedValue(["tu-sach"]);
  m.timUser.mockReset().mockResolvedValue(null);
  m.timLead.mockReset().mockResolvedValue([]);
  m.cauHinh.mockReset().mockResolvedValue({ nguon: "tu-sach", ten: "Bộ", moTa: "", phienBan: "1", mon: [{ id: "robot-giay", ten: "Robot", moTa: "", quyMo: "1", loai: "in" }] });
  m.moi.mockReset().mockResolvedValue(null);
  m.man.mockReset().mockReturnValue({ loai: "dang-chuyen" });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  for (const k of CO) {
    if (cu[k] === undefined) delete process.env[k];
    else process.env[k] = cu[k];
  }
  vi.restoreAllMocks();
});

describe("[KQ-MON-V2] trang món quà theo cờ V2", () => {
  it.each([["vắng", undefined], ["false", "false"], ["TRUE (sai chữ hoa)", "TRUE"]])(
    "[KQ-MON-V2-01] V2 %s + tính năng bật + PH đăng nhập có thẻ quà ⇒ 404 TRƯỚC phiên/cấu hình/DB",
    async (_ten, v2) => {
      if (v2 !== undefined) process.env.GOC_GIA_DINH_V2_ENABLED = v2;
      await expect(mo()).rejects.toThrow("NEXT_404");
      expect(m.auth).not.toHaveBeenCalled();
      expect(m.cauHinh).not.toHaveBeenCalled();
      expect(m.theQua).not.toHaveBeenCalled();
      expect(m.timUser).not.toHaveBeenCalled();
      expect(m.moi).not.toHaveBeenCalled();
    },
  );
  it("[KQ-MON-V2-02] V2 bật + có quyền ⇒ vào được (không 404); chưa đăng nhập ⇒ /login", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    await expect(mo()).resolves.toBeTruthy();
    expect(m.auth).toHaveBeenCalled();
    m.auth.mockResolvedValueOnce(null);
    await expect(mo()).rejects.toThrow("NEXT_REDIRECT");
  });
});
