// @vitest-environment node
/** FA W4 F-OOS-1 — nhận bài DISC: số do TK GIA ĐÌNH giữ ⇒ không email dự phòng + bắt buộc bằng chứng Zalo. Dữ liệu GIẢ. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  fa: false as boolean | "loi",
  zalo: true,
  requestOtp: vi.fn(async (_a: Record<string, unknown>) => ({ ok: true })),
  verify: vi.fn(async (_a: Record<string, unknown>) => ({ ok: true, otpId: "otp1", userId: null }) as { ok: boolean; otpId?: string; userId?: string | null; error?: string }),
}));
vi.mock("server-only", () => ({}));
vi.mock("bcryptjs", () => ({ default: { hash: async (m: string) => `h(${m})` } }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }));
vi.mock("@/lib/otp/service", () => ({ requestOtp: M.requestOtp, verifyAndConsumeOtp: M.verify }));
vi.mock("@/lib/security/signing-key", () => ({ getSigningSecret: () => "khoa-thu-nghiem-gia-0123456789abcdef0123" }));
vi.mock("./crm-that", () => ({ xacNhanTiepThiSauNhan: vi.fn(), ghiReferralSauNhan: vi.fn() }));
vi.mock("./crm-email", () => ({ gatEmailDaXacMinhChoLead: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/parents/dau-fa", () => ({
  coDauFaTheoSdtHeThong: async () => {
    if (M.fa === "loi") throw new Error("db");
    return M.fa;
  },
}));
vi.mock("@/lib/parents/bang-chung-sdt", () => ({ maDaGuiQuaZaloToiSo: async () => M.zalo }));

import { taoNhanDeps } from "./nhan-prisma";

const SDT = "84912345678";

describe("[FA-OOS1-DISC] nhận bài DISC cho số do TK gia đình giữ", () => {
  beforeEach(() => {
    M.fa = false;
    M.zalo = true;
    M.requestOtp.mockClear();
    M.verify.mockClear();
    M.verify.mockResolvedValue({ ok: true, otpId: "otp1", userId: null });
  });

  it("[FA-OOS1-D1] số KHÔNG thuộc TK gia đình ⇒ hành vi cũ: có email dự phòng, không đòi Zalo", async () => {
    const d = taoNhanDeps();
    await d.otp.yeuCau(SDT);
    expect(M.requestOtp).toHaveBeenCalledWith(expect.objectContaining({ target: SDT, purpose: "DISC_CLAIM", khongDuPhongEmail: false }));
    M.zalo = false;
    expect(await d.otp.xacMinh(SDT, "123456")).toEqual({ ok: true });
  });

  it("[FA-OOS1-D2] số thuộc TK gia đình ⇒ KHÔNG email dự phòng", async () => {
    M.fa = true;
    await taoNhanDeps().otp.yeuCau(SDT);
    expect(M.requestOtp).toHaveBeenCalledWith(expect.objectContaining({ khongDuPhongEmail: true }));
  });

  it("[FA-OOS1-D3] TK gia đình + mã chưa từng gửi qua Zalo (email dự phòng / quầy) ⇒ TỪ CHỐI dù mã đúng", async () => {
    M.fa = true;
    M.zalo = false;
    expect(await taoNhanDeps().otp.xacMinh(SDT, "123456")).toEqual({ ok: false, error: "Mã không đúng" });
  });

  it("[FA-OOS1-D4] TK gia đình + mã gửi qua Zalo ⇒ qua", async () => {
    M.fa = true;
    expect(await taoNhanDeps().otp.xacMinh(SDT, "123456")).toEqual({ ok: true });
  });

  it("[FA-OOS1-D5] không kiểm được dấu (lỗi DB) ⇒ phía chặt: không email dự phòng, đòi Zalo", async () => {
    M.fa = "loi";
    const d = taoNhanDeps();
    await d.otp.yeuCau(SDT);
    expect(M.requestOtp).toHaveBeenCalledWith(expect.objectContaining({ khongDuPhongEmail: true }));
    M.zalo = false;
    expect(await d.otp.xacMinh(SDT, "123456")).toEqual({ ok: false, error: "Mã không đúng" });
  });

  it("[FA-OOS1-D6] mã sai ⇒ lỗi gốc, không hỏi bằng chứng Zalo", async () => {
    M.fa = true;
    M.verify.mockResolvedValue({ ok: false, error: "Mã sai" });
    expect(await taoNhanDeps().otp.xacMinh(SDT, "000000")).toEqual({ ok: false, error: "Mã sai" });
  });
});
