// @vitest-environment node
/**
 * [KQ-E01-*] POST /api/disc/gui-ho-so — NHÁNH THƯ KẾT QUẢ THẬT (E01), chạy TỪ ĐIỂM KÍCH HOẠT THẬT: route thật + `guiHoSo` THẬT (CAS) + cổng gửi thật của `thu-ket-qua-that`.
 * Chỉ biên ngoài được giả: nhà cung cấp thư (`sendEmail`), kho bài DISC (CAS trong bộ nhớ), DB người dùng, phiên, tần suất, cookie. Không mạng/DB thật/thư thật. Dữ liệu GIẢ.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KQ_DISC_GIA_DAY_DU } from "@/lib/email/mau-goc-gia-dinh/kq-disc-gia";

type Bai = { emailStatus: "NONE" | "QUEUED" | "SENT" | "FAILED"; capNhatLuc: Date; emailTo: string | null; tokenHash: string | null };
const m = vi.hoisted(() => ({
  bai: { emailStatus: "NONE", capNhatLuc: new Date("2026-12-03T00:00:00Z"), emailTo: null, tokenHash: null } as Bai,
  rateLimit: vi.fn(),
  gui: vi.fn(),
  auth: vi.fn(),
  phaiDoiMk: vi.fn(),
  userTim: vi.fn(),
  userDoc: vi.fn(),
  baiTim: vi.fn(),
  dungKq: vi.fn(),
  lead: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/email/send", () => ({ sendEmail: m.gui }));
vi.mock("@/lib/db", () => ({ db: { user: { findFirst: m.userTim, findUnique: m.userDoc }, discSubmission: { findFirst: m.baiTim }, idempotencyKey: {} } }));
vi.mock("@/lib/auth", () => ({ auth: m.auth }));
vi.mock("@/lib/auth/phai-doi-mat-khau", () => ({ docPhaiDoiMatKhau: m.phaiDoiMk }));
vi.mock("@/lib/disc/phone-key", async (orig) => ({ ...(await orig<typeof import("@/lib/disc/phone-key")>()), phoneKeyCuaSdt: (s: unknown) => (typeof s === "string" && s ? `pk:${s}` : null) }));
vi.mock("@/lib/disc/tai-bao-cao-ho-so", () => ({ dungKetQuaCongKhaiTuBai: m.dungKq }));
vi.mock("@/lib/goc-gia-dinh/server/qua-khac-dang-bat", () => ({ tenQuaKhacDangBat: vi.fn(async () => []) }));
vi.mock("@/lib/disc/tien-trinh/server", () => ({ docSubmissionIdTuCookie: vi.fn(async () => "sub1"), docLeadIdTuCookie: vi.fn(async () => null), danhDauDaYeuCauHoSo: m.lead }));
// Kho bài: CAS thật theo `gianhLuot` của hợp đồng (trạng thái + updatedAt phải còn nguyên; QUEUED còn hạn không giành được).
vi.mock("@/lib/disc/email-ho-so-prisma", () => ({
  gioiHanHoSoThat: { theoDiaChi: async () => true, theoBai: async () => true },
  timBaiTheoKhoaLuot: async () => ({ id: "sub1", leadId: null }),
  hoSoStore: {
    layBai: async () => ({
      id: "sub1", emailTo: m.bai.emailTo, emailStatus: m.bai.emailStatus, emailVerifiedAt: null, emailVerifyTokenHash: m.bai.tokenHash, emailVerifyExpiresAt: null,
      claimStatus: "PENDING_CLAIM", deletedAt: null, retainUntil: new Date("2027-12-03T00:00:00Z"), capNhatLuc: m.bai.capNhatLuc,
    }),
    gianhLuot: async (p: { email: string; tokenHash: string; truoc: { emailStatus: string; capNhatLuc: Date }; now: Date }) => {
      if (m.bai.emailStatus !== p.truoc.emailStatus || m.bai.capNhatLuc.getTime() !== p.truoc.capNhatLuc.getTime()) return false;
      m.bai = { emailStatus: "QUEUED", capNhatLuc: new Date(m.bai.capNhatLuc.getTime() + 1), emailTo: p.email, tokenHash: p.tokenHash };
      return true;
    },
    danhDauDaGui: async () => void (m.bai = { ...m.bai, emailStatus: "SENT", capNhatLuc: new Date() }), // `updatedAt` thật = bây giờ ⇒ cooldown 60 giây của guiHoSo có nghĩa
    danhDauLoi: async () => void (m.bai = { ...m.bai, emailStatus: "FAILED", tokenHash: null, capNhatLuc: new Date(m.bai.capNhatLuc.getTime() + 1) }),
    hoanTac: async () => true,
  },
}));

import { mauLogKetQua } from "@/lib/goc-gia-dinh/server/thu-ket-qua";
import { POST } from "./route";

const MAIL = "phu.huynh@example.com";
const KHOA = "k".repeat(22);
const post = () =>
  new Request("http://localhost/api/disc/gui-ho-so", { method: "POST", body: JSON.stringify({ email: MAIL, idempotencyKey: KHOA }), headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" } });
const thu = () => m.gui.mock.calls.map((c) => c[0] as { to: string; subject: string; bodyText: string; bodyHtml: string; logSubject?: string; logBodyText?: string; logBodyHtml?: string; idempotencyKey?: string });

const dungDieuKien = () => {
  m.auth.mockResolvedValue({ user: { id: "u1", role: "PARENT" } });
  m.userTim.mockResolvedValue({ email: MAIL, emailVerified: new Date() });
  m.userDoc.mockResolvedValue({ phone: "0900000401" });
  m.baiTim.mockResolvedValue({ createdAt: new Date(), subjects: [] });
  m.dungKq.mockReturnValue(KQ_DISC_GIA_DAY_DU);
};

const env0 = { ...process.env };
beforeEach(() => {
  process.env.DISC_ENABLED = "true";
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  process.env.DISC_MOI_ENABLED = "true";
  process.env.NEXTAUTH_URL = "https://test.satarobo.vn";
  process.env.RESEND_API_KEY = "re_khoa_gia_cho_test";
  // W15 D-2: thư DISC MỚI cần cờ gửi + allowlist ĐỊA CHỈ CỤ THỂ (mục `@miền` không tính).
  process.env.DISC_EMAIL_SEND_ENABLED = "true";
  process.env.GGD_EMAIL_ALLOWLIST = "phu.huynh@example.com";
  m.bai = { emailStatus: "NONE", capNhatLuc: new Date("2026-12-03T00:00:00Z"), emailTo: null, tokenHash: null };
  m.rateLimit.mockReset().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.gui.mockReset().mockResolvedValue({ ok: true, logId: "l1", resendId: "r1" });
  m.auth.mockReset().mockResolvedValue(null);
  m.phaiDoiMk.mockReset().mockResolvedValue(false);
  m.userTim.mockReset().mockResolvedValue(null);
  m.userDoc.mockReset().mockResolvedValue({ phone: "0900000401" });
  m.baiTim.mockReset().mockResolvedValue(null);
  m.dungKq.mockReset().mockReturnValue(null);
  m.lead.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  process.env = { ...env0 };
  vi.restoreAllMocks();
});

describe("[KQ-E01-01] PH đăng nhập + email đã xác minh + bài là của tài khoản ⇒ thư KẾT QUẢ", () => {
  it("1 thư tới đúng email; có điểm thật; biến thể da-co (không mật khẩu); không script/SVG; nhật ký tĩnh; trần/CAS vẫn do guiHoSo", async () => {
    dungDieuKien();
    const res = await POST(post());
    expect(res.status).toBe(200);
    const g = thu();
    expect(g).toHaveLength(1);
    expect(g[0]!.to).toBe(MAIL);
    expect(g[0]!.subject).toBe("Kết quả Robot tính cách của gia đình bạn");
    expect(g[0]!.bodyText).toMatch(/\/100/);
    expect(g[0]!.bodyText).toMatch(/Gia đình mình đã có tài khoản/);
    expect(g[0]!.bodyText).not.toMatch(/Mật khẩu khởi tạo|MK-/);
    expect(g[0]!.bodyText).not.toMatch(/\/disc\/xem#/); // thư kết quả không mang liên kết bearer
    expect(g[0]!.bodyHtml).not.toMatch(/<script|<svg/i);
    // L5-B L4: bắt cả lỗi QUÊN truyền trường nhật ký (`String(undefined)` không chứa bí mật nên `not.toMatch` một mình không bắt được) — phải LÀ đúng mẫu tĩnh.
    expect(typeof g[0]!.logBodyText).toBe("string");
    expect(typeof g[0]!.logBodyHtml).toBe("string");
    expect({ s: g[0]!.logSubject, t: g[0]!.logBodyText, h: g[0]!.logBodyHtml }).toEqual({ s: mauLogKetQua("E01").tieuDe, t: mauLogKetQua("E01").text, h: mauLogKetQua("E01").html });
    expect(g[0]!.logSubject).toBe("Thư kết quả Robot tính cách (E01)");
    expect(`${g[0]!.logBodyText}${g[0]!.logBodyHtml}`).not.toMatch(/\/100|Robot D|Chào|điểm/i);
    expect(g[0]!.idempotencyKey).toMatch(/^disc-ho-so:sub1:/);
    expect(m.bai.emailStatus).toBe("SENT");
    expect(m.lead).toHaveBeenCalledTimes(1);
    // bài được tra theo ĐÚNG (id lượt đã xác định, id tài khoản đang đăng nhập)
    expect(m.baiTim).toHaveBeenCalledTimes(1);
    expect(m.baiTim.mock.calls[0]![0]).toMatchObject({ where: { id: "sub1", phoneKey: "pk:0900000401", deletedAt: null, claimStatus: "PENDING_CLAIM" } });
  });
});

describe("[W15-D2] cờ DISC_EMAIL_SEND_ENABLED / allowlist cụ thể chặn MỌI thư DISC MỚI (kết quả lẫn liên kết) TRƯỚC khi chạm nhà cung cấp", () => {
  it.each([
    ["cờ gửi tắt", { DISC_EMAIL_SEND_ENABLED: "" }],
    ["cờ gửi TRUE (sai hoa)", { DISC_EMAIL_SEND_ENABLED: "TRUE" }],
    ["allowlist chỉ có mục theo miền", { GGD_EMAIL_ALLOWLIST: "@example.com" }],
    ["allowlist ký tự đại diện", { GGD_EMAIL_ALLOWLIST: "*" }],
    ["allowlist rỗng", { GGD_EMAIL_ALLOWLIST: "" }],
    ["địa chỉ ngoài danh sách", { GGD_EMAIL_ALLOWLIST: "nguoi.khac@example.com" }],
  ])("%s ⇒ không thư nào, không ghi «đã gửi», không đánh dấu lead", async (_t, env) => {
    dungDieuKien();
    Object.assign(process.env, env);
    const res = await POST(post());
    expect(thu()).toHaveLength(0);
    expect(m.gui).not.toHaveBeenCalled();
    expect(m.bai.emailStatus).not.toBe("SENT");
    expect(m.lead).not.toHaveBeenCalled();
    expect(res.status).not.toBe(200);
  });
  it("cờ V2 tắt không ảnh hưởng: DISC MỚI bật + cờ gửi bật + đúng địa chỉ ⇒ 1 thư", async () => {
    dungDieuKien();
    process.env.GOC_GIA_DINH_V2_ENABLED = "";
    expect((await POST(post())).status).toBe(200);
    expect(thu()).toHaveLength(1);
  });
});

describe("[KQ-E01-02] thiếu bất kỳ điều kiện nào ⇒ thư LIÊN KẾT (không dữ liệu trẻ), phản hồi y hệt", () => {
  const laKetQua = (t: { bodyText: string }) => /\/100|Kết quả Robot tính cách/.test(t.bodyText);
  it.each([
    ["không phiên", () => undefined],
    ["phiên nhân viên", () => { dungDieuKien(); m.auth.mockResolvedValue({ user: { id: "u9", role: "TEACHER" } }); }],
    ["PH còn bị buộc đổi mật khẩu", () => { dungDieuKien(); m.phaiDoiMk.mockResolvedValue(true); }],
    ["email đích chưa xác minh", () => { dungDieuKien(); m.userTim.mockResolvedValue({ email: MAIL, emailVerified: null }); }],
    ["email đích khác email của tài khoản", () => { dungDieuKien(); m.userTim.mockResolvedValue({ email: "khac@example.com", emailVerified: new Date() }); }],
    ["bài KHÔNG thuộc tài khoản này (phoneKey lệch ⇒ không tìm thấy)", () => { dungDieuKien(); m.baiTim.mockResolvedValue(null); }],
    ["tài khoản không có SĐT", () => { dungDieuKien(); m.userDoc.mockResolvedValue({ phone: null }); }],
    ["không dựng được kết quả (null)", () => { dungDieuKien(); m.dungKq.mockReturnValue(null); }],
    ["đọc bài ném", () => { dungDieuKien(); m.baiTim.mockRejectedValue(new Error("db")); }],
  ])("%s", async (_ten, dung) => {
    dung();
    const res = await POST(post());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true });
    const g = thu();
    expect(g).toHaveLength(1);
    expect(laKetQua(g[0]!)).toBe(false);
    expect(g[0]!.bodyText).toMatch(/\/disc\/xem#/); // đúng thư liên kết cũ
    expect(g[0]!.logSubject).toBeUndefined(); // đường cũ không đổi
  });
  it("hai nhánh trả CÙNG hình dạng phản hồi", async () => {
    dungDieuKien();
    const kq = await (await POST(post())).json();
    m.gui.mockClear();
    m.bai = { emailStatus: "NONE", capNhatLuc: new Date("2026-12-03T00:00:00Z"), emailTo: null, tokenHash: null };
    m.auth.mockResolvedValue(null);
    const lk = await (await POST(post())).json();
    expect(Object.keys(kq).sort()).toEqual(Object.keys(lk).sort());
    expect(kq).toEqual(lk);
  });
});

describe("[KQ-E01-03] idempotent + lỗi nhà cung cấp", () => {
  it("3 yêu cầu đồng thời / bấm đúp ⇒ đúng 1 thư (CAS của guiHoSo), còn lại DANG_GUI hoặc trùng lần", async () => {
    dungDieuKien();
    const kq = await Promise.all([post(), post(), post()].map((r) => POST(r)));
    expect(thu()).toHaveLength(1);
    expect(kq.filter((r) => r.status === 200).length).toBeGreaterThanOrEqual(1);
  });
  it("gửi lại ngay sau khi đã gửi ⇒ không thêm thư", async () => {
    dungDieuKien();
    await POST(post());
    await POST(post());
    expect(thu()).toHaveLength(1);
  });
  it("lỗi tạm thời 2 lần rồi OK ⇒ 3 lần gọi cùng khoá nhà cung cấp, 200", async () => {
    dungDieuKien();
    m.gui
      .mockResolvedValueOnce({ ok: false, logId: "a", error: "application_error: x" })
      .mockResolvedValueOnce({ ok: false, logId: "b", error: "rate_limit_exceeded" })
      .mockResolvedValueOnce({ ok: true, logId: "c", resendId: "r" });
    vi.useFakeTimers();
    const p = POST(post());
    await vi.runAllTimersAsync();
    const res = await p;
    vi.useRealTimers();
    expect(res.status).toBe(200);
    expect(thu()).toHaveLength(3);
    expect(new Set(thu().map((x) => x.idempotencyKey)).size).toBe(1);
    expect(m.bai.emailStatus).toBe("SENT");
  });
  it("lỗi vĩnh viễn ⇒ không báo «đã gửi», bài FAILED, có thể gửi lại; log chỉ có mã", async () => {
    dungDieuKien();
    const loiLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    m.gui.mockResolvedValueOnce({ ok: false, logId: "a", error: "validation_error: phu.huynh@example.com" });
    const res = await POST(post());
    const body = (await res.json()) as { ok: boolean; coTheGuiLai?: boolean };
    expect(body.ok).toBe(false);
    expect(thu()).toHaveLength(1);
    expect(m.bai.emailStatus).toBe("FAILED");
    expect(m.lead).not.toHaveBeenCalled();
    expect(JSON.stringify(loiLog.mock.calls)).not.toMatch(/example|phu\.huynh|validation_error/);
  });
});
