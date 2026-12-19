// @vitest-environment node
/**
 * [PHDK-DB-*] / [XMSDT-DB-*] HF6 W4 — hai bản deps Prisma (tự đăng ký, xác minh SĐT) gọi DB với ĐÚNG đối số: chỉ ghi định danh đã chứng minh,
 * ghi có điều kiện, tra mọi dạng SĐT, khoá giới hạn là HMAC. `db` GIẢ — hành vi SQL thật (vd `phone = NULL`, `mode: insensitive`) KHÔNG
 * được chứng minh ở đây.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  findFirst: vi.fn(async (_a: unknown) => null as unknown),
  count: vi.fn(async (_a: unknown) => 0),
  create: vi.fn(async (_a: unknown) => ({ id: "u-moi" })),
  updateMany: vi.fn(async (_a: unknown) => ({ count: 1 })),
  rateLimit: vi.fn(async (_a: { key: string; max: number; windowMs: number }) => ({ success: true })),
  requestOtp: vi.fn(async (_a: unknown) => ({ ok: true, otpId: "o", expiresAt: new Date(), cooldownSec: 60 }) as Record<string, unknown>),
  verify: vi.fn(async (_a: unknown) => ({ ok: true, otpId: "o", userId: null }) as Record<string, unknown>),
  audit: vi.fn(async (_a: unknown) => undefined),
  publish: vi.fn(async (..._a: unknown[]) => undefined),
  otpReqCount: vi.fn(async (_a: unknown) => 0),
  deliveryCount: vi.fn(async (_a: unknown) => 1),
  globalCap: 300,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findFirst: M.findFirst, count: M.count, create: M.create, updateMany: M.updateMany },
    otpRequest: { count: M.otpReqCount },
    otpDeliveryLog: { count: M.deliveryCount },
  },
}));
vi.mock("@/lib/settings/service", () => ({ getSetting: async (k: string) => (k === "otp.globalDailyCap" ? M.globalCap : 0) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: M.rateLimit }));
vi.mock("@/lib/otp/service", () => ({
  requestOtp: M.requestOtp,
  verifyAndConsumeOtp: M.verify,
  normalizeOtpTarget: (t: string) => (t.startsWith("0") ? "84" + t.slice(1) : t.toLowerCase()),
}));
vi.mock("@/lib/security/signing-key", () => ({ getSigningSecret: () => "khoa-ky-gia-chi-de-test" }));
vi.mock("@/lib/audit/log", () => ({ logUserAudit: M.audit }));
vi.mock("@/lib/events/publish", () => ({ publishEvent: M.publish }));

import { taoDangKyDeps, tranOtpDangKyToanCuc } from "./tu-dang-ky-prisma";
import { taoXacMinhSdtDeps, tranOtpXacMinhSdtToanCuc } from "./xac-minh-sdt-prisma";
import { tranLuongTheoTranChung } from "./bang-chung-sdt";

afterEach(() => {
  vi.clearAllMocks();
  M.otpReqCount.mockImplementation(async () => 0);
  M.deliveryCount.mockImplementation(async () => 1);
});
const T = new Date("2026-12-02T10:00:00Z");
const SDT = { giaTri: "84905123456", kenh: "SDT" as const };
const EMAIL = { giaTri: "me@example.com", kenh: "EMAIL" as const };

describe("[PHDK-DB-01] tự đăng ký — tra cứu", () => {
  it("SĐT tra theo MỌI dạng; email không phân biệt hoa thường; không lọc deletedAt", async () => {
    const d = taoDangKyDeps(T);
    await d.timTaiKhoan(SDT);
    const w1 = (M.findFirst.mock.calls[0]![0] as { where: { phone: { in: string[] } } }).where;
    expect(w1.phone.in).toEqual(expect.arrayContaining(["84905123456", "0905123456"]));
    expect(JSON.stringify(w1)).not.toContain("deletedAt");
    await d.timTaiKhoan(EMAIL);
    expect((M.findFirst.mock.calls[1]![0] as { where: unknown }).where).toEqual({ email: { equals: "me@example.com", mode: "insensitive" } });
  });
  it("xoá mềm ⇒ KHAC; vai kèm nhân sự ⇒ không phải PH thuần", async () => {
    const d = taoDangKyDeps(T);
    M.findFirst.mockResolvedValueOnce({ id: "a", accountStatus: "PENDING_ACTIVATION", deletedAt: new Date(), role: "PARENT", roles: ["PARENT"] });
    expect(await d.timTaiKhoan(SDT)).toEqual({ id: "a", trangThai: "KHAC", laPhuHuynhThuan: true });
    M.findFirst.mockResolvedValueOnce({ id: "b", accountStatus: "PENDING_ACTIVATION", deletedAt: null, role: "PARENT", roles: ["PARENT", "TEACHER"] });
    expect(await d.timTaiKhoan(SDT)).toEqual({ id: "b", trangThai: "PENDING_ACTIVATION", laPhuHuynhThuan: false });
  });
});

describe("[PHDK-DB-02] tự đăng ký — ghi", () => {
  it("tạo bằng SĐT: chỉ phone + phoneVerifiedAt; bằng email: chỉ email + emailVerified; PARENT ACTIVE, không centerId", async () => {
    const d = taoDangKyDeps(T);
    await d.taoPhuHuynh({ dinhDanh: SDT, matKhauHash: "h", now: T });
    await d.taoPhuHuynh({ dinhDanh: EMAIL, matKhauHash: "h", now: T });
    const base = { password: "h", role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", isActive: true };
    expect(M.create.mock.calls[0]![0]).toEqual({ data: { phone: "84905123456", phoneVerifiedAt: T, ...base }, select: { id: true } });
    expect(M.create.mock.calls[1]![0]).toEqual({ data: { email: "me@example.com", emailVerified: T, ...base }, select: { id: true } });
  });
  it("kích hoạt PENDING: updateMany có điều kiện, cờ đúng kênh; 0 dòng ⇒ false", async () => {
    const d = taoDangKyDeps(T);
    expect(await d.kichHoatPending({ userId: "u", kenh: "EMAIL", matKhauHash: "h", now: T })).toBe(true);
    expect(M.updateMany.mock.calls[0]![0]).toEqual({
      where: { id: "u", accountStatus: "PENDING_ACTIVATION", deletedAt: null, role: "PARENT" },
      data: { password: "h", accountStatus: "ACTIVE", isActive: true, emailVerified: T },
    });
    M.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await d.kichHoatPending({ userId: "u", kenh: "SDT", matKhauHash: "h", now: T })).toBe(false);
  });
  it("[CAO-1] OTP ACTIVATION: SĐT ⇒ KHÔNG dự phòng email; email ⇒ giữ mặc định", async () => {
    const d = taoDangKyDeps(T);
    await d.otp.gui(SDT, "u-pending");
    expect(M.requestOtp).toHaveBeenCalledWith({ target: "84905123456", purpose: "ACTIVATION", userId: "u-pending", khongDuPhongEmail: true });
    await d.otp.gui(EMAIL, null);
    expect(M.requestOtp).toHaveBeenLastCalledWith({ target: "me@example.com", purpose: "ACTIVATION", userId: null, khongDuPhongEmail: false });
  });
  it("[CAO-1 lớp hai] mã SĐT đúng nhưng KHÔNG có lượt ZALO SENT tới đúng số ⇒ ok=false; email không cần", async () => {
    const d = taoDangKyDeps(T);
    M.deliveryCount.mockResolvedValueOnce(0);
    expect(await d.otp.xacMinh(SDT, "123456")).toEqual({ ok: false });
    expect(M.deliveryCount.mock.calls[0]![0]).toEqual({ where: { otpRequestId: "o", channel: "ZALO", status: "SENT", target: "84905123456" } });
    expect(await d.otp.xacMinh(SDT, "123456")).toEqual({ ok: true });
    M.verify.mockResolvedValueOnce({ ok: false });
    expect(await d.otp.xacMinh(SDT, "123456")).toEqual({ ok: false });
    M.deliveryCount.mockClear();
    expect(await d.otp.xacMinh(EMAIL, "123456")).toEqual({ ok: true });
    expect(M.deliveryCount).not.toHaveBeenCalled();
  });
  it("[THAP-4] trần theo định danh ĐỌC lượt gửi thành công hôm nay, không trừ lượt (không gọi rateLimit)", async () => {
    const d = taoDangKyDeps(T);
    M.otpReqCount.mockResolvedValueOnce(2);
    expect(await d.choPhepGuiTheoDich(SDT)).toBe(true);
    M.otpReqCount.mockResolvedValueOnce(3);
    expect(await d.choPhepGuiTheoDich(SDT)).toBe(false);
    expect(M.rateLimit).not.toHaveBeenCalled();
    const w = (M.otpReqCount.mock.calls[0]![0] as { where: Record<string, unknown> }).where;
    expect(w).toMatchObject({ target: "84905123456", purpose: "ACTIVATION", deliveries: { some: { status: "SENT" } } });
  });
  it("[TRUNG-2] cầu chì toàn cục = 25% trần chung; env chỉ được HẠ; hai luồng cộng lại < trần chung", async () => {
    expect(tranOtpDangKyToanCuc(300, {})).toBe(75);
    expect(tranOtpDangKyToanCuc(300, { PH_DANG_KY_OTP_TRAN_NGAY: "50" })).toBe(50);
    expect(tranOtpDangKyToanCuc(300, { PH_DANG_KY_OTP_TRAN_NGAY: "5000" })).toBe(75);
    expect(tranOtpDangKyToanCuc(300, { PH_DANG_KY_OTP_TRAN_NGAY: "-1" })).toBe(75);
    expect(tranLuongTheoTranChung(10)).toBe(2);
    for (const cap of [10, 300, 10000]) expect(tranOtpDangKyToanCuc(cap, {}) + tranOtpXacMinhSdtToanCuc(cap, {})).toBeLessThan(cap);
    await taoDangKyDeps(T).choPhepGuiToanCuc();
    expect(M.rateLimit.mock.calls[0]![0]).toMatchObject({ key: "otp:ph-dang-ky:toan-cuc:ngay", max: 75 });
  });
  it("sau kích hoạt PENDING phát account.activated (dedupe theo userId)", async () => {
    await taoDangKyDeps(T).sauKichHoatPending!("u9");
    expect(M.publish).toHaveBeenCalledWith("account.activated", { userId: "u9" }, { dedupeKey: "account.activated:u9" });
  });
});

describe("[XMSDT-DB-01] xác minh SĐT", () => {
  it("ghi có điều kiện CHỈ trên chính userId: phone cũ ∧ chưa xác minh ∧ chưa xoá", async () => {
    const d = taoXacMinhSdtDeps(T);
    expect(await d.ghiXacMinh({ userId: "u", phoneCu: null, sdtChuan: "84905123456", now: T })).toBe(true);
    expect(M.updateMany.mock.calls[0]![0]).toEqual({
      where: { id: "u", phone: null, phoneVerifiedAt: null, deletedAt: null },
      data: { phone: "84905123456", phoneVerifiedAt: T },
    });
  });
  it("tài khoản khác giữ số: mọi dạng, loại chính mình, không lọc deletedAt", async () => {
    const d = taoXacMinhSdtDeps(T);
    M.count.mockResolvedValueOnce(1);
    expect(await d.coTaiKhoanKhacGiuSo("84905123456", "u")).toBe(true);
    const w = (M.count.mock.calls[0]![0] as { where: { phone: { in: string[] }; id: unknown } }).where;
    expect(w.phone.in).toEqual(expect.arrayContaining(["84905123456", "0905123456"]));
    expect(w.id).toEqual({ not: "u" });
    expect(JSON.stringify(w)).not.toContain("deletedAt");
  });
  it("[CAO-1] OTP CHANGE_CONTACT gắn userId, KHÔNG dự phòng email; khoá theo người là HMAC", async () => {
    const d = taoXacMinhSdtDeps(T);
    await d.otp.gui("84905123456", "u");
    expect(M.requestOtp).toHaveBeenCalledWith({ target: "84905123456", purpose: "CHANGE_CONTACT", userId: "u", khongDuPhongEmail: true });
    await d.choPhepGuiTheoNguoi("u");
    expect(M.rateLimit.mock.calls[0]![0].key).toMatch(/^otp:ph-xac-minh-sdt:nguoi:[0-9a-f]{32}$/);
  });
  it("[CAO-1 lớp hai] mã đúng nhưng không đi qua Zalo tới đúng số (vd mã «Đổi số» gửi email dự phòng) ⇒ ok=false", async () => {
    const d = taoXacMinhSdtDeps(T);
    M.deliveryCount.mockResolvedValueOnce(0);
    expect(await d.otp.xacMinh("84905123456", "123456")).toEqual({ ok: false });
    expect(await d.otp.xacMinh("84905123456", "123456")).toEqual({ ok: true });
  });
  it("[THAP-4] trần theo SỐ đọc lượt gửi thành công, không trừ lượt; [TRUNG-2] toàn cục = 25% trần chung", async () => {
    const d = taoXacMinhSdtDeps(T);
    M.otpReqCount.mockResolvedValueOnce(3);
    expect(await d.choPhepGuiTheoSo("84905123456")).toBe(false);
    expect(M.rateLimit).not.toHaveBeenCalled();
    expect((M.otpReqCount.mock.calls[0]![0] as { where: Record<string, unknown> }).where).toMatchObject({ purpose: "CHANGE_CONTACT" });
    await d.choPhepGuiToanCuc();
    expect(M.rateLimit.mock.calls[0]![0]).toMatchObject({ key: "otp:ph-xac-minh-sdt:toan-cuc:ngay", max: 75 });
  });
});
