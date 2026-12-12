// @vitest-environment node
/**
 * [XMSDT-ACT-*] HF6 W4 — cổng của hai action «Xác minh SĐT để nhận quà»: cờ (vị từ hộp quà) · phiên PARENT · chế độ học sinh · trần IP.
 * `userId` CHỈ từ phiên. Không DB/OTP thật.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  // Giống `docPhienMienPhi` thật ở bước đầu: cờ tắt ⇒ CO_TAT (không phiên, không DB).
  phien: vi.fn(async (co: boolean) => (co ? { ok: true, userId: "u-phien" } : { ok: false, loai: "CO_TAT" }) as { ok: true; userId: string } | { ok: false; loai: string }),
  hocSinh: vi.fn(async () => false),
  rateLimit: vi.fn(async (_a: { key: string; max: number; windowMs: number }) => ({ success: true })),
  gui: vi.fn(async (_a: Record<string, unknown>) => ({ ok: true as const, cooldownSec: 60 }) as { ok: boolean; cooldownSec?: number; thongBao?: string }),
  xacNhan: vi.fn(async (_a: Record<string, unknown>) => ({ ok: true as const }) as { ok: boolean; thongBao?: string }),
  revalidate: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: M.revalidate }));
vi.mock("@/lib/portal/phien-mien-phi", () => ({ docPhienMienPhi: M.phien }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: M.hocSinh }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: M.rateLimit }));
vi.mock("@/lib/audit/headers", () => ({ getRequestMetadata: async () => ({ ip: "203.0.113.7" }) }));
vi.mock("@/lib/settings/service", () => ({ getSetting: async (k: string) => (k === "otp.ipMaxPerHour" ? 10 : 60) }));
vi.mock("@/lib/parents/xac-minh-sdt", () => ({ guiMaXacMinhSdt: M.gui, xacNhanSdt: M.xacNhan }));
vi.mock("@/lib/parents/xac-minh-sdt-prisma", () => ({ taoXacMinhSdtDeps: () => ({ marker: "deps-gia" }) }));

import { guiMaXacMinhSdtAction, xacNhanSdtAction } from "./actions";

const CO = ["DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED", "GOC_GIA_DINH_V2_ENABLED"] as const;
const cu = Object.fromEntries(CO.map((k) => [k, process.env[k]]));
beforeEach(() => {
  for (const k of CO) delete process.env[k];
  process.env.TU_SACH_ENABLED = "true";
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
});
afterEach(() => {
  for (const k of CO) {
    if (cu[k] === undefined) delete process.env[k];
    else process.env[k] = cu[k];
  }
  vi.clearAllMocks();
});

describe("[XMSDT-ACT-00] FLAG-AUDIT-0512 L4: cờ V2 TẮT ⇒ không OTP Zalo, không ghi dữ liệu (chạy qua `@/lib/flags` THẬT)", () => {
  // PROD hiện: DISC/TU_SACH/SUC_KHOE = true, GOC_GIA_DINH_V2_ENABLED vắng.
  it.each([["vắng", undefined], ["false", "false"], ["TRUE (sai chữ hoa)", "TRUE"]])("3 cờ tính năng bật + V2 %s ⇒ cả hai action từ chối trước mọi tác dụng phụ", async (_ten, v2) => {
    process.env.DISC_ENABLED = "true";
    process.env.SUC_KHOE_ENABLED = "true";
    process.env.TU_SACH_ENABLED = "true";
    if (v2 === undefined) delete process.env.GOC_GIA_DINH_V2_ENABLED;
    else process.env.GOC_GIA_DINH_V2_ENABLED = v2;
    expect((await guiMaXacMinhSdtAction("0905123456")).ok).toBe(false);
    expect((await xacNhanSdtAction({ soDienThoai: "0905123456", ma: "123456" })).ok).toBe(false);
    expect(M.phien).toHaveBeenCalledTimes(2);
    for (const c of M.phien.mock.calls) expect(c[0]).toBe(false);
    expect(M.hocSinh).not.toHaveBeenCalled();
    expect(M.rateLimit).not.toHaveBeenCalled();
    expect(M.gui).not.toHaveBeenCalled(); // KHÔNG gửi OTP Zalo
    expect(M.xacNhan).not.toHaveBeenCalled(); // KHÔNG đổi User.phone / phoneVerifiedAt
    expect(M.revalidate).not.toHaveBeenCalled();
  });
  it("V2 bật nhưng cả ba cờ tính năng tắt ⇒ vẫn từ chối (kho quà không có bộ nào để nhận)", async () => {
    for (const k of ["DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED"] as const) delete process.env[k];
    expect((await guiMaXacMinhSdtAction(null)).ok).toBe(false);
    expect(M.gui).not.toHaveBeenCalled();
  });
  it("V2 bật + một cờ tính năng bật ⇒ qua cổng cờ, dịch vụ được gọi (hồi quy luồng ON)", async () => {
    expect((await guiMaXacMinhSdtAction(null)).ok).toBe(true);
    expect(M.gui).toHaveBeenCalledTimes(1);
    expect((await xacNhanSdtAction({ soDienThoai: null, ma: "123456" })).ok).toBe(true);
    expect(M.xacNhan).toHaveBeenCalledTimes(1);
  });
});

describe("[XMSDT-ACT-01] cổng", () => {
  it("cờ = V2 ∧ (DISC ∨ Sức khỏe ∨ Tủ sách) được truyền vào docPhienMienPhi", async () => {
    await guiMaXacMinhSdtAction(null);
    expect(M.phien).toHaveBeenLastCalledWith(true);
    delete process.env.TU_SACH_ENABLED;
    M.phien.mockResolvedValueOnce({ ok: false, loai: "CO_TAT" });
    await guiMaXacMinhSdtAction(null);
    expect(M.phien).toHaveBeenLastCalledWith(false);
  });
  it("phiên không hợp lệ / chế độ học sinh ⇒ từ chối, không chạm giới hạn/dịch vụ", async () => {
    M.phien.mockResolvedValueOnce({ ok: false, loai: "CHUA_DANG_NHAP" });
    expect((await guiMaXacMinhSdtAction("0905123456")).ok).toBe(false);
    M.hocSinh.mockResolvedValueOnce(true);
    expect((await xacNhanSdtAction({ soDienThoai: null, ma: "123456" })).ok).toBe(false);
    expect(M.rateLimit).not.toHaveBeenCalled();
    expect(M.gui).not.toHaveBeenCalled();
    expect(M.xacNhan).not.toHaveBeenCalled();
  });
  it("trần IP chặn trước dịch vụ ở cả hai bước; khoá không chứa SĐT", async () => {
    M.rateLimit.mockResolvedValueOnce({ success: false });
    expect((await guiMaXacMinhSdtAction("0905123456")).error).toMatch(/quá nhiều lần/);
    M.rateLimit.mockResolvedValueOnce({ success: false });
    expect((await xacNhanSdtAction({ soDienThoai: "0905123456", ma: "123456" })).error).toMatch(/quá nhiều lần/);
    expect(M.gui).not.toHaveBeenCalled();
    expect(M.xacNhan).not.toHaveBeenCalled();
    for (const c of M.rateLimit.mock.calls) expect(c[0].key).not.toContain("0905123456");
  });
});

describe("[XMSDT-ACT-02] userId CHỈ từ phiên", () => {
  it("dịch vụ nhận userId của phiên; input lạ có userId bị bỏ qua", async () => {
    await guiMaXacMinhSdtAction("0905123456");
    expect(M.gui.mock.calls[0]![0]).toMatchObject({ userId: "u-phien", sdtRaw: "0905123456", deps: { marker: "deps-gia" } });
    await xacNhanSdtAction({ soDienThoai: null, ma: "123456", userId: "u-khac" } as unknown as { soDienThoai: null; ma: string });
    expect(M.xacNhan.mock.calls[0]![0]).toMatchObject({ userId: "u-phien", sdtRaw: null, ma: "123456" });
    expect(M.revalidate).toHaveBeenCalledWith("/portal/qua-tang");
  });
});
