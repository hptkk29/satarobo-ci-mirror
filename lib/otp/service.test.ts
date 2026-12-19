import { beforeEach, describe, expect, it, vi } from "vitest";

// (server-only được alias sang stub rỗng trong vitest.config.ts)

// ─── DB giả: 2 bảng in-memory đủ để chạy đúng ngữ nghĩa cooldown/limit/CAS ───
type OtpRow = {
  id: string;
  target: string;
  purpose: string;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  maxAttempts: number;
  verifiedAt: Date | null;
  consumedAt: Date | null;
  userId: string | null;
  createdAt: Date;
};
type DeliveryRow = {
  id: string;
  otpRequestId: string;
  status: string;
  channel: string;
  target: string;
  provider: string;
  error: string | null;
  createdAt: Date;
};

const store = { otps: [] as OtpRow[], deliveries: [] as DeliveryRow[] };
let seq = 0;

/** Mô phỏng `deliveries: { some: { status } }` — `status` là giá trị bằng, hoặc `{ not }`. */
function wasDelivered(otpId: string, status: string | { not: string } = "SENT"): boolean {
  const khop = (s: string) => (typeof status === "string" ? s === status : s !== status.not);
  return store.deliveries.some((d) => d.otpRequestId === otpId && khop(d.status));
}

type OtpWhere = {
  target?: string;
  purpose?: string;
  consumedAt?: null;
  createdAt?: { gte?: Date; lt?: Date };
  deliveries?: { some?: { status: string | { not: string } }; none?: Record<string, never> };
  id?: string;
  userId?: string;
  OR?: OtpWhere[];
};

function matches(row: OtpRow, where: OtpWhere = {}): boolean {
  if (where.id !== undefined && row.id !== where.id) return false;
  if (where.target !== undefined && row.target !== where.target) return false;
  if (where.purpose !== undefined && row.purpose !== where.purpose) return false;
  if (where.consumedAt === null && row.consumedAt !== null) return false;
  if (where.createdAt?.gte && row.createdAt < where.createdAt.gte) return false;
  if (where.createdAt?.lt && row.createdAt >= where.createdAt.lt) return false;
  if (where.userId !== undefined && row.userId !== where.userId) return false;
  if (where.deliveries?.some && !wasDelivered(row.id, where.deliveries.some.status)) return false;
  if (where.deliveries?.none && store.deliveries.some((d) => d.otpRequestId === row.id)) return false;
  if (where.OR && !where.OR.some((w) => matches(row, w))) return false;
  return true;
}

