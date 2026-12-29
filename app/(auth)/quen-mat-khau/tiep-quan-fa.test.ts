// @vitest-environment node
/** FA W4 F6 — quên mật khẩu: chủ số thật (Zalo) lấy lại TK gia đình bị chiếm số. Dữ liệu GIẢ. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  user: { id: "u1", accountStatus: "ACTIVE", isActive: true, deletedAt: null, phoneVerifiedAt: null, email: "kechiem@example.invalid", createdAt: new Date("2026-11-20T00:00:00Z") } as Record<string, unknown>,
  fa: true,
  timCon: vi.fn(async (_a: { where: Record<string, unknown> }) => [{ id: "hv-moi" }]),
  audit: [] as Record<string, unknown>[],
  auditUser: [] as Record<string, unknown>[],
  zalo: true,
  update: vi.fn(async (_a: { data: Record<string, unknown> }) => ({})),
  voHieu: vi.fn(async (_u: string, _tx?: unknown) => {}),
  huyOtp: vi.fn(async (_a: { where: Record<string, unknown>; data: Record<string, unknown> }) => ({ count: 2 })),
  requestOtp: vi.fn(async (_a: Record<string, unknown>) => ({ ok: true })),
  lienKet: vi.fn(async (_a: { where: Record<string, unknown>; data: Record<string, unknown> }) => ({ count: 1 })),
  baoEmail: vi.fn(async (_a: { email: string }) => true),
  dbTrucTiep: vi.fn(),
}));
vi.mock("bcryptjs", () => ({ default: { hash: async () => "hash-moi" } }));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique: async () => ({ accounts: [], ...M.user }), update: async (a: { data: Record<string, unknown> }) => (M.dbTrucTiep(), M.update(a)) },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({ user: { update: M.update }, otpRequest: { updateMany: M.huyOtp }, student: { findMany: M.timCon, updateMany: M.lienKet } }),
  },
}));
vi.mock("@/lib/otp/service", () => ({ requestOtp: M.requestOtp, verifyAndConsumeOtp: async () => ({ ok: true, otpId: "otp1", userId: null }) }));
vi.mock("@/lib/audit/log", () => ({ logUserAudit: async (a: Record<string, unknown>) => void M.auditUser.push(a) }));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: async (a: Record<string, unknown>) => void M.audit.push(a) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }));
vi.mock("@/lib/audit/headers", () => ({ getRequestMetadata: async () => ({}) }));
vi.mock("@/lib/settings/service", () => ({ getSetting: async () => 60 }));
vi.mock("@/lib/parents/mat-khau-khoi-tao", () => ({ coDauFaHeThong: async () => M.fa, voHieuMatKhauKhoiTao: M.voHieu }));
vi.mock("@/lib/parents/thu-cap-tai-khoan", () => ({ guiThuBaoTiepQuan: M.baoEmail }));
vi.mock("@/lib/parents/bang-chung-sdt", () => ({ maDaGuiQuaZaloToiSo: async () => M.zalo }));

import { requestPasswordResetOtp, resetPassword } from "./_actions";

const dauVao = (identifier: string) => ({ identifier, code: "123456", password: "MatKhauMoi123" });

describe("[FA-F6] resetPassword với TK gia đình chưa xác minh SĐT", () => {
  beforeEach(() => {
    M.user = { id: "u1", accountStatus: "ACTIVE", isActive: true, deletedAt: null, phoneVerifiedAt: null, email: "kechiem@example.invalid" };
    M.user.createdAt = new Date("2026-11-20T00:00:00Z");
    M.audit.length = 0;
    M.timCon.mockClear();
    M.timCon.mockImplementation(async () => [{ id: "hv-moi" }]);
    M.fa = true;
    M.zalo = true;
    M.update.mockClear();
    M.voHieu.mockClear();
    M.huyOtp.mockClear();
    M.requestOtp.mockClear();
    M.lienKet.mockClear();
    M.auditUser.length = 0;
    M.baoEmail.mockClear();
    M.dbTrucTiep.mockClear();
  });

  it("[FA-F6-A1] kênh SĐT + mã gửi qua Zalo ⇒ đặt mật khẩu + set phoneVerifiedAt + xoá email/emailVerified + vô hiệu mật khẩu khởi tạo, CÙNG giao dịch", async () => {
    expect((await resetPassword(dauVao("0912345678"))).ok).toBe(true);
    const data = M.update.mock.calls[0]![0].data;
    expect(data.phoneVerifiedAt).toBeInstanceOf(Date);
    expect(data.email).toBeNull();
    expect(data.emailVerified).toBeNull();
    expect(data.tokenVersion).toEqual({ increment: 1 });
    expect(M.voHieu).toHaveBeenCalledWith("u1", expect.anything());
  });

  it("[FA-F6-A9] MỌI lần đặt lại (tiếp quản · FA thường · tài khoản cũ) ⇒ gỡ liên kết Google trong CHÍNH phép ghi mật khẩu; nhật ký chỉ ghi khi thật sự có liên kết", async () => {
    for (const [zalo, fa, co] of [[true, true, true], [false, true, false], [false, false, true]] as const) {
      M.zalo = zalo;
      M.fa = fa;
      M.user.accounts = co ? [{ id: "acc" }] : [];
      M.update.mockClear();
      M.auditUser.length = 0;
      expect((await resetPassword(dauVao("0912345678"))).ok).toBe(true);
      expect(M.update).toHaveBeenCalledTimes(1);
      expect(M.update.mock.calls[0]![0].data).toMatchObject({ password: "hash-moi", accounts: { deleteMany: { provider: "google" } } });
      expect((M.auditUser[0]!.changedFields as string[]).includes("accounts.google")).toBe(co);
    }
  });

  it("[FA-F6-A2] kênh EMAIL (định danh bằng email) ⇒ chỉ đặt lại mật khẩu, KHÔNG set phoneVerifiedAt, KHÔNG xoá email", async () => {
    await resetPassword(dauVao("squatter@example.test"));
    const data = M.update.mock.calls[0]![0].data;
    expect(data).not.toHaveProperty("phoneVerifiedAt");
    expect(data).not.toHaveProperty("email");
  });

  it("[FA-F6-A3] mã KHÔNG đến từ Zalo (email dự phòng / quầy) ⇒ KHÔNG tiếp quản", async () => {
    M.zalo = false;
    await resetPassword(dauVao("0912345678"));
    expect(M.update.mock.calls[0]![0].data).not.toHaveProperty("phoneVerifiedAt");
  });

  it("[FA-F6-A4] tài khoản cũ (không dấu FA) ⇒ hành vi cũ, không đụng voHieu", async () => {
    M.fa = false;
    await resetPassword(dauVao("0912345678"));
    expect(M.update.mock.calls[0]![0].data).not.toHaveProperty("phoneVerifiedAt");
    expect(M.voHieu).not.toHaveBeenCalled();
  });

  it("[FA-F6-A5] SĐT đã xác minh trước đó ⇒ đặt lại thường, không xoá email", async () => {
    M.user = { ...M.user, phoneVerifiedAt: new Date() };
    await resetPassword(dauVao("0912345678"));
    expect(M.update.mock.calls[0]![0].data).not.toHaveProperty("email");
  });

  it("[FA-F6-A6] tiếp quản ⇒ MỌI OtpRequest chưa tiêu của số (cả dạng 0… lẫn 84…) và của tài khoản bị vô hiệu CÙNG giao dịch (F-A của W6b)", async () => {
    await resetPassword(dauVao("0912345678"));
    expect(M.huyOtp).toHaveBeenCalledTimes(1);
    const a = M.huyOtp.mock.calls[0]![0];
    expect(a.where).toMatchObject({ consumedAt: null });
    const or = JSON.stringify(a.where.OR);
    expect(or).toContain("u1");
    expect(or).toContain("0912345678");
    expect(or).toContain("84912345678");
    expect(a.data.consumedAt).toBeInstanceOf(Date);
  });

  it("[FA-F6-A8] tiếp quản ⇒ gắn lại học viên chưa có phụ huynh theo SĐT (cùng giao dịch) VÀ báo email CŨ (không PII)", async () => {
    await resetPassword(dauVao("0912345678"));
    expect(M.lienKet).toHaveBeenCalledTimes(1);
    const a = M.lienKet.mock.calls[0]![0];
    expect(a.where).toMatchObject({ parentUserId: null, id: { in: ["hv-moi"] } });
    expect(a.data).toEqual({ parentUserId: "u1" });
    expect(M.baoEmail).toHaveBeenCalledTimes(1);
    expect(M.baoEmail.mock.calls[0]![0]).toEqual({ email: "kechiem@example.invalid" });
  });

  it("[FA-N1-1] N1: chỉ gắn học viên phát sinh TỪ LÚC tài khoản FA giữ số (createdAt >= User.createdAt) + chưa có phụ huynh + khớp SĐT (mọi dạng)", async () => {
    await resetPassword(dauVao("0912345678"));
    const w = M.timCon.mock.calls[0]![0].where as Record<string, unknown>;
    expect(w).toMatchObject({ parentUserId: null, deletedAt: null, createdAt: { gte: new Date("2026-11-20T00:00:00Z") } });
    expect(JSON.stringify(w.parentPhone)).toContain("84912345678");
    expect(JSON.stringify(w.parentPhone)).toContain("0912345678");
  });

  it("[FA-N1-2] N1: mỗi lần gắn có audit — id học viên + số lượng, KHÔNG PII (SĐT/email/tên)", async () => {
    M.timCon.mockImplementation(async () => [{ id: "hv1" }, { id: "hv2" }]);
    M.lienKet.mockImplementationOnce(async () => ({ count: 2 }));
    await resetPassword(dauVao("0912345678"));
    expect(M.audit).toHaveLength(1);
    const a = M.audit[0] as { action: string; entityId: string; newValues: Record<string, unknown>; tx?: unknown };
    expect(a.action).toBe("RELINK_STUDENTS_AFTER_TAKEOVER");
    expect(a.entityId).toBe("u1");
    expect(a.newValues).toEqual({ soHocVien: 2, studentIds: ["hv1", "hv2"] });
    expect(a.tx).toBeDefined(); // cùng giao dịch
    expect(JSON.stringify(a)).not.toMatch(/0912345678|84912345678|kechiem/);
  });

  it("[FA-N1-3] N1: không có học viên nào đủ điều kiện (hồ sơ cũ trước mốc) ⇒ KHÔNG updateMany, KHÔNG audit; vẫn tiếp quản bình thường", async () => {
    M.timCon.mockImplementation(async () => []);
    expect((await resetPassword(dauVao("0912345678"))).ok).toBe(true);
    expect(M.lienKet).not.toHaveBeenCalled();
    expect(M.audit).toHaveLength(0);
    expect(M.update.mock.calls[0]![0].data.phoneVerifiedAt).toBeInstanceOf(Date);
  });

  it("[FA-F6-A9] KHÔNG tiếp quản ⇒ không gắn lại học viên, không gửi thư báo", async () => {
    M.zalo = false;
    await resetPassword(dauVao("0912345678"));
    expect(M.lienKet).not.toHaveBeenCalled();
    expect(M.baoEmail).not.toHaveBeenCalled();
  });

  it("[FA-F6-A10] L5-3: tài khoản thường / cờ TẮT (coDauFa=false) ⇒ ĐÚNG MỘT db.user.update như bản gốc, KHÔNG giao dịch, KHÔNG đụng OTP/học viên", async () => {
    M.fa = false;
    await resetPassword(dauVao("0912345678"));
    expect(M.dbTrucTiep).toHaveBeenCalledTimes(1);
    expect(M.update).toHaveBeenCalledTimes(1);
    expect(M.huyOtp).not.toHaveBeenCalled();
    expect(M.lienKet).not.toHaveBeenCalled();
    expect(M.voHieu).not.toHaveBeenCalled();
  });

  it("[FA-F6-A7] KHÔNG tiếp quản (mã không từ Zalo / kênh email / đã xác minh / không dấu FA) ⇒ KHÔNG vô hiệu OTP khác", async () => {
    M.zalo = false;
    await resetPassword(dauVao("0912345678"));
    M.zalo = true;
    await resetPassword(dauVao("squatter@example.test"));
    M.fa = false;
    await resetPassword(dauVao("0912345678"));
    expect(M.huyOtp).not.toHaveBeenCalled();
  });
});

describe("[FA-F6] requestPasswordResetOtp — số chưa xác minh của TK gia đình không nhận mã qua email dự phòng", () => {
  beforeEach(() => {
    M.user = { id: "u1", accountStatus: "ACTIVE", isActive: true, deletedAt: null, phoneVerifiedAt: null, email: "kechiem@example.invalid" };
    M.fa = true;
    M.requestOtp.mockClear();
  });
  it("[FA-F6-R1] SĐT chưa xác minh ∧ có dấu FA ⇒ khongDuPhongEmail = true", async () => {
    await requestPasswordResetOtp("0912345678");
    expect(M.requestOtp.mock.calls[0]![0]).toMatchObject({ purpose: "RESET", khongDuPhongEmail: true });
  });
  it("[FA-F6-R2] đã xác minh SĐT, hoặc không có dấu FA, hoặc kênh email ⇒ giữ hành vi cũ (khongDuPhongEmail = false)", async () => {
    M.user = { ...M.user, phoneVerifiedAt: new Date() };
    await requestPasswordResetOtp("0912345678");
    M.user = { ...M.user, phoneVerifiedAt: null };
    M.fa = false;
    await requestPasswordResetOtp("0912345678");
    M.fa = true;
    await requestPasswordResetOtp("squatter@example.test");
    for (const c of M.requestOtp.mock.calls) expect(c[0]).toMatchObject({ khongDuPhongEmail: false });
    expect(M.requestOtp).toHaveBeenCalledTimes(3);
  });
});
