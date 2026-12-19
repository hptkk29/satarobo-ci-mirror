// @vitest-environment node
/** FA W4 F-OOS-1 — đổi SĐT đăng nhập của TK GIA ĐÌNH: không email dự phòng + bắt buộc bằng chứng Zalo. Dữ liệu GIẢ. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  fa: false as boolean | "loi",
  zalo: true,
  requestOtp: vi.fn(async (_a: Record<string, unknown>) => ({ ok: true, cooldownSec: 60 })),
  verify: vi.fn(async (_a: Record<string, unknown>) => ({ ok: true, otpId: "otp1", userId: "u1" }) as { ok: boolean; otpId?: string; userId?: string | null; error?: string }),
  capNhat: vi.fn(async (_a: unknown) => ({})),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/phone", () => ({ canonicalPhone: (p: string) => (/^(0|84)9\d{8}$/.test(p) ? `84${p.replace(/^(0|84)/, "")}` : null) }));
vi.mock("@/lib/otp/service", () => ({ requestOtp: M.requestOtp, verifyAndConsumeOtp: M.verify }));
vi.mock("@/lib/otp/messages", () => ({ describeOtpSendError: () => ({ message: "x" }) }));
vi.mock("@/lib/audit/log", () => ({ logUserAudit: async () => {} }));
vi.mock("@/lib/portal/ghi-ho-so-ph", () => ({ ghiPhTrongTx: async () => {} }));
vi.mock("@/lib/parents/mat-khau-khoi-tao", () => ({
  coDauFaHeThong: async () => {
    if (M.fa === "loi") throw new Error("db");
    return M.fa;
  },
}));
vi.mock("@/lib/parents/bang-chung-sdt", () => ({ maDaGuiQuaZaloToiSo: async () => M.zalo }));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique: async () => null, findFirst: async () => null },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({ user: { update: M.capNhat } }),
  },
}));

import { confirmParentPhoneChange, requestParentPhoneChange } from "./phone-change";

describe("[FA-OOS1-PC] đổi SĐT của TK gia đình", () => {
  beforeEach(() => {
    M.fa = false;
    M.zalo = true;
    M.requestOtp.mockClear();
    M.capNhat.mockClear();
    M.verify.mockResolvedValue({ ok: true, otpId: "otp1", userId: "u1" });
  });

  it("[FA-OOS1-P1] TK thường ⇒ còn email dự phòng, không đòi Zalo: mã rơi về email vẫn ĐỔI được số nhưng KHÔNG đặt phoneVerifiedAt (CAO-X, L5-A)", async () => {
    await requestParentPhoneChange("u1", "0912345678");
    expect(M.requestOtp).toHaveBeenCalledWith(expect.objectContaining({ khongDuPhongEmail: false }));
    M.zalo = false;
    expect((await confirmParentPhoneChange("u1", "0912345678", "123456")).ok).toBe(true);
    expect(M.capNhat).toHaveBeenCalledTimes(1);
    expect(M.capNhat).toHaveBeenCalledWith({ where: { id: "u1" }, data: { phone: "84912345678", phoneVerifiedAt: null } });
  });

  it("[FA-OOS1-P6] TK thường + mã đã gửi THẬT qua Zalo tới số mới ⇒ đặt phoneVerifiedAt (đường hợp lệ giữ nguyên)", async () => {
    M.zalo = true;
    expect((await confirmParentPhoneChange("u1", "0912345678", "123456")).ok).toBe(true);
    const arg = M.capNhat.mock.calls[0]?.[0] as { data: { phone: string; phoneVerifiedAt: Date | null } };
    expect(arg.data.phone).toBe("84912345678");
    expect(arg.data.phoneVerifiedAt).toBeInstanceOf(Date);
  });

  it("[FA-OOS1-P2] TK gia đình ⇒ yêu cầu mã KHÔNG dùng email dự phòng", async () => {
    M.fa = true;
    await requestParentPhoneChange("u1", "0912345678");
    expect(M.requestOtp).toHaveBeenCalledWith(expect.objectContaining({ khongDuPhongEmail: true }));
  });

  it("[FA-OOS1-P3] TK gia đình + mã không phải từ Zalo ⇒ TỪ CHỐI, KHÔNG ghi phone/phoneVerifiedAt", async () => {
    M.fa = true;
    M.zalo = false;
    expect(await confirmParentPhoneChange("u1", "0912345678", "123456")).toEqual({ ok: false, error: "Mã không đúng" });
    expect(M.capNhat).not.toHaveBeenCalled();
  });

  it("[FA-OOS1-P4] TK gia đình + mã gửi qua Zalo ⇒ đổi được", async () => {
    M.fa = true;
    expect((await confirmParentPhoneChange("u1", "0912345678", "123456")).ok).toBe(true);
    expect(M.capNhat).toHaveBeenCalledTimes(1);
  });

  it("[FA-OOS1-P5] không kiểm được dấu ⇒ phía chặt (không email dự phòng, đòi Zalo)", async () => {
    M.fa = "loi";
    await requestParentPhoneChange("u1", "0912345678");
    expect(M.requestOtp).toHaveBeenCalledWith(expect.objectContaining({ khongDuPhongEmail: true }));
    M.zalo = false;
    expect((await confirmParentPhoneChange("u1", "0912345678", "123456")).ok).toBe(false);
    expect(M.capNhat).not.toHaveBeenCalled();
  });
});