vi.mock("@/lib/db", () => ({
  db: {
    otpRequest: {
      create: vi.fn(async ({ data }: { data: Partial<OtpRow> }) => {
        const row: OtpRow = {
          id: `otp${++seq}`,
          target: data.target as string,
          purpose: data.purpose as string,
          codeHash: data.codeHash as string,
          expiresAt: data.expiresAt as Date,
          attempts: 0,
          maxAttempts: (data.maxAttempts as number) ?? 5,
          verifiedAt: null,
          consumedAt: null,
          userId: (data.userId as string | null) ?? null,
          createdAt: new Date(),
        };
        store.otps.push(row);
        return row;
      }),
      findFirst: vi.fn(async ({ where }: { where?: OtpWhere }) => {
        const hits = store.otps.filter((r) => matches(r, where));
        // Trả BẢN SAO như DB thật — trả tham chiếu sống làm các lượt song song thấy `attempts` mới và che mất cuộc đua.
        return hits.length ? { ...hits[hits.length - 1]! } : null;
      }),
      count: vi.fn(async ({ where }: { where?: OtpWhere }) =>
        store.otps.filter((r) => matches(r, where)).length,
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; consumedAt?: null; attempts?: { lt: number } };
          data: Record<string, unknown>;
        }) => {
          // Giống Prisma thật: `where` mở rộng là điều kiện của CHÍNH phép ghi; không khớp ⇒ P2025.
          const row = store.otps.find((r) => r.id === where.id);
          if (
            !row ||
            (where.consumedAt === null && row.consumedAt !== null) ||
            (where.attempts?.lt !== undefined && !(row.attempts < where.attempts.lt))
          ) {
            throw Object.assign(new Error("Record to update not found."), { code: "P2025" });
          }
          if (typeof data.attempts === "object" && data.attempts !== null) {
            row.attempts += (data.attempts as { increment: number }).increment;
          }
          if (data.verifiedAt instanceof Date) row.verifiedAt = data.verifiedAt;
          if (data.consumedAt instanceof Date) row.consumedAt = data.consumedAt;
          return row;
        },
      ),
      updateMany: vi.fn(
        async ({ where, data }: { where: OtpWhere; data: Record<string, unknown> }) => {
          const hits = store.otps.filter((r) => matches(r, where));
          for (const row of hits) {
            if (data.verifiedAt instanceof Date) row.verifiedAt = data.verifiedAt;
            if (data.consumedAt instanceof Date) row.consumedAt = data.consumedAt;
          }
          return { count: hits.length };
        },
      ),
    },
    otpDeliveryLog: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            otpRequestId: string;
            status: string;
            channel: string;
            target: string;
            provider: string;
            error?: string | null;
          };
        }) => {
          const row: DeliveryRow = {
            id: `d${++seq}`,
            otpRequestId: data.otpRequestId,
            status: data.status,
            channel: data.channel,
            target: data.target,
            provider: data.provider,
            error: data.error ?? null,
            createdAt: new Date(),
          };
          store.deliveries.push(row);
          return row;
        },
      ),
      count: vi.fn(
        async ({ where }: { where?: { status?: string; createdAt?: { gte?: Date } } }) =>
          store.deliveries.filter((d) => {
            if (where?.status && d.status !== where.status) return false;
            if (where?.createdAt?.gte && d.createdAt < where.createdAt.gte) return false;
            return true;
          }).length,
      ),
    },
    // AUTH-SĐT P4 — tra email dự phòng (findVerifiedFallbackEmail).
    user: {
      findUnique: vi.fn(async () => fallbackUser),
      findFirst: vi.fn(async () => fallbackUser),
    },
  },
}));

const SETTINGS: Record<string, number> = {
  "otp.ttlMinutes": 5,
  "otp.maxAttempts": 5,
  "otp.resendCooldownSec": 60,
  "otp.dailyLimit": 8,
  "otp.globalDailyCap": 300,
  "otp.globalKillSwitch": 500,
};
vi.mock("@/lib/settings/service", () => ({
  getSetting: vi.fn(async (key: string) => SETTINGS[key]),
}));

vi.mock("@/lib/security/signing-key", () => ({
  getSigningSecret: () => "test-secret-key-for-otp-hmac-0123456789",
}));

// Provider giả — điều khiển được thành/bại để test §3.5 + P4.
// Service canonical hoá target trước khi gọi getOtpProviderFor → phân nhánh
// bằng "toàn chữ số" là đủ (SĐT canonical = 84…, email luôn có ký tự khác số).
let sendOk = true;
let znsDegraded = false; // P4 — mô phỏng AUTH_ZNS_DEGRADED
let fallbackOk = true;
let fallbackUser: { email: string; emailVerified: Date | null } | null = null;
const sendSpy = vi.fn(async () => ({ ok: sendOk, provider: "test", error: sendOk ? undefined : "BOOM" }));
const fallbackSendSpy = vi.fn(async () => ({
  ok: fallbackOk,
  provider: "resend-test",
  error: fallbackOk ? undefined : "EMAIL_BOOM",
}));
vi.mock("./provider", () => ({
  getOtpProviderFor: (target: string) => {
    if (!/^[0-9]+$/.test(target)) return { channel: "EMAIL", name: "test", send: sendSpy };
    if (znsDegraded) return null;
    return { channel: "ZALO", name: "zalo-test", send: sendSpy };
  },
  emailOtpProvider: {
    channel: "EMAIL",
    name: "resend-test",
    send: (...args: unknown[]) => fallbackSendSpy(...(args as [])),
  },
}));

