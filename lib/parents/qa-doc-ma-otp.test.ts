// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// ─── DB giả tối thiểu cho ĐƯỜNG THẬT `requestOtp` → `verifyAndConsumeOtp` (không viết lại công thức băm ở test) ───
type Hang = { id: string; target: string; purpose: string; codeHash: string; expiresAt: Date; attempts: number; maxAttempts: number; consumedAt: Date | null; userId: string | null; createdAt: Date };
type Giao = { otpRequestId: string; channel: string; status: string; target: string };
const kho = vi.hoisted(() => ({ hang: [] as Hang[], giao: [] as Giao[] }));
let seq = 0;

vi.mock("@/lib/db", () => ({
  db: {
    otpRequest: {
      create: async ({ data }: { data: Partial<Hang> }) => {
        const h = { id: `o${++seq}`, attempts: 0, consumedAt: null, userId: null, createdAt: new Date(), ...data } as Hang;
        kho.hang.push(h);
        return h;
      },
      findFirst: async ({ where }: { where: { target?: string; purpose?: string; consumedAt?: null; id?: string; deliveries?: unknown } }) => {
        const r = kho.hang.filter(
          (h) =>
            (where.id === undefined || h.id === where.id) &&
            (where.target === undefined || h.target === where.target) &&
            (where.purpose === undefined || h.purpose === where.purpose) &&
            (where.consumedAt !== null || h.consumedAt === null) &&
            (where.deliveries === undefined || kho.giao.some((g) => g.otpRequestId === h.id && g.status === "SENT")),
        );
        return r.length ? { ...r[r.length - 1]! } : null;
      },
      count: async () => 0,
      update: async ({ where, data }: { where: { id: string }; data: { attempts: { increment: number } } }) => {
        const h = kho.hang.find((x) => x.id === where.id)!;
        h.attempts += data.attempts.increment;
        return { attempts: h.attempts };
      },
      updateMany: async ({ where, data }: { where: { id: string }; data: { consumedAt: Date } }) => {
        const h = kho.hang.find((x) => x.id === where.id && x.consumedAt === null);
        if (h) h.consumedAt = data.consumedAt;
        return { count: h ? 1 : 0 };
      },
    },
    otpDeliveryLog: {
      create: async ({ data }: { data: Giao }) => void kho.giao.push({ otpRequestId: data.otpRequestId, channel: data.channel, status: data.status, target: data.target }),
      count: async ({ where }: { where: Partial<Giao> }) =>
        kho.giao.filter((g) => (where.otpRequestId === undefined || g.otpRequestId === where.otpRequestId) && (where.channel === undefined || g.channel === where.channel) && (where.status === undefined || g.status === where.status) && (where.target === undefined || g.target === where.target)).length,
    },
    user: { findUnique: async () => null, findFirst: async () => null },
  },
}));
vi.mock("@/lib/settings/service", () => ({
  getSetting: async (k: string) => ({ "otp.ttlMinutes": 5, "otp.maxAttempts": 5, "otp.resendCooldownSec": 60, "otp.dailyLimit": 8, "otp.globalDailyCap": 300, "otp.globalKillSwitch": 500 })[k],
}));
const KHOA = "qa-doc-ma-otp-test-secret-0123456789abcdef";
vi.mock("@/lib/security/signing-key", () => ({ getSigningSecret: () => KHOA }));
vi.mock("@/lib/otp/provider", () => ({
  getOtpProviderFor: () => ({ channel: "ZALO", name: "zalo-sim", send: async () => ({ ok: true, provider: "zalo-sim" }) }),
  emailOtpProvider: { channel: "EMAIL", name: "x", send: async () => ({ ok: false, provider: "x" }) },
}));

import { maDaGuiQuaZaloToiSo } from "@/lib/parents/bang-chung-sdt";
import { requestOtp, verifyAndConsumeOtp } from "@/lib/otp/service";
import { keHoachDocMaOtp, laSdtQaFa, noiDungTepMaOtp, timMaTuHash, type OtpDocMa, type TkDocMa } from "./qa-doc-ma-otp";

const SDT = "84900000451";
const NOW = new Date("2026-12-03T05:00:00.000Z");
const tk: TkDocMa = { role: "PARENT", coDauFa: true, isActive: true, accountStatus: "ACTIVE", deletedAt: null, phone: SDT, phoneVerifiedAt: null };
const otp: OtpDocMa = { expiresAt: new Date(NOW.getTime() + 240_000), attempts: 0, maxAttempts: 5, soLuotGuiZaloSent: 1 };
const kh = (o: Partial<{ tk: TkDocMa | null; otp: OtpDocMa | null }> = {}) => keHoachDocMaOtp({ sdtChuan: SDT, tk: "tk" in o ? o.tk! : tk, otp: "otp" in o ? o.otp! : otp, now: NOW });

