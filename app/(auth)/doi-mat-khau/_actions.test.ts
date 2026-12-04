// @vitest-environment node
/**
 * [FA-W5-ACT] `changeOwnPasswordAction` — bước 1 onboarding của PH.
 *  • PH (PARENT thuần) + cờ V2 BẬT: rate-limit; chỉ khi DB ĐANG buộc đổi; `tokenVersion` TĂNG; `voHieuMatKhauKhoiTao` gọi TRONG cùng `$transaction`
 *    (và nhận đúng `tx`); trả `dangNhapLai: true`.
 *  • Nhân sự / cờ tắt: KHÔNG tăng tokenVersion, KHÔNG gọi vô hiệu, KHÔNG rate-limit (hành vi y hệt trước FA W5).
 *  • Từ chối ⇒ KHÔNG có phép ghi nào.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const nhatKy: string[] = [];
  const tx = { user: { update: vi.fn(async (_a: unknown) => { nhatKy.push("tx.user.update"); return {}; }) } };
  return {
    nhatKy,
    tx,
    auth: vi.fn(),
    findUnique: vi.fn(),
    transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) => {
      nhatKy.push("tx.begin");
      const r = await fn(tx);
      nhatKy.push("tx.end");
      return r;
    }),
    rateLimit: vi.fn(async (_a: unknown) => ({ success: true })),
    thuHoi: vi.fn(async (..._a: unknown[]) => { nhatKy.push("thuHoi"); }),
    voHieu: vi.fn(async (_u: string, _t?: unknown) => { nhatKy.push("voHieu"); }),
    audit: vi.fn(async (_a: unknown) => { nhatKy.push("audit"); }),
    revalidate: vi.fn(),
  };
});

vi.mock("next/cache", () => ({ revalidatePath: h.revalidate }));
vi.mock("@/lib/auth", () => ({ auth: h.auth }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: h.findUnique }, $transaction: h.transaction } }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: h.rateLimit }));
vi.mock("@/lib/audit/headers", () => ({ getRequestMetadata: async () => ({ ip: "203.0.113.9" }) }));
vi.mock("@/lib/audit/log", () => ({ logUserAudit: h.audit, getAuditActor: () => ({ actorId: "u1", actorName: "PH" }) }));
vi.mock("@/lib/mobile-api/xac-thuc/thu-hoi-hang-loat", () => ({ thuHoiMoiPhienDiDong: h.thuHoi }));
vi.mock("@/lib/auth/mat-khau-khoi-tao", () => ({ voHieuMatKhauKhoiTao: h.voHieu }));
vi.mock("bcryptjs", () => ({ default: { compare: vi.fn(async () => false), hash: vi.fn(async () => "HASH") } }));

import { changeOwnPasswordAction } from "./_actions";

const MK = { newPassword: "MatKhauMoi#2026", confirmPassword: "MatKhauMoi#2026" };
const phien = (role: string) => ({ user: { id: "u1", role, roles: [role] } });
const nguoiDung = (over: Record<string, unknown> = {}) => ({ id: "u1", password: "OLD", isActive: true, deletedAt: null, mustChangePassword: true, ...over });

beforeEach(() => {
  h.nhatKy.length = 0;
  for (const m of [h.thuHoi, h.auth, h.findUnique, h.transaction, h.rateLimit, h.voHieu, h.audit, h.revalidate, h.tx.user.update]) m.mockClear();
  h.rateLimit.mockResolvedValue({ success: true });
  h.findUnique.mockResolvedValue(nguoiDung());
});
afterEach(() => vi.unstubAllEnvs());

describe("[FA-W5-ACT-01] PH + cờ V2 bật", () => {
  beforeEach(() => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    h.auth.mockResolvedValue(phien("PARENT"));
  });

  it("đổi được: mustChangePassword=false + tokenVersion tăng + vô hiệu mật khẩu khởi tạo TRONG cùng giao dịch", async () => {
    const r = await changeOwnPasswordAction(MK);
    expect(r).toEqual({ ok: true, dangNhapLai: true });
    const data = (h.tx.user.update.mock.calls[0]?.[0] as { data: Record<string, unknown> }).data;
    expect(data.mustChangePassword).toBe(false);
    expect(data.tokenVersion).toEqual({ increment: 1 });
    expect(data.password).toBe("HASH");
    // vô hiệu NẰM GIỮA tx.begin và tx.end, và nhận đúng `tx`
    expect(h.voHieu).toHaveBeenCalledWith("u1", h.tx);
    const i = (k: string) => h.nhatKy.indexOf(k);
    expect(i("tx.begin")).toBeLessThan(i("voHieu"));
    expect(i("voHieu")).toBeLessThan(i("tx.end"));
    expect(i("audit")).toBeLessThan(i("tx.end"));
    // B3.5: MỌI phiên di động bị thu hồi TRONG cùng giao dịch với phép đổi mật khẩu
    expect(h.thuHoi).toHaveBeenCalledWith(h.tx, "u1", "tai-khoan", expect.anything(), expect.any(Date));
    expect(i("tx.begin")).toBeLessThan(i("thuHoi"));
    expect(i("thuHoi")).toBeLessThan(i("tx.end"));
  });

  it("rate-limit theo người VÀ theo IP; vượt ⇒ từ chối, KHÔNG ghi gì", async () => {
    h.rateLimit.mockResolvedValueOnce({ success: false }).mockResolvedValueOnce({ success: true });
    const r = await changeOwnPasswordAction(MK);
    expect(r.ok).toBe(false);
    expect(h.rateLimit).toHaveBeenCalledTimes(2);
    const keys = h.rateLimit.mock.calls.map((c) => (c[0] as { key: string }).key);
    expect(keys[0]).toBe("doi-mat-khau:u:u1");
    expect(keys[1]).toMatch(/^doi-mat-khau:ip:/);
    expect(h.transaction).not.toHaveBeenCalled();
    expect(h.tx.user.update).not.toHaveBeenCalled();
  });

  it("⚠️ DB KHÔNG buộc đổi ⇒ từ chối (không cho đặt mật khẩu mà không biết mật khẩu cũ), không ghi", async () => {
    h.findUnique.mockResolvedValue(nguoiDung({ mustChangePassword: false }));
    const r = await changeOwnPasswordAction(MK);
    expect(r.ok).toBe(false);
    expect(h.transaction).not.toHaveBeenCalled();
    expect(h.voHieu).not.toHaveBeenCalled();
  });

  it("mật khẩu mới trùng mật khẩu cũ ⇒ từ chối trước phép ghi đầu tiên", async () => {
    const bcrypt = (await import("bcryptjs")).default;
    vi.mocked(bcrypt.compare).mockResolvedValueOnce(true as never);
    const r = await changeOwnPasswordAction(MK);
    expect(r.ok).toBe(false);
    expect(h.transaction).not.toHaveBeenCalled();
  });

  it("xác nhận không khớp / quá yếu ⇒ từ chối, không chạm DB ghi", async () => {
    const r = await changeOwnPasswordAction({ newPassword: "MatKhauMoi#2026", confirmPassword: "khac" });
    expect(r.ok).toBe(false);
    expect(h.transaction).not.toHaveBeenCalled();
  });

  it("tài khoản vô hiệu / đã xoá ⇒ từ chối", async () => {
    h.findUnique.mockResolvedValue(nguoiDung({ isActive: false }));
    expect((await changeOwnPasswordAction(MK)).ok).toBe(false);
    h.findUnique.mockResolvedValue(nguoiDung({ deletedAt: new Date() }));
    expect((await changeOwnPasswordAction(MK)).ok).toBe(false);
    h.findUnique.mockResolvedValue(null);
    expect((await changeOwnPasswordAction(MK)).ok).toBe(false);
    expect(h.transaction).not.toHaveBeenCalled();
  });

  it("chưa đăng nhập ⇒ từ chối trước mọi thứ", async () => {
    h.auth.mockResolvedValue(null);
    expect((await changeOwnPasswordAction(MK)).ok).toBe(false);
    expect(h.findUnique).not.toHaveBeenCalled();
    expect(h.rateLimit).not.toHaveBeenCalled();
  });

  it("giao dịch ném ⇒ lỗi lan ra (không nuốt thành ok)", async () => {
    h.voHieu.mockRejectedValueOnce(new Error("vô hiệu lỗi"));
    await expect(changeOwnPasswordAction(MK)).rejects.toThrow("vô hiệu lỗi");
  });
});

describe("[FA-W5-ACT-02] nhân sự / cờ tắt ⇒ hành vi cũ", () => {
  it("nhân sự (cờ bật): KHÔNG tăng tokenVersion, KHÔNG vô hiệu, KHÔNG rate-limit, không cần DB buộc đổi", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    h.auth.mockResolvedValue(phien("ADMIN"));
    h.findUnique.mockResolvedValue(nguoiDung({ mustChangePassword: false }));
    const r = await changeOwnPasswordAction(MK);
    expect(r).toEqual({ ok: true, dangNhapLai: false });
    const data = (h.tx.user.update.mock.calls[0]?.[0] as { data: Record<string, unknown> }).data;
    expect(data).toEqual({ password: "HASH", mustChangePassword: false });
    expect(h.voHieu).not.toHaveBeenCalled();
    expect(h.rateLimit).not.toHaveBeenCalled();
  });

  it("PH nhưng cờ V2 TẮT: y hệt cũ (không tokenVersion, không vô hiệu, không rate-limit)", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    h.auth.mockResolvedValue(phien("PARENT"));
    const r = await changeOwnPasswordAction(MK);
    expect(r).toEqual({ ok: true, dangNhapLai: false });
    const data = (h.tx.user.update.mock.calls[0]?.[0] as { data: Record<string, unknown> }).data;
    expect(data).toEqual({ password: "HASH", mustChangePassword: false });
    expect(h.voHieu).not.toHaveBeenCalled();
    expect(h.rateLimit).not.toHaveBeenCalled();
  });
});