import { issueOfflineOtp, requestOtp, verifyAndConsumeOtp } from "./service";

const TARGET = "ph@example.com";

/** Lấy mã plain từ lần gửi gần nhất (provider giả nhận `code`). */
function lastSentCode(): string {
  const call = sendSpy.mock.calls.at(-1) as unknown as [{ code: string }];
  return call[0].code;
}

beforeEach(() => {
  vi.unstubAllEnvs();
  store.otps = [];
  store.deliveries = [];
  seq = 0;
  sendOk = true;
  znsDegraded = false;
  fallbackOk = true;
  fallbackUser = null;
  sendSpy.mockClear();
  fallbackSendSpy.mockClear();
  for (const k of Object.keys(SETTINGS)) {
    SETTINGS[k] = { "otp.ttlMinutes": 5, "otp.maxAttempts": 5, "otp.resendCooldownSec": 60, "otp.dailyLimit": 8, "otp.globalDailyCap": 300, "otp.globalKillSwitch": 500 }[k]!;
  }
});

describe("[AUTH-SDT-P0-C1] §3.1 — OTP đã verify KHÔNG còn là vé vào cửa vĩnh viễn", () => {
  it("mã đúng → ok, và bị TIÊU ngay (không còn trạng thái verified-chưa-consume)", async () => {
    await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    const code = lastSentCode();

    const v = await verifyAndConsumeOtp({ target: TARGET, purpose: "ACTIVATION", code });
    expect(v.ok).toBe(true);

    const row = store.otps[0]!;
    expect(row.consumedAt).not.toBeNull();
    expect(row.verifiedAt).not.toBeNull();
  });

  it("HỒI QUY lỗ hổng: sau khi verify thành công, mã SAI phải bị từ chối", async () => {
    await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    const code = lastSentCode();
    await verifyAndConsumeOtp({ target: TARGET, purpose: "ACTIVATION", code });

    // Bản cũ trả { ok: true } cho BẤT KỲ mã nào ở bước này.
    const again = await verifyAndConsumeOtp({
      target: TARGET,
      purpose: "ACTIVATION",
      code: "000000",
    });
    expect(again.ok).toBe(false);
  });

  it("HỒI QUY: mã hết hạn bị từ chối (bản cũ bỏ qua expiresAt sau khi đã verify)", async () => {
    await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    const code = lastSentCode();
    store.otps[0]!.expiresAt = new Date(Date.now() - 1000);

    const v = await verifyAndConsumeOtp({ target: TARGET, purpose: "ACTIVATION", code });
    expect(v.ok).toBe(false);
    expect(v.ok === false && v.error).toMatch(/hết hạn/i);
  });

  it("hai request đồng thời cùng mã đúng → chỉ MỘT cái tiêu được (CAS)", async () => {
    await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    const code = lastSentCode();

    const [a, b] = await Promise.all([
      verifyAndConsumeOtp({ target: TARGET, purpose: "ACTIVATION", code }),
      verifyAndConsumeOtp({ target: TARGET, purpose: "ACTIVATION", code }),
    ]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
  });

  it("[S-05] 40 lượt đoán song song vào maxAttempts=5 ⇒ chỉ ĐÚNG 5 lượt được so mã, attempts cuối ≤ max", async () => {
    SETTINGS["otp.maxAttempts"] = 5;
    await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    const dung = lastSentCode();
    const row = store.otps.at(-1)!;
    const kq = await Promise.all(
      Array.from({ length: 40 }, (_, i) =>
        verifyAndConsumeOtp({ target: TARGET, purpose: "ACTIVATION", code: String(100000 + i).replace(dung, "999999") }),
      ),
    );
    const soSoSanh = kq.filter((r) => !r.ok && /Mã không đúng|Đã khoá/.test(r.error)).length;
    const soChan = kq.filter((r) => !r.ok && /quá số lần/.test(r.error)).length;
    expect(soSoSanh).toBeLessThanOrEqual(5);
    expect(soSoSanh + soChan).toBe(40);
    expect(row.attempts).toBeLessThanOrEqual(row.maxAttempts);
    expect(row.attempts).toBe(5);
  });

  it("[S-05] đua mã ĐÚNG với nhiều lượt đoán sai ⇒ mã đúng thành công tối đa 1 lần", async () => {
    SETTINGS["otp.maxAttempts"] = 5;
    await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    const dung = lastSentCode();
    const kq = await Promise.all([
      ...Array.from({ length: 20 }, () => verifyAndConsumeOtp({ target: TARGET, purpose: "ACTIVATION", code: dung })),
      ...Array.from({ length: 20 }, (_, i) =>
        verifyAndConsumeOtp({ target: TARGET, purpose: "ACTIVATION", code: i === 0 && dung === "999999" ? "888888" : "999999" }),
      ),
    ]);
    expect(kq.filter((r) => r.ok).length).toBeLessThanOrEqual(1);
    expect(store.otps.at(-1)!.attempts).toBeLessThanOrEqual(5);
  });

  it("mã sai → tăng attempts, khoá khi chạm maxAttempts", async () => {
    SETTINGS["otp.maxAttempts"] = 2;
    await requestOtp({ target: TARGET, purpose: "ACTIVATION" });

    const r1 = await verifyAndConsumeOtp({ target: TARGET, purpose: "ACTIVATION", code: "111111" });
    expect(r1.ok).toBe(false);
    await verifyAndConsumeOtp({ target: TARGET, purpose: "ACTIVATION", code: "222222" });

    const blocked = await verifyAndConsumeOtp({
      target: TARGET,
      purpose: "ACTIVATION",
      code: lastSentCode(),
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.ok === false && blocked.error).toMatch(/quá số lần/i);
  });
});

describe("[AUTH-SDT-P0-C2] §3.5 — gửi thất bại không đốt cooldown/hạn mức ngày", () => {
  it("gửi hỏng → KHÔNG bị cooldown chặn lần gửi tiếp theo", async () => {
    sendOk = false;
    const first = await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    expect(first.ok).toBe(false);

    sendOk = true;
    const second = await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    expect(second.ok).toBe(true); // bản cũ: bị chặn 60s dù chưa tin nào tới nơi
  });

  it("gửi hỏng KHÔNG trừ hạn mức ngày", async () => {
    SETTINGS["otp.dailyLimit"] = 1;
    SETTINGS["otp.resendCooldownSec"] = 0;

    sendOk = false;
    await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    sendOk = true;

    const ok = await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    expect(ok.ok).toBe(true);
  });

  it("gửi thành công VẪN trừ hạn mức ngày", async () => {
    SETTINGS["otp.dailyLimit"] = 1;
    SETTINGS["otp.resendCooldownSec"] = 0;

    await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    const over = await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    expect(over.ok).toBe(false);
    expect(over.ok === false && over.error).toMatch(/vượt số lần/i);
  });
});

describe("[AUTH-SDT-P0-C3] §3.2 — trần chi phí toàn hệ thống", () => {
  it("chạm trần ngày → từ chối gửi, KHÔNG gọi provider", async () => {
    SETTINGS["otp.globalDailyCap"] = 2;
    SETTINGS["otp.resendCooldownSec"] = 0;

    await requestOtp({ target: "a@x.com", purpose: "ACTIVATION" });
    await requestOtp({ target: "b@x.com", purpose: "ACTIVATION" });
    const callsBefore = sendSpy.mock.calls.length;

    const blocked = await requestOtp({ target: "c@x.com", purpose: "ACTIVATION" });
    expect(blocked.ok).toBe(false);
    expect(sendSpy.mock.calls.length).toBe(callsBefore); // không đốt thêm tiền
    // Cờ systemHalt là thứ đường công khai dựa vào để biết được phép báo thật.
    expect(blocked.ok === false && blocked.systemHalt).toBe(true);
  });

  it("vượt hạn mức NGÀY của riêng 1 target KHÔNG được gắn systemHalt (chống oracle §3.4)", async () => {
    SETTINGS["otp.dailyLimit"] = 1;
    SETTINGS["otp.resendCooldownSec"] = 0;

    await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    const over = await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    expect(over.ok).toBe(false);
    // Nhánh này CHỈ xảy ra với target có thật → báo thật là dựng lại oracle.
    expect(over.ok === false && over.systemHalt).toBeFalsy();
  });

  it("kill-switch chặn ở ngưỡng cao hơn trần ngày", async () => {
    SETTINGS["otp.globalDailyCap"] = 100;
    SETTINGS["otp.globalKillSwitch"] = 1;
    SETTINGS["otp.resendCooldownSec"] = 0;

    await requestOtp({ target: "a@x.com", purpose: "ACTIVATION" });
    const blocked = await requestOtp({ target: "b@x.com", purpose: "ACTIVATION" });
    expect(blocked.ok).toBe(false);
  });
});

describe("[AUTH-SDT-P2-C1] cửa test OTP_TEST_FIXED_CODE", () => {
  it("set biến (non-prod) → mã sinh ra đúng bằng giá trị cố định, verify đi đường thật", async () => {
    vi.stubEnv("OTP_TEST_FIXED_CODE", "424242");

    await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    expect(lastSentCode()).toBe("424242");

    const v = await verifyAndConsumeOtp({ target: TARGET, purpose: "ACTIVATION", code: "424242" });
    expect(v.ok).toBe(true);
    // Cửa test không được nới lỏng CAS: mã đã tiêu thì nhập lại phải bị từ chối.
    const again = await verifyAndConsumeOtp({
      target: TARGET,
      purpose: "ACTIVATION",
      code: "424242",
    });
    expect(again.ok).toBe(false);
  });

  it("không set biến → mã vẫn ngẫu nhiên 6 chữ số", async () => {
    await requestOtp({ target: TARGET, purpose: "ACTIVATION" });
    expect(lastSentCode()).toMatch(/^[1-9][0-9]{5}$/);
  });

  it("giá trị sai định dạng (không phải 6 chữ số) → requestOtp nổ, không im lặng", async () => {
    vi.stubEnv("OTP_TEST_FIXED_CODE", "12ab56");
    await expect(requestOtp({ target: TARGET, purpose: "ACTIVATION" })).rejects.toThrow(
      /6 chữ số/,
    );
  });

  it("production khởi động mà thấy biến này → THROW ngay khi nạp module", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("OTP_TEST_FIXED_CODE", "424242");
    vi.resetModules();
    await expect(import("./service")).rejects.toThrow(/OTP_TEST_FIXED_CODE/);
    vi.unstubAllEnvs();
    vi.resetModules();
  });
});

describe("[AUTH-SDT-P2-C2] P1 DoD — 0905… và 84905… là CÙNG một target", () => {
  it("xin mã bằng 0905… rồi xin lại bằng +84905… → dính CHUNG cooldown", async () => {
    const r1 = await requestOtp({ target: "0905 123 456", purpose: "ACTIVATION" });
    expect(r1.ok).toBe(true);

    const r2 = await requestOtp({ target: "+84905123456", purpose: "ACTIVATION" });
    expect(r2.ok).toBe(false);
    expect(r2.ok === false && r2.cooldownSec).toBeGreaterThan(0);
  });

  it("hai cách gõ dùng CHUNG hạn mức ngày (không nhân đôi được 8 tin/ngày)", async () => {
    SETTINGS["otp.resendCooldownSec"] = 0;
    SETTINGS["otp.dailyLimit"] = 1;

    await requestOtp({ target: "0905123456", purpose: "ACTIVATION" });
    const over = await requestOtp({ target: "84905123456", purpose: "ACTIVATION" });
    expect(over.ok).toBe(false);
    expect(over.ok === false && over.error).toMatch(/vượt số lần/i);
  });

  it("xin mã bằng 0905… nhưng verify bằng +84 905… vẫn khớp", async () => {
    await requestOtp({ target: "0905123456", purpose: "ACTIVATION" });
    const v = await verifyAndConsumeOtp({
      target: "+84 905 123 456",
      purpose: "ACTIVATION",
      code: lastSentCode(),
    });
    expect(v.ok).toBe(true);
  });
});

describe("[AUTH-SDT-P4-C1] provider theo loại target + fallback email 2-delivery", () => {
  const PHONE = "0905123456"; // service canonical hoá thành 84905123456

  it("target SĐT → đi kênh ZALO; email → kênh EMAIL (QĐ-5)", async () => {
    await requestOtp({ target: PHONE, purpose: "ACTIVATION" });
    expect(store.deliveries.at(-1)?.channel).toBe("ZALO");

    await requestOtp({ target: "ph@example.com", purpose: "ACTIVATION" });
    expect(store.deliveries.at(-1)?.channel).toBe("EMAIL");
  });

  it("ZNS fail + user có email VERIFIED → gửi email dự phòng, 2 delivery/1 request, kết quả ok", async () => {
    sendOk = false;
    fallbackUser = { email: "ph@example.com", emailVerified: new Date() };

    const r = await requestOtp({ target: PHONE, purpose: "ACTIVATION" });
    expect(r.ok).toBe(true);

    const rows = store.deliveries.filter((d) => d.otpRequestId === store.otps[0]!.id);
    expect(rows.map((d) => [d.channel, d.status])).toEqual([
      ["ZALO", "FAILED"],
      ["EMAIL", "SENT"],
    ]);
    // Delivery email ghi ĐÚNG địa chỉ đã gửi tới, còn OtpRequest.target vẫn là SĐT.
    expect(rows[1]!.target).toBe("ph@example.com");
    expect(store.otps[0]!.target).toBe("84905123456");

    // Verify vẫn bằng SĐT — mã lấy từ lần gửi email dự phòng.
    const call = fallbackSendSpy.mock.calls.at(-1) as unknown as [{ code: string }];
    const v = await verifyAndConsumeOtp({ target: PHONE, purpose: "ACTIVATION", code: call[0].code });
    expect(v.ok).toBe(true);
  });

  it("ZNS fail + email CHƯA verify → KHÔNG gửi email, deliveryFailed (không giả vờ thành công)", async () => {
    sendOk = false;
    fallbackUser = { email: "ph@example.com", emailVerified: null };

    const r = await requestOtp({ target: PHONE, purpose: "ACTIVATION" });
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.deliveryFailed).toBe(true);
    expect(fallbackSendSpy).not.toHaveBeenCalled();
    // §3.5 vẫn giữ: cả 2 kênh đều không SENT → không đốt cooldown/hạn mức.
    expect(store.deliveries.every((d) => d.status !== "SENT")).toBe(true);
  });

  it("AUTH_ZNS_DEGRADED + có email verified → bỏ qua ZNS, chỉ 1 delivery EMAIL", async () => {
    znsDegraded = true;
    fallbackUser = { email: "ph@example.com", emailVerified: new Date() };

    const r = await requestOtp({ target: PHONE, purpose: "ACTIVATION" });
    expect(r.ok).toBe(true);
    expect(sendSpy).not.toHaveBeenCalled(); // ZNS không được gọi
    expect(store.deliveries.map((d) => [d.channel, d.status])).toEqual([["EMAIL", "SENT"]]);
  });

  it("AUTH_ZNS_DEGRADED + KHÔNG có email dự phòng → từ chối, KHÔNG tạo OtpRequest rác", async () => {
    znsDegraded = true;
    fallbackUser = null;

    const r = await requestOtp({ target: PHONE, purpose: "ACTIVATION" });
    expect(r.ok).toBe(false);
    expect(store.otps).toHaveLength(0);
  });
});