beforeEach(() => {
  kho.hang.length = 0;
  kho.giao.length = 0;
});

describe("[FA2-OTPQA] đọc mã OTP QA (chỉ-TEST, chỉ đọc)", () => {
  it("[OTPQA-01] VÒNG KHÉP KÍN với đường thật: mã dò ra từ hàng do `requestOtp` thật tạo ⇒ `verifyAndConsumeOtp` + `maDaGuiQuaZaloToiSo` chấp nhận (chống lệch công thức băm)", async () => {
    const r = await requestOtp({ target: SDT, purpose: "CHANGE_CONTACT", userId: "u1", khongDuPhongEmail: true });
    expect(r.ok).toBe(true);
    const hang = kho.hang[0]!;
    const ma = timMaTuHash(hang.codeHash, KHOA);
    expect(ma).toMatch(/^\d{6}$/);
    const v = await verifyAndConsumeOtp({ target: SDT, purpose: "CHANGE_CONTACT", code: ma! });
    expect(v.ok).toBe(true);
    if (v.ok) expect(await maDaGuiQuaZaloToiSo(v.otpId, SDT)).toBe(true);
  });

  it("[OTPQA-02] dò sai khoá ⇒ null (không bịa mã); băm hỏng/ngắn ⇒ null; khoá yếu ⇒ null", async () => {
    await requestOtp({ target: SDT, purpose: "CHANGE_CONTACT", userId: "u1", khongDuPhongEmail: true });
    const h = kho.hang[0]!.codeHash;
    expect(timMaTuHash(h, "khoa-khac-khoa-khac-khoa-khac-khoa-khac")).toBeNull();
    expect(timMaTuHash("abc", KHOA)).toBeNull();
    expect(timMaTuHash(h, "ngan")).toBeNull();
  });

  it("[OTPQA-03] mã biên 999999 vẫn dò ra", async () => {
    const { createHmac } = await import("node:crypto");
    expect(timMaTuHash(createHmac("sha256", KHOA).update("999999").digest("hex"), KHOA)).toBe("999999");
    expect(timMaTuHash(createHmac("sha256", KHOA).update("100000").digest("hex"), KHOA)).toBe("100000");
  });

  it("[OTPQA-04] hàng chỉ có lượt gửi OFFLINE (cấp tại quầy) hoặc FAILED ⇒ KHÔNG được đọc mã (màn hình cũng sẽ từ chối)", () => {
    const r = kh({ otp: { ...otp, soLuotGuiZaloSent: 0 } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.thongBao).toContain("maDaGuiQuaZaloToiSo");
  });

  it("[OTPQA-05] ca dương: TK FA chưa xác minh + yêu cầu còn hạn + có ZALO/SENT ⇒ ok", () => {
    expect(kh().ok).toBe(true);
  });

  it("[OTPQA-06] từ chối đúng lý do: không TK · xoá · không phải PARENT · không dấu FA · khoá · sai số · đã xác minh", () => {
    const tc = (o: Partial<TkDocMa>) => kh({ tk: { ...tk, ...o } });
    expect(kh({ tk: null }).ok).toBe(false);
    for (const o of [{ deletedAt: new Date() }, { role: "SUPER_ADMIN" }, { coDauFa: false }, { isActive: false }, { accountStatus: "SUSPENDED" }, { phone: "84900000452" }, { phone: null }, { phoneVerifiedAt: new Date() }] as Partial<TkDocMa>[]) {
      expect(tc(o).ok, JSON.stringify(o)).toBe(false);
    }
  });

  it("[OTPQA-07] từ chối: không có yêu cầu · hết hạn · hết lượt thử", () => {
    expect(kh({ otp: null }).ok).toBe(false);
    expect(kh({ otp: { ...otp, expiresAt: new Date(NOW.getTime() - 1) } }).ok).toBe(false);
    expect(kh({ otp: { ...otp, attempts: 5 } }).ok).toBe(false);
  });

  it("[OTPQA-08] chỉ dãy QA 0900000400–499; thông điệp từ chối không chứa SĐT/mã", () => {
    expect(laSdtQaFa("0900000451")).toBe(true);
    for (const s of ["0900000399", "0900000500", "0912345678", "84900000451"]) expect(laSdtQaFa(s)).toBe(false);
    const r = kh({ tk: null });
    if (!r.ok) expect(r.thongBao).not.toMatch(/\d{6}/);
  });

  it("[OTPQA-09] nội dung tệp: tên đăng nhập + mã + hạn (nơi DUY NHẤT mã xuất hiện)", () => {
    const t = noiDungTepMaOtp({ tenDangNhap: "0900000451", ma: "123456", hetHan: new Date("2026-12-03T05:05:00Z") });
    expect(t).toContain("123456");
    expect(t).toContain("2026-12-03T05:05:00.000Z");
  });
});
