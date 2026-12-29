// @vitest-environment node
/**
 * [PHDK-ACT-*] HF6 W4 — dây nối của hai action PH tự đăng ký: cờ · phiên · trần IP · sàn thời gian · dịch vụ `lib/parents/tu-dang-ky`.
 * Luật (chống dò, không ghi đè) đã test ở lib/parents/tu-dang-ky.test.ts; ở đây ghim HÀNH VI cổng mà test thuần không thấy. Không DB/OTP thật.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  hen: vi.fn(async (_ten: string, _tn: string) => {}),
  auth: vi.fn(async () => null as { user?: { id?: string } } | null),
  rateLimit: vi.fn(async (_a: { key: string; max: number; windowMs: number }) => ({ success: true })),
  xin: vi.fn(async (_a: Record<string, unknown>) => ({ ok: true as const, cooldownSec: 60 }) as { ok: boolean; cooldownSec?: number; thongBao?: string }),
  hoanTat: vi.fn(async (_a: Record<string, unknown>) => ({ ok: true as const, taoMoi: true }) as { ok: boolean; thongBao?: string }),
}));

vi.mock("@/lib/goc-gia-dinh/server/su-kien-may-chu", () => ({ henGhiSuKien: M.hen }));
vi.mock("@/lib/auth", () => ({ auth: M.auth }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: M.rateLimit }));
vi.mock("@/lib/audit/headers", () => ({ getRequestMetadata: async () => ({ ip: "203.0.113.7" }) }));
vi.mock("@/lib/settings/service", () => ({ getSetting: async (k: string) => (k === "otp.ipMaxPerHour" ? 10 : 60) }));
vi.mock("@/lib/parents/tu-dang-ky", () => ({ xinMaDangKy: M.xin, hoanTatDangKy: M.hoanTat }));
vi.mock("@/lib/parents/tu-dang-ky-prisma", () => ({ taoDangKyDeps: () => ({ marker: "deps-gia" }) }));

import { registerParentAccount, requestRegisterOtp } from "./dang-ky-actions";

const cu = process.env.GOC_GIA_DINH_V2_ENABLED;
beforeEach(() => {
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  vi.useFakeTimers({ toFake: ["setTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  if (cu === undefined) delete process.env.GOC_GIA_DINH_V2_ENABLED;
  else process.env.GOC_GIA_DINH_V2_ENABLED = cu;
  vi.clearAllMocks();
});

async function chay<T>(p: Promise<T>): Promise<T> {
  await vi.advanceTimersByTimeAsync(1000);
  return p;
}

const INPUT = { identifier: "0905123456", code: "123456", password: "matkhau123" };

describe("[PHDK-ACT-01] cờ TẮT ⇒ «chưa mở», không chạm phiên/giới hạn/dịch vụ", () => {
  it.each([undefined, "false", "1"])("GOC_GIA_DINH_V2_ENABLED=%s", async (v) => {
    if (v === undefined) delete process.env.GOC_GIA_DINH_V2_ENABLED;
    else process.env.GOC_GIA_DINH_V2_ENABLED = v;
    expect(await chay(requestRegisterOtp("0905123456"))).toEqual({ ok: false, error: "Tính năng chưa mở" });
    expect(await chay(registerParentAccount(INPUT))).toEqual({ ok: false, error: "Tính năng chưa mở" });
    expect(M.auth).not.toHaveBeenCalled();
    expect(M.rateLimit).not.toHaveBeenCalled();
    expect(M.xin).not.toHaveBeenCalled();
    expect(M.hoanTat).not.toHaveBeenCalled();
  });
});

describe("[PHDK-ACT-02] trần IP chặn TRƯỚC dịch vụ, ở cả hai bước", () => {
  it("bước 1: quá trần ⇒ thông báo quá tần suất, không gọi dịch vụ; khoá theo IP, max = otp.ipMaxPerHour", async () => {
    M.rateLimit.mockResolvedValueOnce({ success: false });
    const r = await chay(requestRegisterOtp("0905123456"));
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/quá nhiều lần/);
    expect(M.xin).not.toHaveBeenCalled();
    expect(M.rateLimit.mock.calls[0]![0]).toMatchObject({ key: "otp:ph-dang-ky:ip:203.0.113.7", max: 10 });
    expect(M.rateLimit.mock.calls[0]![0].key).not.toContain("0905123456");
  });
  it("bước 2: quá trần ⇒ không gọi dịch vụ (không tiêu OTP)", async () => {
    M.rateLimit.mockResolvedValueOnce({ success: false });
    const r = await chay(registerParentAccount(INPUT));
    expect(r.error).toMatch(/quá nhiều lần/);
    expect(M.hoanTat).not.toHaveBeenCalled();
    expect(M.rateLimit.mock.calls[0]![0]).toMatchObject({ key: "ph-dang-ky:hoan-tat:ip:203.0.113.7", max: 20 });
  });
});

describe("[PHDK-ACT-03] phiên được chuyển cho dịch vụ (đang đăng nhập ⇒ dịch vụ từ chối)", () => {
  it("chưa đăng nhập ⇒ daDangNhap=false; đăng nhập ⇒ true; deps là bản Prisma", async () => {
    await chay(requestRegisterOtp("0905123456"));
    expect(M.xin.mock.calls[0]![0]).toMatchObject({ dinhDanhRaw: "0905123456", daDangNhap: false, cooldownSec: 60, deps: { marker: "deps-gia" } });
    M.auth.mockResolvedValueOnce({ user: { id: "u1" } });
    await chay(requestRegisterOtp("0905123456"));
    expect(M.xin.mock.calls[1]![0]).toMatchObject({ daDangNhap: true });
    M.auth.mockResolvedValueOnce({ user: { id: "u1" } });
    await chay(registerParentAccount(INPUT));
    expect(M.hoanTat.mock.calls[0]![0]).toMatchObject({ dinhDanhRaw: "0905123456", ma: "123456", matKhau: "matkhau123", daDangNhap: true });
  });
  it("đầu vào không phải đối tượng ⇒ lỗi dữ liệu, không gọi dịch vụ", async () => {
    expect(await chay(registerParentAccount(null))).toEqual({ ok: false, error: "Dữ liệu không hợp lệ" });
    expect(M.hoanTat).not.toHaveBeenCalled();
  });
  it("kết quả dịch vụ đi ra nguyên thông điệp (không thêm chi tiết)", async () => {
    M.hoanTat.mockResolvedValueOnce({ ok: false, thongBao: "X" });
    expect(await chay(registerParentAccount(INPUT))).toEqual({ ok: false, error: "X" });
  });
});

it("[GGD-TK] phễu: chỉ tài khoản MỚI tạo mới ghi «tạo tài khoản»; tài khoản có sẵn / thất bại ⇒ không", async () => {
  for (const kq of [{ ok: true, taoMoi: true }, { ok: true, taoMoi: false }, { ok: false, thongBao: "sai" }]) {
    M.hoanTat.mockResolvedValueOnce(kq);
    await chay(registerParentAccount(INPUT));
  }
  expect(M.hen.mock.calls).toEqual([["account_created", "chung"]]);
});
