// @vitest-environment node
/**
 * [GGD-MAIL-*] POST /api/goc-gia-dinh/gui-tai-lieu — lớp HTTP (cổng gửi thư, cấu hình bộ quà, tần suất được giả; không DB, không gửi thật).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoQua, NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

const m = vi.hoisted(() => ({ rateLimit: vi.fn(), gui: vi.fn(), boQua: vi.fn(), taoLead: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/email/send", () => ({ sendEmail: m.gui }));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaBayChoNguoiDaNhan: m.boQua }));
// Đường lead KHÔNG được gọi: nếu route nhập nó vào thì test này đỏ.
vi.mock("@/lib/cong-thong-tin/tao-lead", () => ({ taoLeadTuCong: m.taoLead }));
// FA2 W2: nhánh thư KẾT QUẢ có test riêng (`route.ket-qua.test.ts`); ở đây giữ nguyên hành vi cũ — body không có `ketQua` ⇒ cổng này không được gọi.
vi.mock("@/lib/goc-gia-dinh/server/thu-ket-qua-that", () => ({ chonBienTheThat: vi.fn(async () => ({ ketQua: false, lyDo: "khong-phien" })), guiMotLanThat: vi.fn(), khoaLuotDb: {} }));

import { COOKIE_QUA, kyTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { docLinkMoLai } from "@/lib/goc-gia-dinh/server/link-mo-lai";
import { POST } from "./route";

const KHOA = "r".repeat(48);
const EMAIL = "Phu.Huynh+x@Example.com";
const bo = (nguon: NguonQua): BoQua => ({
  nguon,
  ten: nguon === "suc-khoe" ? "Cẩm nang sức khỏe thử" : "Bộ tài liệu thử",
  moTa: "x",
  phienBan: "7",
  mon: [
    { id: "a", ten: "Món bật A", moTa: "a", loai: "xem", quyMo: "3 trang", bat: true },
    { id: "b", ten: "Món TẮT B", moTa: "b", loai: "xem", quyMo: "9 trang", bat: false },
  ],
});
const the = (boQua: NguonQua[]) => kyTheQua({ boQua, bayGio: new Date(), khoa: KHOA });
const req = (body: unknown, nguon: NguonQua[] | null = ["suc-khoe", "tu-sach"], headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/goc-gia-dinh/gui-tai-lieu", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: {
      "content-type": "application/json",
      "sec-fetch-site": "same-origin",
      ...(nguon ? { cookie: `${COOKIE_QUA}=${encodeURIComponent(the(nguon))}` } : {}),
      ...headers,
    },
  });
const OK = { loai: "suc-khoe", email: EMAIL };

const env0 = { ...process.env };
beforeEach(() => {
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  process.env.SUC_KHOE_ENABLED = "true";
  process.env.TU_SACH_ENABLED = "true";
  process.env.NEXTAUTH_SECRET = KHOA;
  process.env.NEXTAUTH_URL = "https://test.satarobo.vn";
  process.env.RESEND_API_KEY = "re_khoa_gia_cho_test";
  process.env.GGD_EMAIL_ALLOWLIST = "@example.com";
  m.rateLimit.mockReset().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.gui.mockReset().mockResolvedValue({ ok: true, logId: "l1", resendId: "r1" });
  m.boQua.mockReset().mockImplementation(async (n: NguonQua) => bo(n));
  m.taoLead.mockReset();
});
afterEach(() => {
  process.env = { ...env0 };
  vi.restoreAllMocks();
});

const guiLanDau = () => m.gui.mock.calls[0]![0] as { to: string; subject: string; bodyText: string; bodyHtml: string; logBodyText: string; logBodyHtml: string };
const linkTrongThu = (text: string, nguon: string) => {
  const kq = text.match(new RegExp(`https://test\\.satarobo\\.vn/goc-gia-dinh/qua/mo\\?t=[A-Za-z0-9_.-]+`));
  expect(kq, `phải có link mở lại của ${nguon}`).not.toBeNull();
  return kq![0];
};

describe("[GGD-MAIL-OK] gửi thật khi máy đã nhận bộ", () => {
  it.each(["suc-khoe", "tu-sach"] as const)("%s ⇒ 200 da-gui, gửi MỘT thư tới email đã chuẩn hoá, link tuyệt đối mở đúng bộ đó", async (loai) => {
    const r = await POST(req({ loai, email: EMAIL }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, trangThai: "da-gui" });
    expect(m.gui).toHaveBeenCalledTimes(1);
    const g = guiLanDau();
    expect(g.to).toBe("phu.huynh+x@example.com");
    const link = linkTrongThu(g.bodyText, loai);
    expect(g.bodyHtml).toContain(`href="${link}"`);
    const t = new URL(link).searchParams.get("t");
    const doc = docLinkMoLai(t, { bayGio: new Date(), khoa: KHOA });
    expect(doc).toMatchObject({ ok: true, boQua: [loai] });
  });

  it("bộ quà lấy từ cấu hình HIỆN TẠI; món tắt không có mặt trong thư (mẫu W3 không liệt kê món — không hứa quà chưa có)", async () => {
    await POST(req(OK));
    const g = guiLanDau();
    expect(g.bodyText + g.bodyHtml).not.toContain("Món TẮT B");
    expect(m.boQua).toHaveBeenCalledWith("suc-khoe");
  });

  it("nhật ký thư KHÔNG giữ token mở-lại; thư thật thì có", async () => {
    await POST(req(OK));
    const g = guiLanDau();
    expect(g.bodyText).toContain("/goc-gia-dinh/qua/mo?t=");
    expect(g.logBodyText).not.toContain("?t=");
    expect(g.logBodyHtml).not.toContain("?t=");
  });
});

describe("[GGD-MAIL-AT] cổng quyền: chỉ thẻ ký của máy chủ", () => {
  it("không có thẻ ⇒ 403 CHUA_NHAN_QUA, không gửi", async () => {
    const r = await POST(req(OK, null));
    expect(r.status).toBe(403);
    expect(await r.json()).toMatchObject({ ok: false, ma: "CHUA_NHAN_QUA" });
    expect(m.gui).not.toHaveBeenCalled();
  });

  it("thẻ của bộ KHÁC (đã nhận Tủ sách, xin Sức khỏe) ⇒ không gửi", async () => {
    const r = await POST(req(OK, ["tu-sach"]));
    expect(r.status).toBe(403);
    expect(m.gui).not.toHaveBeenCalled();
  });

  // Đổi ký tự ĐẦU của chữ ký: ký tự cuối của base64url 32 byte chỉ mang 4 bit hữu ích (2 bit đệm bị bỏ khi giải mã) nên đổi nó có xác suất vẫn ra chữ ký ĐÚNG ⇒ test chập chờn.
  it("thẻ giả / chữ ký sai ⇒ không gửi", async () => {
    const r = await POST(req(OK, null, { cookie: `${COOKIE_QUA}=${encodeURIComponent(the(["suc-khoe"]).replace(/\.(.)/, (_m, c: string) => `.${c === "A" ? "B" : "A"}`))}` }));
    expect(r.status).toBe(403);
    expect(m.gui).not.toHaveBeenCalled();
  });

  it("khoá lạ trong body (SĐT, số đo, kết quả) bị gỡ — không đi tới thư", async () => {
    await POST(req({ ...OK, soDienThoai: "0905123456", bmi: 7777, ketQua: "thừa cân" }));
    const g = guiLanDau();
    expect(JSON.stringify(g)).not.toMatch(/0905123456|thừa cân|7777/);
  });

  it("không chạm đường tạo lead / CRM", async () => {
    await POST(req(OK));
    expect(m.taoLead).not.toHaveBeenCalled();
  });

  it("cờ tính năng tắt ⇒ 404 không thân, không gửi", async () => {
    delete process.env.SUC_KHOE_ENABLED;
    process.env.SUC_KHOE_ENABLED = "false";
    const r = await POST(req(OK));
    expect(r.status).toBe(404);
    expect(m.gui).not.toHaveBeenCalled();
  });

  it("gọi từ trang khác (không cùng nguồn) ⇒ bị chặn", async () => {
    const r = await POST(req(OK, ["suc-khoe"], { "sec-fetch-site": "cross-site" }));
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(m.gui).not.toHaveBeenCalled();
  });
});

describe("[GGD-MAIL-AN] bản an toàn là mặc định; cảnh báo ⇒ không quảng bá", () => {
  const QUANG_BA = /Xem các bộ quà khác|món quà thú vị khác|tuyển sinh|khoá học|khóa học|đăng ký/i;

  it.each([
    ["không khai gì", OK],
    ["khai false (có cảnh báo)", { ...OK, khongCoCanhBao: false }],
    ["khai sai kiểu", { ...OK, khongCoCanhBao: "true" }],
  ])("Sức khỏe — %s ⇒ thư KHÔNG có lời nhắn tới bộ quà khác hay mời gì", async (_t, body) => {
    const r = await POST(req(body));
    if (r.status !== 200) return expect(r.status).toBe(400); // sai kiểu bị từ chối hẳn, càng không có quảng bá
    const g = guiLanDau();
    expect(g.bodyText).not.toMatch(QUANG_BA);
    expect(g.bodyHtml).not.toMatch(QUANG_BA);
    expect(g.logBodyHtml).not.toMatch(QUANG_BA);
  });

  it("người gọi tự khai KHÔNG có cảnh báo ⇒ mới có lời nhắn (cởi hơn, có CTA tuyệt đối)", async () => {
    await POST(req({ ...OK, khongCoCanhBao: true }));
    const g = guiLanDau();
    expect(g.bodyText).toContain("Rất nhiều món quà khác đang đợi gia đình mình tại Sata Robo.");
    expect(g.bodyHtml).toContain('href="https://test.satarobo.vn/goc-gia-dinh"'); // [ĐẢO HF5 §3, 19/12/2026] CTA về /goc-gia-dinh (TEST), không vào Cổng PH
    expect(g.bodyHtml).not.toMatch(/qua-tang|callbackUrl/);
  });

  it("thư Sức khỏe không nhắc kết quả, số đo hay tên trẻ", async () => {
    await POST(req({ ...OK, khongCoCanhBao: true }));
    expect(guiLanDau().bodyText).not.toMatch(/BMI|cân nặng|chiều cao/i);
  });
});

describe("[GGD-MAIL-LOI] nói thật khi gửi hỏng", () => {
  it("nhà cung cấp trả lỗi ⇒ 503, thuLaiDuoc, KHÔNG nói «đã gửi», không lộ lý do nhà cung cấp", async () => {
    m.gui.mockResolvedValue({ ok: false, logId: "l", error: "Resend 403: domain chưa xác minh abc@x.vn" });
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await POST(req(OK));
    const b = await r.json();
    expect(r.status).toBe(503);
    expect(b).toMatchObject({ ok: false, ma: "CHUA_GUI_DUOC", thuLaiDuoc: true });
    expect(b.trangThai).toBeUndefined();
    expect(JSON.stringify(b)).not.toMatch(/Resend|domain|abc@x/);
    expect(im).toHaveBeenCalledWith("[goc-gia-dinh] gui-tai-lieu: GUI_LOI");
  });

  it("gửi NÉM (DB nhật ký hỏng) ⇒ vẫn 503 sạch", async () => {
    m.gui.mockRejectedValue(new Error("db down phu.huynh@example.com"));
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await POST(req(OK));
    expect(r.status).toBe(503);
    expect(JSON.stringify(im.mock.calls)).not.toMatch(/example\.com|db down/);
  });

  it("thiếu gốc URL cấu hình ⇒ không gửi, không tự bịa tên miền", async () => {
    delete process.env.NEXTAUTH_URL;
    delete process.env.AUTH_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await POST(req(OK));
    expect(r.status).toBe(503);
    expect(m.gui).not.toHaveBeenCalled();
    im.mockRestore();
  });

  it("bộ quà không còn món bật ⇒ không gửi", async () => {
    m.boQua.mockResolvedValue(null);
    const r = await POST(req(OK));
    expect(r.status).toBe(404);
    expect(m.gui).not.toHaveBeenCalled();
  });

  it.each(["abc", "a@b", "a b@c.vn", "x@y.vn\nBcc: z@y.vn", ""])("email %j ⇒ 400 EMAIL_KHONG_HOP_LE, không gửi", async (email) => {
    const r = await POST(req({ loai: "suc-khoe", email }));
    expect(r.status).toBe(400);
    expect(await r.json()).toMatchObject({ ok: false, ma: "EMAIL_KHONG_HOP_LE", thuLaiDuoc: false });
    expect(m.gui).not.toHaveBeenCalled();
  });

  it("loại lạ ⇒ 400", async () => {
    expect((await POST(req({ loai: "disc", email: EMAIL }))).status).toBe(400);
    expect(m.gui).not.toHaveBeenCalled();
  });

  it("body quá lớn ⇒ 413", async () => {
    expect((await POST(req({ ...OK, rac: "x".repeat(4000) }))).status).toBe(413);
  });
});

describe("[GGD-MAIL-TRAN] trần chống lạm dụng", () => {
  it.each(["ggd:mail:ip:", "ggd:mail:the:", "ggd:mail:dc:"])("vượt trần %s ⇒ 429 QUA_NHIEU_LAN, không gửi", async (tienTo) => {
    m.rateLimit.mockImplementation(async ({ key }: { key: string }) => ({ success: !key.startsWith(tienTo), remaining: 0, resetAt: 0 }));
    const r = await POST(req(OK));
    expect(r.status).toBe(429);
    expect(await r.json()).toMatchObject({ ok: false, ma: "QUA_NHIEU_LAN", thuLaiDuoc: true });
    expect(m.gui).not.toHaveBeenCalled();
  });

  it("khoá tần suất KHÔNG chứa email thô; cùng địa chỉ viết hoa/thường dùng cùng khoá", async () => {
    await POST(req({ loai: "suc-khoe", email: "A.B@Example.com" }));
    await POST(req({ loai: "suc-khoe", email: " a.b@example.com " }));
    const khoa = m.rateLimit.mock.calls.map((c) => (c[0] as { key: string }).key);
    expect(khoa.join("|")).not.toMatch(/example|a\.b/i);
    const theoDiaChi = khoa.filter((k) => k.startsWith("ggd:mail:dc:") && k.split(":").length === 4);
    expect(new Set(theoDiaChi).size).toBe(1);
  });

  it("không log email khi chạy bình thường", async () => {
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    const lg = vi.spyOn(console, "log").mockImplementation(() => {});
    await POST(req(OK));
    expect(im).not.toHaveBeenCalled();
    expect(lg).not.toHaveBeenCalled();
  });
});

describe("[GGD-MAIL-W4] rà L4: bấm đúp · mẫu W3 · cảnh báo nghiêm trọng · nói thật", () => {
  it("bấm đúp (cửa chống bấm đúp đã bị giữ) ⇒ 409 DANG_GUI, KHÔNG gửi thêm, KHÔNG nói da-gui, KHÔNG đốt ba trần còn lại", async () => {
    m.rateLimit.mockImplementation(async ({ key }: { key: string }) => ({ success: !key.startsWith("ggd:mail:cd:"), remaining: 0, resetAt: 0 }));
    const r = await POST(req(OK));
    expect(r.status).toBe(409);
    const b = await r.json();
    expect(b).toMatchObject({ ok: false, ma: "DANG_GUI", thuLaiDuoc: true });
    expect(b.trangThai).toBeUndefined();
    expect(m.gui).not.toHaveBeenCalled();
    const khoa = m.rateLimit.mock.calls.map((c) => (c[0] as { key: string }).key);
    expect(khoa.some((k) => k.startsWith("ggd:mail:the:") || k.startsWith("ggd:mail:dc:"))).toBe(false);
  });
  it("khoá chống bấm đúp theo (địa chỉ băm, bộ): không chứa email thô; cửa 1 lượt / 20 giây", async () => {
    await POST(req(OK));
    const lan = m.rateLimit.mock.calls.map((c) => c[0] as { key: string; max: number; windowMs: number }).find((c) => c.key.startsWith("ggd:mail:cd:"))!;
    expect(lan).toMatchObject({ max: 1, windowMs: 20_000 });
    expect(lan.key).toMatch(/^ggd:mail:cd:[0-9a-f]{24}:suc-khoe$/);
    expect(lan.key).not.toMatch(/example|phu\.huynh/i);
  });
  it("KHÔNG gửi khoá idempotency cho nhà cung cấp (lượt lỗi rồi gửi lại không được nhận lại kết quả lỗi cũ)", async () => {
    await POST(req(OK));
    expect((m.gui.mock.calls[0]![0] as { idempotencyKey?: string }).idempotencyKey).toBeUndefined();
  });
  it("gửi LỖI rồi bấm lại (sau cửa 20 giây): lượt sau vẫn được gửi thật, không bị nhận là «vừa gửi xong»", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.gui.mockResolvedValueOnce({ ok: false, logId: "l", error: "x" });
    expect((await POST(req(OK))).status).toBe(503);
    expect((await POST(req(OK))).status).toBe(200);
    expect(m.gui).toHaveBeenCalledTimes(2);
  });
  it("lời báo bấm đúp TRUNG TÍNH: không khẳng định «đã gửi xong»", async () => {
    m.rateLimit.mockImplementation(async ({ key }: { key: string }) => ({ success: !key.startsWith("ggd:mail:cd:"), remaining: 0, resetAt: 0 }));
    const b = await (await POST(req(OK))).json();
    expect(b.thongBao).not.toMatch(/đã gửi xong|vừa gửi xong/i);
  });
  it("thư dùng MẪU THẬT của W3: E02 («Cẩm nang Sức khỏe của gia đình bạn») và E03 («Bộ tài liệu Tủ sách bạn đã yêu cầu»), có HTML + text, không script", async () => {
    await POST(req({ loai: "suc-khoe", email: EMAIL }));
    await POST(req({ loai: "tu-sach", email: "khac@example.com" }));
    const [e2, e3] = m.gui.mock.calls.map((c) => c[0] as { subject: string; bodyHtml: string; bodyText: string });
    expect(e2.subject).toBe("Cẩm nang Sức khỏe của gia đình bạn");
    expect(e3.subject).toBe("Bộ tài liệu Tủ sách bạn đã yêu cầu");
    for (const e of [e2, e3]) {
      expect(e.bodyHtml).not.toMatch(/<script/i);
      expect(e.bodyText.length).toBeGreaterThan(50);
    }
  });
  it("Tủ sách: có lời mời bộ quà CHỈ khi khai khongCoCanhBao; mặc định không quảng bá", async () => {
    await POST(req({ loai: "tu-sach", email: EMAIL }));
    expect(guiLanDau().bodyText).not.toMatch(/Xem các bộ quà khác/);
    m.gui.mockClear();
    await POST(req({ loai: "tu-sach", email: "khac@example.com", khongCoCanhBao: true }));
    expect(guiLanDau().bodyText).toContain("Xem các bộ quà khác: https://test.satarobo.vn/goc-gia-dinh");
  });
  it("CẢNH BÁO NGHIÊM TRỌNG ⇒ biến thể an toàn của E02: không quà, không mời, không liên kết bộ quà — kể cả khi cùng khai khongCoCanhBao:true", async () => {
    const r = await POST(req({ ...OK, khongCoCanhBao: true, canhBaoNghiemTrong: true }));
    expect(r.status).toBe(200);
    const g = guiLanDau();
    expect(g.subject).toBe("Thông tin an toàn quan trọng từ Sata Robo");
    expect(g.bodyText + g.bodyHtml).not.toMatch(/Xem các bộ quà khác|món quà thú vị khác|goc-gia-dinh|qua\/mo|tuyển sinh|khoá học|khóa học/i);
    expect(g.bodyText).toMatch(/cơ sở y tế gần nhất/);
    expect(g.bodyText).not.toMatch(/115/); // Owner 23/12/2026
  });
  it("gốc URL không phải https (máy dev) ⇒ KHÔNG gửi, 503 cho gửi lại", async () => {
    process.env.NEXTAUTH_URL = "http://localhost:3000";
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await POST(req(OK));
    expect(r.status).toBe(503);
    expect(m.gui).not.toHaveBeenCalled();
  });
  it("không bao giờ trả trạng thái «đã xếp hàng»: thành công chỉ là da-gui", async () => {
    for (const loai of ["suc-khoe", "tu-sach"] as const) {
      m.rateLimit.mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
      const b = await (await POST(req({ loai, email: `${loai}@example.com` }))).json();
      expect(b).toEqual({ ok: true, trangThai: "da-gui" });
    }
  });
  it("thiếu khoá nhà cung cấp (TEST) ⇒ 503 + thuLaiDuoc, không da-gui, và thông điệp không lộ cấu hình", async () => {
    m.gui.mockResolvedValue({ ok: false, logId: "l", error: "Email service không khả dụng (thiếu API key)" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await POST(req(OK));
    const b = await r.json();
    expect(r.status).toBe(503);
    expect(b).toMatchObject({ ok: false, ma: "CHUA_GUI_DUOC", thuLaiDuoc: true });
    expect(JSON.stringify(b)).not.toMatch(/API key|RESEND|Resend/);
  });
  it("nhật ký thư (EmailLog) chứa tên bộ làm ngữ cảnh, KHÔNG chứa token ở cả bản text lẫn HTML", async () => {
    await POST(req({ loai: "tu-sach", email: EMAIL, khongCoCanhBao: true }));
    const g = m.gui.mock.calls[0]![0] as { contextType: string; contextId: string; logBodyText: string; logBodyHtml: string };
    expect(g).toMatchObject({ contextType: "GGD_TAI_LIEU", contextId: "tu-sach" });
    expect(g.logBodyText + g.logBodyHtml).not.toMatch(/qua\/mo|\?t=/);
  });
});

describe("[GGD-MAIL-CHO] cổng «được phép gửi thư thật» (Owner 02/12): fail-closed, nói thật, không tiêu hạn mức", () => {
  const khongChamGi = () => {
    expect(m.gui).not.toHaveBeenCalled();
    // Chỉ trần theo IP (đặt TRƯỚC khi đọc thân) được tính; mọi trần theo thẻ / địa chỉ / chống bấm đúp KHÔNG bị tiêu.
    const khoa = m.rateLimit.mock.calls.map((c) => (c[0] as { key: string }).key);
    expect(khoa.filter((k) => !k.startsWith("ggd:mail:ip:"))).toEqual([]);
    expect(m.boQua).not.toHaveBeenCalled();
  };
  it("chưa có RESEND_API_KEY ⇒ 503, thuLaiDuoc:false, lời «chưa thể gửi lúc này», KHÔNG gửi, KHÔNG tiêu hạn mức", async () => {
    delete process.env.RESEND_API_KEY;
    const r = await POST(req(OK));
    const b = await r.json();
    expect(r.status).toBe(503);
    expect(b).toMatchObject({ ok: false, ma: "CHUA_GUI_DUOC", thuLaiDuoc: false });
    expect(b.thongBao).toMatch(/Chưa thể gửi tài liệu qua email lúc này/);
    expect(b.trangThai).toBeUndefined();
    khongChamGi();
  });
  it("TEST (host test.*) mà allowlist chưa đặt / rỗng ⇒ KHÔNG gửi", async () => {
    for (const v of [undefined, "", "  ,; "]) {
      m.gui.mockClear();
      m.rateLimit.mockClear();
      if (v === undefined) delete process.env.GGD_EMAIL_ALLOWLIST;
      else process.env.GGD_EMAIL_ALLOWLIST = v;
      const r = await POST(req(OK));
      expect(r.status, JSON.stringify(v)).toBe(503);
      khongChamGi();
    }
  });
  it("[ĐẢO 19/12/2026] PROD thật (VERCEL_ENV=production, host không test.*) mà allowlist chưa đặt / rỗng ⇒ VẪN gửi (Owner: «mở thư cho mọi khách»)", async () => {
    process.env.NEXTAUTH_URL = "https://satarobo.vn";
    process.env.VERCEL_ENV = "production";
    for (const v of [undefined, "", "  ,; "]) {
      m.gui.mockClear();
      if (v === undefined) delete process.env.GGD_EMAIL_ALLOWLIST;
      else process.env.GGD_EMAIL_ALLOWLIST = v;
      const r = await POST(req({ loai: "suc-khoe", email: `khach.${String(v).length}@gmail.com` }));
      expect(r.status, JSON.stringify(v)).toBe(200);
      expect(m.gui, JSON.stringify(v)).toHaveBeenCalledTimes(1);
    }
  });
  it("host test.* dù khai VERCEL_ENV=production mà allowlist chưa đặt / rỗng ⇒ KHÔNG gửi (ngoài production thật vẫn fail-closed)", async () => {
    process.env.NEXTAUTH_URL = "https://test.satarobo.vn";
    process.env.VERCEL_ENV = "production";
    for (const v of [undefined, "", "  ,; "]) {
      m.gui.mockClear();
      m.rateLimit.mockClear();
      if (v === undefined) delete process.env.GGD_EMAIL_ALLOWLIST;
      else process.env.GGD_EMAIL_ALLOWLIST = v;
      const r = await POST(req(OK));
      expect(r.status, JSON.stringify(v)).toBe(503);
      khongChamGi();
    }
  });
  it("TEST có allowlist: địa chỉ NGOÀI danh sách ⇒ KHÔNG gửi, cùng lời (không lộ có allowlist); địa chỉ TRONG danh sách ⇒ gửi", async () => {
    process.env.GGD_EMAIL_ALLOWLIST = "chu.hop.thu@satarobo.vn, @example.com";
    const ngoai = await POST(req({ loai: "suc-khoe", email: "nguoi.la@gmail.com" }));
    expect(ngoai.status).toBe(503);
    expect(JSON.stringify(await ngoai.json())).not.toMatch(/allowlist|danh sách|GGD_EMAIL/i);
    expect(m.gui).not.toHaveBeenCalled();
    const trong1 = await POST(req({ loai: "suc-khoe", email: "Chu.Hop.Thu@Satarobo.vn" }));
    expect(trong1.status).toBe(200);
    const trong2 = await POST(req({ loai: "tu-sach", email: "bat-ky@example.com" }));
    expect(trong2.status).toBe(200);
    expect(m.gui).toHaveBeenCalledTimes(2);
  });
  it("cổng gửi chung còn một lớp phòng thủ thứ hai: không khoá ⇒ không chạm sendEmail dù nơi gọi quên hỏi", async () => {
    const { guiThuThat } = await import("@/lib/disc/email-gui-that");
    delete process.env.RESEND_API_KEY;
    const mau = { tieuDe: "t", preheader: "", html: "h", text: "x" };
    expect(await guiThuThat({ to: "a@example.com", mau, mauLog: mau, context: { type: "T", id: "i" } })).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH" });
    expect(m.gui).not.toHaveBeenCalled();
  });
});
