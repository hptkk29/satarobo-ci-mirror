// @vitest-environment node
/**
 * [KQ-TAI-V2-*] FLAG-AUDIT-0512 L1 — route tải kho quà khi cờ GGD V2 TẮT. Chạy qua `@/lib/flags` + `kho-qua/quyen` THẬT (chỉ mock dữ liệu/phiên),
 * để gỡ cổng V2 khỏi `quyen.ts` làm test ĐỎ. Không DB, không mạng.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  rateLimit: vi.fn(),
  hocSinh: vi.fn(),
  phucVu: vi.fn(),
  theQua: vi.fn(),
  timUser: vi.fn(),
  timLead: vi.fn(),
  cauHinh: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ auth: m.auth }));
vi.mock("@/lib/auth/live-session", () => ({ checkSessionLiveness: async () => ({ live: true }) }));
vi.mock("@/lib/auth/phai-doi-mat-khau", () => ({ docPhaiDoiMatKhau: async () => false, duongDoiMatKhau: () => "/doi-mat-khau" }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: m.hocSinh }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); }, redirect: () => { throw new Error("redirect"); } }));
vi.mock("@/lib/db", () => ({ db: { user: { findFirst: m.timUser }, lead: { findMany: m.timLead } } }));
vi.mock("@/lib/goc-gia-dinh/doc-the-qua", () => ({ boQuaDaNhan: () => m.theQua() }));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaChoNguoiDaNhan: (n: string) => m.cauHinh(n) }));
vi.mock("@/lib/portal/kho-qua/tai", () => ({
  nguonTaiMon: (nguon: string, id: string) => (nguon === "tu-sach" && id === "robot-giay" ? { tep: ["robot-giay.pdf"], phucVu: m.phucVu } : null),
}));

import { GET } from "./[nguon]/[mon]/[tep]/route";

const goi = () => GET(new Request("http://localhost/x"), { params: Promise.resolve({ nguon: "tu-sach", mon: "robot-giay", tep: "robot-giay.pdf" }) });
const CO = ["DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED", "GOC_GIA_DINH_V2_ENABLED"] as const;
const cu = Object.fromEntries(CO.map((k) => [k, process.env[k]]));

beforeEach(() => {
  // PROD hiện tại: ba cờ tính năng bật, V2 vắng.
  process.env.DISC_ENABLED = process.env.SUC_KHOE_ENABLED = process.env.TU_SACH_ENABLED = "true";
  delete process.env.GOC_GIA_DINH_V2_ENABLED;
  m.auth.mockReset().mockResolvedValue({ user: { id: "u-ph", role: "PARENT", tokenVersion: 0 } });
  m.rateLimit.mockReset().mockResolvedValue({ success: true });
  m.hocSinh.mockReset().mockResolvedValue(false);
  m.theQua.mockReset().mockResolvedValue(["tu-sach"]); // PH ĐÃ có thẻ quà trên máy — vẫn không được mở khi V2 tắt
  m.timUser.mockReset().mockResolvedValue({ phone: "84905123456", phoneVerifiedAt: new Date("2026-12-01T00:00:00Z") });
  m.timLead.mockReset().mockResolvedValue([{ familyGifts: ["tu-sach"] }]);
  m.cauHinh.mockReset().mockResolvedValue({ nguon: "tu-sach", ten: "Bộ", moTa: "", phienBan: "1", mon: [{ id: "robot-giay" }] });
  m.phucVu.mockReset().mockResolvedValue({ duLieu: new Uint8Array([37, 80, 68, 70]), contentType: "application/pdf", tenTai: "Robot giấy.pdf" });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  for (const k of CO) {
    if (cu[k] === undefined) delete process.env[k];
    else process.env[k] = cu[k];
  }
  vi.restoreAllMocks();
});

describe("[KQ-TAI-V2] cổng V2 của route tải", () => {
  it.each([["vắng", undefined], ["false", "false"], ["TRUE (sai chữ hoa)", "TRUE"]])(
    "[KQ-TAI-V2-01] V2 %s + tính năng bật + PH đăng nhập CÓ quyền ⇒ 404 TRƯỚC phiên/DB/tệp (không tác dụng phụ)",
    async (_ten, v2) => {
      if (v2 !== undefined) process.env.GOC_GIA_DINH_V2_ENABLED = v2;
      const r = await goi();
      expect(r.status).toBe(404);
      expect(m.auth).not.toHaveBeenCalled();
      expect(m.rateLimit).not.toHaveBeenCalled();
      expect(m.theQua).not.toHaveBeenCalled();
      expect(m.timUser).not.toHaveBeenCalled();
      expect(m.timLead).not.toHaveBeenCalled();
      expect(m.cauHinh).not.toHaveBeenCalled();
      expect(m.phucVu).not.toHaveBeenCalled();
    },
  );
  it("[KQ-TAI-V2-02] V2 bật + có quyền ⇒ 200 tệp (hồi quy luồng ON)", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    const r = await goi();
    expect(r.status).toBe(200);
    expect(m.phucVu).toHaveBeenCalledTimes(1);
  });
  it("[KQ-TAI-V2-03] V2 bật + chưa đăng nhập ⇒ 401; V2 bật + sai vai ⇒ 401 (không mở khi quyền sai)", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    m.auth.mockResolvedValueOnce(null);
    expect((await goi()).status).toBe(401);
    m.auth.mockResolvedValueOnce({ user: { id: "u-nv", role: "SALES_CSM", tokenVersion: 0 } });
    expect((await goi()).status).toBe(401);
    expect(m.phucVu).not.toHaveBeenCalled();
  });
  it("[KQ-TAI-V2-04] V2 bật nhưng bộ chưa có quyền ⇒ 404, không phục vụ tệp", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    m.theQua.mockResolvedValue([]);
    m.timLead.mockResolvedValue([]);
    expect((await goi()).status).toBe(404);
    expect(m.phucVu).not.toHaveBeenCalled();
  });
});