describe("[HF6-W4-CAO1] khongDuPhongEmail — luồng chứng minh GIỮ SĐT không bao giờ gửi mã sang email dự phòng", () => {
  const PHONE = "0905123456";

  it("ZNS hỏng + userId có email VERIFIED ⇒ KHÔNG gửi email, deliveryFailed, không lượt SENT nào (mã không tới tay ai)", async () => {
    sendOk = false;
    fallbackUser = { email: "ke-gian@example.com", emailVerified: new Date() };
    const r = await requestOtp({ target: PHONE, purpose: "CHANGE_CONTACT", userId: "u-ke-gian", khongDuPhongEmail: true });
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.deliveryFailed).toBe(true);
    expect(fallbackSendSpy).not.toHaveBeenCalled();
    expect(store.deliveries.map((d) => [d.channel, d.status])).toEqual([["ZALO", "FAILED"]]);
  });

  it("AUTH_ZNS_DEGRADED + có email dự phòng ⇒ từ chối, KHÔNG tạo OtpRequest, không gửi email", async () => {
    znsDegraded = true;
    fallbackUser = { email: "ke-gian@example.com", emailVerified: new Date() };
    const r = await requestOtp({ target: PHONE, purpose: "ACTIVATION", userId: "u", khongDuPhongEmail: true });
    expect(r.ok).toBe(false);
    expect(store.otps).toHaveLength(0);
    expect(fallbackSendSpy).not.toHaveBeenCalled();
  });

  it("đối chứng: KHÔNG bật cờ ⇒ hành vi cũ giữ nguyên (vẫn dự phòng email)", async () => {
    sendOk = false;
    fallbackUser = { email: "ph@example.com", emailVerified: new Date() };
    const r = await requestOtp({ target: PHONE, purpose: "CHANGE_CONTACT", userId: "u" });
    expect(r.ok).toBe(true);
    expect(fallbackSendSpy).toHaveBeenCalledTimes(1);
  });

  it("ZNS gửi được ⇒ cờ không đổi gì (1 lượt ZALO SENT)", async () => {
    const r = await requestOtp({ target: PHONE, purpose: "CHANGE_CONTACT", userId: "u", khongDuPhongEmail: true });
    expect(r.ok).toBe(true);
    expect(store.deliveries.map((d) => [d.channel, d.status])).toEqual([["ZALO", "SENT"]]);
  });
});

