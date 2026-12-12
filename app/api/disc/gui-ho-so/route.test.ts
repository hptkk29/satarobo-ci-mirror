// @vitest-environment node
/**
 * [DISC-API-GHS-*] POST /api/disc/gui-ho-so. Mọi dữ liệu GIẢ; không DB, không mạng.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  rateLimit: vi.fn(async (_a: unknown) => ({ success: true, remaining: 1, resetAt: 0 })),
  xacDinh: vi.fn(async (_r: unknown, _n: Date) => "sub1" as string | null),
  cookieLead: vi.fn(async (_r: unknown, _n: Date) => null as string | null),
  tim: vi.fn(async (_k: string) => ({ id: "sub1", leadId: null }) as { id: string; leadId: string | null } | null),
  danhDau: vi.fn(async (_id: string) => undefined),
  guiHoSo: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/disc/email-gui-that", () => ({ guiThuThat: vi.fn() }));
// FA2 W2: nhánh thư KẾT QUẢ có test riêng (`route.ket-qua.test.ts`); ở đây phiên PH = không có ⇒ thư liên kết như cũ.
vi.mock("@/lib/goc-gia-dinh/server/thu-ket-qua-that", () => ({ chonBienTheThat: vi.fn(async () => ({ ketQua: false, lyDo: "khong-phien" })), docBaiChoThuKetQua: vi.fn(), guiMotLanThat: vi.fn() }));
vi.mock("@/lib/disc/email-ho-so-prisma", () => ({ hoSoStore: {}, gioiHanHoSoThat: {}, timBaiTheoKhoaLuot: m.tim }));
vi.mock("@/lib/disc/tien-trinh/server", () => ({ docSubmissionIdTuCookie: m.xacDinh, docLeadIdTuCookie: m.cookieLead, danhDauDaYeuCauHoSo: m.danhDau }));
vi.mock("@/lib/disc/email-ho-so", async (orig) => ({ ...(await orig<typeof import("@/lib/disc/email-ho-so")>()), guiHoSo: m.guiHoSo }));

import * as route from "./route";
const { POST } = route;

const URL_API = "http://localhost/api/disc/gui-ho-so";
const KHOA = "k".repeat(22);
const MAIL = "phu.huynh@example.com";
const post = (body: unknown, h: Record<string, string> = {}) =>
  new Request(URL_API, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...h } });

const env0 = { ...process.env };
beforeEach(() => {
  process.env.DISC_ENABLED = "true";
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  process.env.DISC_MOI_ENABLED = "true";
  process.env.NEXTAUTH_URL = "https://test.satarobo.vn";
  m.rateLimit.mockClear().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.xacDinh.mockClear().mockResolvedValue("sub1");
  m.cookieLead.mockClear().mockResolvedValue(null);
  m.tim.mockClear().mockResolvedValue({ id: "sub1", leadId: null });
  m.guiHoSo.mockReset().mockResolvedValue({ ok: true, trangThai: "DA_GUI", trungLan: false });
  m.danhDau.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  process.env = { ...env0 };
  vi.restoreAllMocks();
});

describe("[DISC-API-GHS-01] cổng vào", () => {
  it("cờ tắt ⇒ 404 rỗng trước mọi việc", async () => {
    delete process.env.DISC_ENABLED;
    expect((await POST(post({ email: MAIL, idempotencyKey: KHOA }))).status).toBe(404);
    expect(m.rateLimit).not.toHaveBeenCalled();
    expect(m.guiHoSo).not.toHaveBeenCalled();
  });
  // FLAG-AUDIT-0512 L3 → W15: đường này là của DISC MỚI (cờ riêng `DISC_MOI_ENABLED`). DISC bật (PROD hiện true) mà DISC MỚI TẮT/vắng/sai giá trị ⇒ 404 rỗng
  // TRƯỚC mọi tác dụng phụ — kể cả khi cờ V2 bật (S3).
  it.each([["vắng", undefined], ["false", "false"], ["TRUE (sai chữ hoa)", "TRUE"], ["1", "1"], ["rỗng", ""]])(
    "[L3/W15-S3] DISC bật + V2 bật + DISC MỚI %s ⇒ 404 rỗng; không giới hạn, không tra phiên/DB, không gửi thư, không đặt cookie",
    async (_ten, v2) => {
      if (v2 === undefined) delete process.env.DISC_MOI_ENABLED;
      else process.env.DISC_MOI_ENABLED = v2;
      const res = await POST(post({ email: MAIL, idempotencyKey: KHOA }));
      expect(res.status).toBe(404);
      expect(await res.text()).toBe("");
      expect(res.headers.get("set-cookie")).toBeNull();
      expect(m.rateLimit).not.toHaveBeenCalled();
      expect(m.xacDinh).not.toHaveBeenCalled();
      expect(m.cookieLead).not.toHaveBeenCalled();
      expect(m.tim).not.toHaveBeenCalled();
      expect(m.guiHoSo).not.toHaveBeenCalled();
      expect(m.danhDau).not.toHaveBeenCalled();
    },
  );
  it("[W15-S2] DISC MỚI bật + V2 TẮT ⇒ qua cổng (không 404; đã đếm tần suất)", async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    const res = await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    expect(res.status).not.toBe(404);
    expect(m.rateLimit).toHaveBeenCalled();
  });
  it("[L3] DISC MỚI bật nhưng DISC tắt ⇒ vẫn 404 (hai cờ cùng phải bật)", async () => {
    delete process.env.DISC_ENABLED;
    expect((await POST(post({ email: MAIL, idempotencyKey: KHOA }))).status).toBe(404);
    expect(m.guiHoSo).not.toHaveBeenCalled();
  });
  it("[L3] V2 bật + DISC bật ⇒ vào được luồng (guiHoSo được gọi)", async () => {
    const res = await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    expect(res.status).not.toBe(404);
    expect(m.guiHoSo).toHaveBeenCalledTimes(1);
  });
  it("route chỉ export POST (không GET: không có đường nào mang email/token trên URL)", () => {
    expect((route as Record<string, unknown>).GET).toBeUndefined();
  });
  it.each([
    ["trang lạ (Sec-Fetch-Site: cross-site)", { "sec-fetch-site": "cross-site" }],
    ["same-site (subdomain khác)", { "sec-fetch-site": "same-site" }],
  ])("CSRF: %s ⇒ từ chối, không tra phiên, không gửi", async (_n, h) => {
    const res = await POST(post({ email: MAIL, idempotencyKey: KHOA }, h));
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(m.xacDinh).not.toHaveBeenCalled();
    expect(m.guiHoSo).not.toHaveBeenCalled();
  });
  it("không phải application/json (form HTML đơn giản) ⇒ từ chối", async () => {
    const res = await POST(post({ email: MAIL, idempotencyKey: KHOA }, { "content-type": "text/plain" }));
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(m.guiHoSo).not.toHaveBeenCalled();
  });
  it("thiếu cả Sec-Fetch-Site lẫn Origin ⇒ từ chối (fail-closed)", async () => {
    const r = new Request(URL_API, { method: "POST", body: JSON.stringify({ email: MAIL, token: "t" }), headers: { "content-type": "application/json" } });
    expect((await POST(r)).status).toBeGreaterThanOrEqual(400);
    expect(m.guiHoSo).not.toHaveBeenCalled();
  });
  it("chạm trần IP ⇒ 429, không tra phiên", async () => {
    m.rateLimit.mockResolvedValueOnce({ success: false, remaining: 0, resetAt: 0 });
    const res = await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ ok: false, loi: "QUA_NHIEU_YEU_CAU", coTheGuiLai: true });
    expect(m.xacDinh).not.toHaveBeenCalled();
  });
  it("thân quá lớn ⇒ 413 (khai báo và đọc theo luồng)", async () => {
    expect((await POST(post({ email: MAIL, idempotencyKey: KHOA, rac: "x".repeat(5000) }))).status).toBe(413);
    expect(m.guiHoSo).not.toHaveBeenCalled();
  });
  it.each([["không phải JSON"], ["null"], ["[1,2]"], ['"chuoi"']])("thân %s ⇒ 400", async (raw) => {
    expect((await POST(post(raw))).status).toBe(400);
    expect(m.guiHoSo).not.toHaveBeenCalled();
  });
});

describe("[DISC-API-GHS-02] email · phiên", () => {
  it("email hỏng ⇒ 400 EMAIL_KHONG_HOP_LE + cho sửa; KHÔNG tra phiên, KHÔNG gửi", async () => {
    const res = await POST(post({ email: "khong-phai-email" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false, loi: "EMAIL_KHONG_HOP_LE", coTheGuiLai: true });
    expect(m.xacDinh).not.toHaveBeenCalled();
    expect(m.guiHoSo).not.toHaveBeenCalled();
  });
  it("không cookie hợp lệ nào (hết phiên) ⇒ 401 PHIEN_KHONG_HOP_LE, KHÔNG tra DB theo khoá, không gửi", async () => {
    m.xacDinh.mockResolvedValueOnce(null);
    const res = await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ ok: false, loi: "PHIEN_KHONG_HOP_LE", coTheGuiLai: false });
    expect(m.tim).not.toHaveBeenCalled();
    expect(m.guiHoSo).not.toHaveBeenCalled();
  });
  it.each([[undefined], [null], [""], ["ngan"], ["x y ".repeat(10)], [123], ["a".repeat(200)]])("thiếu/hỏng khoá lượt %j ⇒ 400 DU_LIEU_KHONG_HOP_LE, KHÔNG tra phiên/DB, không gửi (không còn đường «theo cookie trơn»)", async (khoa) => {
    const res = await POST(post({ email: MAIL, idempotencyKey: khoa }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ ok: false, loi: "DU_LIEU_KHONG_HOP_LE" });
    expect(m.tim).not.toHaveBeenCalled();
    expect(m.guiHoSo).not.toHaveBeenCalled();
  });
  it("bài chọn theo KHOÁ LƯỢT; cookie chỉ chứng «cùng trình duyệt»: gửi bài của KHOÁ, kể cả khi cookie hs đã bị tab khác đè (cùng lead)", async () => {
    m.xacDinh.mockResolvedValue("baiB"); // cookie hs trỏ bài của tab B
    m.cookieLead.mockResolvedValue("lead1"); // cùng lead cả hai tab
    m.tim.mockResolvedValue({ id: "baiA", leadId: "lead1" }); // khoá của tab A ⇒ bài A
    const res = await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    expect(res.status).toBe(200);
    expect(m.tim).toHaveBeenCalledWith(KHOA);
    expect(m.guiHoSo.mock.calls[0]![0]).toMatchObject({ submissionId: "baiA" });
    expect(m.danhDau).toHaveBeenCalledWith("baiA", expect.any(Date));
  });
  it("KỊCH BẢN W7 ĐỦ: bài không lead, cookie hs bị tab B đè ⇒ 403 LUOT_KHONG_KHOP, KHÔNG gửi (không gửi nhầm hồ sơ B)", async () => {
    m.xacDinh.mockResolvedValue("baiB");
    m.tim.mockResolvedValue({ id: "baiA", leadId: null });
    const res = await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ ok: false, loi: "LUOT_KHONG_KHOP", coTheGuiLai: false });
    expect(m.guiHoSo).not.toHaveBeenCalled();
    expect(m.danhDau).not.toHaveBeenCalled();
  });
  it("khoá không tìm thấy bài ⇒ CÙNG 403 LUOT_KHONG_KHOP (không oracle phân biệt «khoá lạ» với «khoá của phiên khác»)", async () => {
    m.tim.mockResolvedValue(null);
    const a = await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    m.tim.mockResolvedValue({ id: "baiX", leadId: "leadKhac" });
    m.cookieLead.mockResolvedValue("lead1");
    const b = await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    expect(a.status).toBe(403);
    expect(b.status).toBe(403);
    expect(await a.json()).toEqual(await b.json());
    expect(m.guiHoSo).not.toHaveBeenCalled();
  });
  it("biết khoá mà KHÔNG có cookie của trình duyệt này ⇒ không gửi (khoá không phải quyền)", async () => {
    m.xacDinh.mockResolvedValue(null);
    m.cookieLead.mockResolvedValue(null);
    expect((await POST(post({ email: MAIL, idempotencyKey: KHOA }))).status).toBe(401);
    expect(m.guiHoSo).not.toHaveBeenCalled();
  });
  it("submissionId/token trong thân hoặc URL bị bỏ qua hoàn toàn; bài chỉ từ khoá + cookie ký", async () => {
    await POST(new Request(`${URL_API}?token=tu-url&submissionId=bai-khac`, { method: "POST", body: JSON.stringify({ email: MAIL, idempotencyKey: KHOA, token: "tu-than", submissionId: "bai-khac" }), headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", cookie: "sr_disc_hs=gia" } }));
    expect((m.xacDinh.mock.calls[0]![0] as Request).headers.get("cookie")).toBe("sr_disc_hs=gia");
    expect(m.guiHoSo.mock.calls[0]![0]).toMatchObject({ email: MAIL, submissionId: "sub1" });
    expect(JSON.stringify(m.guiHoSo.mock.calls[0]![0])).not.toMatch(/bai-khac|tu-than|tu-url/);
  });
});

describe("[DISC-API-GHS-03] phản hồi NÓI THẬT", () => {
  it("nhà cung cấp OK ⇒ 200 DA_GUI + email đã CHE (không trả email thô), no-store", async () => {
    const res = await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, trangThai: "DA_GUI", trungLan: false });
    expect(JSON.stringify(body)).not.toContain(MAIL);
    expect(body.emailChe).toMatch(/^p\*\*\*@example\.com$/);
  });
  it.each([
    ["gửi lỗi", { ok: false, loi: "CHUA_GUI_DUOC", coTheGuiLai: true, lyDo: "CHUA_CAU_HINH" }, 503, "CHUA_GUI_DUOC", true],
    ["đang gửi (bấm đúp)", { ok: false, loi: "DANG_GUI", coTheGuiLai: true }, 409, "DANG_GUI", true],
    ["vượt trần", { ok: false, loi: "QUA_HAN_MUC", coTheGuiLai: false }, 429, "QUA_HAN_MUC", false],
    ["thiếu gốc URL", { ok: false, loi: "THIEU_GOC", coTheGuiLai: true }, 503, "THIEU_GOC", true],
    ["bài không còn", { ok: false, loi: "KHONG_TIM_THAY_BAI", coTheGuiLai: false }, 404, "KHONG_TIM_THAY_BAI", false],
  ])("%s ⇒ mã lỗi %i, KHÔNG BAO GIỜ ok:true, coTheGuiLai đúng, không lộ lý do cấu hình", async (_n, kq, status, loi, coTheGuiLai) => {
    m.guiHoSo.mockResolvedValueOnce(kq);
    const res = await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    expect(res.status).toBe(status);
    const body = await res.json();
    expect(body).toEqual({ ok: false, loi, coTheGuiLai });
    expect(JSON.stringify(body)).not.toContain("CHUA_CAU_HINH");
  });
  it("«đã yêu cầu hồ sơ» ghi lên lead CHỈ khi nhà cung cấp OK; lỗi gửi ⇒ KHÔNG ghi; ghi lỗi KHÔNG làm thư đã đi thành lỗi", async () => {
    await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    expect(m.danhDau).toHaveBeenCalledWith("sub1", expect.any(Date));
    m.danhDau.mockClear();
    m.guiHoSo.mockResolvedValueOnce({ ok: false, loi: "CHUA_GUI_DUOC", coTheGuiLai: true });
    await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    expect(m.danhDau).not.toHaveBeenCalled();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    m.danhDau.mockRejectedValueOnce(new Error("crm chết"));
    const res = await POST(post({ email: MAIL, idempotencyKey: KHOA }));
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
  });
  it("bấm đúp lặp lại (đã gửi < cooldown) ⇒ 200 trungLan:true", async () => {
    m.guiHoSo.mockResolvedValueOnce({ ok: true, trangThai: "DA_GUI", trungLan: true });
    expect(await (await POST(post({ email: MAIL, idempotencyKey: KHOA }))).json()).toMatchObject({ ok: true, trungLan: true });
  });
  it("hạ tầng NÉM ⇒ 503 GUI_THAT_BAI cho gửi lại, KHÔNG log email/token/thân yêu cầu", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    m.guiHoSo.mockRejectedValueOnce(new Error(`lỗi chứa ${MAIL} và token-bi-mat`));
    const res = await POST(post({ email: MAIL, idempotencyKey: KHOA, token: "token-bi-mat" }));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ ok: false, loi: "GUI_THAT_BAI", coTheGuiLai: true });
    const tatCaLog = JSON.stringify(log.mock.calls);
    expect(tatCaLog).not.toContain(MAIL);
    expect(tatCaLog).not.toContain("token-bi-mat");
  });
  it("gốc URL lấy từ cấu hình máy chủ, KHÔNG từ Host/Origin của yêu cầu (chống open-redirect trong thư)", async () => {
    await POST(post({ email: MAIL, idempotencyKey: KHOA }, { origin: "https://ke-tan-cong.example", host: "ke-tan-cong.example" }));
    expect(m.guiHoSo.mock.calls[0]![0].goc).toBe("https://test.satarobo.vn");
  });
});