describe("[KPQ-OTP] mã tại quầy: cấp lại thì mã cũ chết; xác minh GIỮ NGUYÊN luật «mã mới nhất» (16/12/2026)", () => {
  const SDT = "0905123456";
  it("[KPQ-OTP-01] thứ tự thật: Zalo hỏng TRƯỚC (dòng FAILED) rồi mới ra quầy ⇒ cấp mã (huyMaCu) giết dòng cũ ⇒ mã quầy dùng được", async () => {
    sendOk = false; // Zalo chết, không email dự phòng
    const gui = await requestOtp({ target: SDT, purpose: "RESET", userId: "u1" });
    expect(gui.ok).toBe(false);
    store.otps.forEach((r) => (r.createdAt = new Date(Date.now() - 120_000)));
    const quay = await issueOfflineOtp({ target: SDT, purpose: "RESET", userId: "u1", huyMaCu: true });
    expect(quay.ok).toBe(true);
    const v = await verifyAndConsumeOtp({ target: SDT, purpose: "RESET", code: (quay as { code: string }).code });
    expect(v.ok).toBe(true);
  });
  it("[KPQ-OTP-02] GIỚI HẠN ĐÃ BIẾT: nhận mã quầy rồi lại bấm «Gửi mã» ⇒ dòng mới hơn thắng (kể cả gửi hỏng) ⇒ mã quầy bị từ chối, nhân viên cấp lại. Cố ý KHÔNG nới luật xác minh chung (CI/cổng thử dùng mã cố định với kênh gửi giả; Zalo hết giờ vẫn có thể đã tới tay)", async () => {
    const quay = await issueOfflineOtp({ target: SDT, purpose: "RESET", userId: "u1", huyMaCu: true });
    store.otps.forEach((r) => (r.createdAt = new Date(Date.now() - 120_000)));
    sendOk = false;
    await requestOtp({ target: SDT, purpose: "RESET", userId: "u1" });
    const v = await verifyAndConsumeOtp({ target: SDT, purpose: "RESET", code: (quay as { code: string }).code });
    expect(v.ok).toBe(false);
  });
  it("[KPQ-OTP-03] mã có mọi lượt gửi FAILED vẫn xác minh được khi người dùng có mã (luật cũ giữ nguyên — cửa mã cố định của CI dựa vào đây)", async () => {
    sendOk = false;
    await requestOtp({ target: SDT, purpose: "RESET" });
    const code = lastSentCode();
    expect(store.deliveries.every((d) => d.status === "FAILED")).toBe(true);
    expect((await verifyAndConsumeOtp({ target: SDT, purpose: "RESET", code })).ok).toBe(true);
  });
  it("[KPQ-OTP-04] huyMaCu: cấp lại ⇒ mã quầy cũ + mã Zalo cũ còn treo của tài khoản đều chết", async () => {
    await requestOtp({ target: SDT, purpose: "RESET", userId: "u1" });
    const zalo = lastSentCode();
    store.otps.forEach((r) => (r.createdAt = new Date(Date.now() - 120_000)));
    const q1 = await issueOfflineOtp({ target: SDT, purpose: "RESET", userId: "u1", huyMaCu: true });
    store.otps.forEach((r) => (r.createdAt = new Date(Date.now() - 120_000)));
    const q2 = await issueOfflineOtp({ target: SDT, purpose: "RESET", userId: "u1", huyMaCu: true });
    expect(store.otps.filter((r) => r.consumedAt === null)).toHaveLength(1);
    // mã sống duy nhất là q2; q1 và mã Zalo đã chết
    const conSong = store.otps.find((r) => r.consumedAt === null)!;
    expect(conSong.createdAt.getTime()).toBeGreaterThan(Date.now() - 60_000);
    expect((await verifyAndConsumeOtp({ target: SDT, purpose: "RESET", code: (q1 as { code: string }).code })).ok).toBe(false);
    expect((await verifyAndConsumeOtp({ target: SDT, purpose: "RESET", code: zalo })).ok).toBe(false);
    expect((await verifyAndConsumeOtp({ target: SDT, purpose: "RESET", code: (q2 as { code: string }).code })).ok).toBe(true);
  });
  it("[KPQ-OTP-05] đối chứng: không bật huyMaCu (mã kích hoạt tại quầy) ⇒ hành vi cũ, không đụng mã khác", async () => {
    await issueOfflineOtp({ target: SDT, purpose: "ACTIVATION", userId: "u1" });
    store.otps.forEach((r) => (r.createdAt = new Date(Date.now() - 120_000)));
    await issueOfflineOtp({ target: SDT, purpose: "ACTIVATION", userId: "u1" });
    expect(store.otps.filter((r) => r.consumedAt === null)).toHaveLength(2);
  });
  it("[KPQ-OTP-06] replay: mã quầy dùng một lần", async () => {
    const q = await issueOfflineOtp({ target: SDT, purpose: "RESET", userId: "u1", huyMaCu: true });
    const code = (q as { code: string }).code;
    expect((await verifyAndConsumeOtp({ target: SDT, purpose: "RESET", code })).ok).toBe(true);
    expect((await verifyAndConsumeOtp({ target: SDT, purpose: "RESET", code })).ok).toBe(false);
  });
});
