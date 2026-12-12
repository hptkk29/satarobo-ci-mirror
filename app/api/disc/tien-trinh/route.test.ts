// @vitest-environment node
/**
 * [PP-TT-*] POST /api/disc/tien-trinh — bước 2 (vai) và bước 3 (lớp) qua cookie ký; phần ghi lead được giả, ký/đọc cookie là THẬT.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rateLimit: vi.fn(), ghiVai: vi.fn(), ghiLop: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/audit/log", () => ({ logLeadAudit: vi.fn() }));
vi.mock("@/lib/disc/tien-trinh/server", async (orig) => ({
  ...(await orig<typeof import("@/lib/disc/tien-trinh/server")>()),
  ghiVaiChoLead: m.ghiVai,
  ghiDaChonLop: m.ghiLop,
}));

import { TEN_COOKIE, kyPhien } from "@/lib/disc/tien-trinh/phien";
import { POST } from "./route";

const KHOA = "r".repeat(48);
const cookieTT = (id = "lead-1", p: { bayGio?: Date; khoa?: string; tuoiGiay?: number } = {}) =>
  `${TEN_COOKIE.tt}=${encodeURIComponent(kyPhien("tt", id, { bayGio: p.bayGio ?? new Date(), khoa: p.khoa ?? KHOA, ...(p.tuoiGiay === undefined ? {} : { tuoiGiay: p.tuoiGiay }) }))}`;

const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/disc/tien-trinh", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...headers },
  });

const env0 = { ...process.env };
beforeEach(() => {
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  process.env.DISC_MOI_ENABLED = "true";
  process.env.DISC_ENABLED = "true";
  process.env.NEXTAUTH_SECRET = KHOA;
  m.rateLimit.mockReset().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.ghiVai.mockReset().mockResolvedValue(true);
  m.ghiLop.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  process.env = { ...env0 };
});

describe("[PP-TT-01] cờ, nguồn gốc, hình dạng", () => {
  it.each([["V2 bật (S3)", "true"], ["V2 tắt (S1)", undefined]])("[W15] cờ DISC MỚI tắt, %s ⇒ 404 không thân, TRƯỚC cả đếm tần suất; cookie cũ không mở", async (_t, v2) => {
    if (v2 === undefined) delete process.env.GOC_GIA_DINH_V2_ENABLED;
    delete process.env.DISC_MOI_ENABLED;
    const r = await POST(req({ buoc: "VAI", vai: "ME" }, { cookie: cookieTT() }));
    expect(r.status).toBe(404);
    expect(await r.text()).toBe("");
    expect(m.rateLimit).not.toHaveBeenCalled();
    expect(m.ghiVai).not.toHaveBeenCalled();
  });
  it("[W15-S2] cờ DISC MỚI bật + V2 TẮT ⇒ ghi vai bình thường (200)", async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    const r = await POST(req({ buoc: "VAI", vai: "ME" }, { cookie: cookieTT() }));
    expect(r.status).toBe(200);
    expect(m.ghiVai).toHaveBeenCalledTimes(1);
  });
  it("khác nguồn ⇒ 403 (không ghi gì)", async () => {
    const r = await POST(req({ buoc: "VAI", vai: "ME" }, { cookie: cookieTT(), "sec-fetch-site": "cross-site" }));
    expect(r.status).toBe(403);
    expect(m.ghiVai).not.toHaveBeenCalled();
  });
  it.each([
    ["vai lạ", { buoc: "VAI", vai: "CHA" }, "vai"],
    ["vai là họ tên (không phải vai trò)", { buoc: "VAI", vai: "Nguyễn Thị Mai" }, "vai"],
    ["lớp lạ", { buoc: "LOP", bacHoc: "13" }, "bacHoc"],
    ["lớp là năm sinh", { buoc: "LOP", bacHoc: "2016" }, "bacHoc"],
    ["không có buoc", { vai: "ME" }, "khac"],
    ["bước EMAIL không còn ở endpoint này", { buoc: "EMAIL", email: "a@b.vn" }, "khac"],
  ])("%s ⇒ 400, không ghi", async (_t, body, truong) => {
    const r = await POST(req(body, { cookie: cookieTT() }));
    expect(r.status).toBe(400);
    expect(await r.json()).toMatchObject({ ok: false, kieu: "DU_LIEU_KHONG_HOP_LE", truong });
    expect(m.ghiVai).not.toHaveBeenCalled();
    expect(m.ghiLop).not.toHaveBeenCalled();
  });
  it("body quá trần ⇒ 413; JSON hỏng ⇒ 400", async () => {
    expect((await POST(req({ buoc: "VAI", vai: "ME", rac: "x".repeat(3000) }, { cookie: cookieTT() }))).status).toBe(413);
    expect((await POST(req("{hong", { cookie: cookieTT() }))).status).toBe(400);
  });
});

describe("[PP-TT-02] định danh = cookie ký của SERVER, không phải SĐT/leadId của client", () => {
  it.each([
    ["không có cookie", {}],
    ["cookie rác", { cookie: `${TEN_COOKIE.tt}=abc.def` }],
    ["cookie ký bằng khoá khác", { cookie: cookieTT("lead-1", { khoa: "k".repeat(48) }) }],
    ["cookie đã hết hạn", { cookie: cookieTT("lead-1", { bayGio: new Date(Date.now() - 7 * 3600_000) }) }],
    ["cookie hồ sơ (sr_disc_hs) không dùng thay được cookie tiến trình", { cookie: `${TEN_COOKIE.tt}=${encodeURIComponent(kyPhien("hs", "bai-1", { bayGio: new Date(), khoa: KHOA }))}` }],
  ])("%s ⇒ 401 PHIEN_KHONG_CO, không ghi", async (_t, headers) => {
    const r = await POST(req({ buoc: "VAI", vai: "ME" }, headers));
    expect(r.status).toBe(401);
    expect(await r.json()).toMatchObject({ ok: false, kieu: "PHIEN_KHONG_CO" });
    expect(m.ghiVai).not.toHaveBeenCalled();
  });
  it("SĐT/leadId trong body bị bỏ qua: ghi theo leadId của COOKIE", async () => {
    const r = await POST(req({ buoc: "VAI", vai: "BA", leadId: "lead-nan-nhan", soDienThoai: "0905123456" }, { cookie: cookieTT("lead-cua-cookie") }));
    expect(r.status).toBe(200);
    expect(m.ghiVai).toHaveBeenCalledWith("lead-cua-cookie", "BA");
  });
});

describe("[PP-TT-03] bước vai / lớp", () => {
  it.each(["BO", "ME", "ONG", "BA", "KHAC"])("vai %s ⇒ 200 {ok,buoc:'VAI'}", async (vai) => {
    const r = await POST(req({ buoc: "VAI", vai }, { cookie: cookieTT() }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, buoc: "VAI" });
    expect(m.ghiVai).toHaveBeenCalledWith("lead-1", vai);
  });
  it("phản hồi KHÔNG phân biệt đã ghi hay giữ giá trị cũ của lead có sẵn (không oracle)", async () => {
    m.ghiVai.mockResolvedValue(true);
    const moi = await (await POST(req({ buoc: "VAI", vai: "ME" }, { cookie: cookieTT() }))).json();
    m.ghiVai.mockResolvedValue(false);
    const cu = await (await POST(req({ buoc: "VAI", vai: "ME" }, { cookie: cookieTT() }))).json();
    expect(cu).toEqual(moi);
  });
  it.each(["MN", "1", "7", "12"])("lớp %s ⇒ 200, chỉ ghi tiến độ (lớp KHÔNG vào CRM)", async (bacHoc) => {
    const r = await POST(req({ buoc: "LOP", bacHoc, namSinh: 2016, hoTen: "Bé A" }, { cookie: cookieTT() }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, buoc: "LOP" });
    expect(m.ghiLop).toHaveBeenCalledWith("lead-1"); // chỉ leadId — không nhận lớp/năm sinh/tên
  });
  it("lỗi ghi ⇒ 503 CHUA_LUU_DUOC (không nói đã lưu, không lộ lỗi); trần theo lead ⇒ 429", async () => {
    m.ghiVai.mockRejectedValue(new Error("connect ECONNREFUSED"));
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await POST(req({ buoc: "VAI", vai: "ME" }, { cookie: cookieTT() }));
    expect(r.status).toBe(503);
    expect(JSON.stringify(await r.json())).not.toMatch(/ECONN/);
    im.mockRestore();
    m.rateLimit.mockImplementation(async ({ key }: { key: string }) => ({ success: !key.startsWith("disc:tt:lead:"), remaining: 0, resetAt: 0 }));
    expect((await POST(req({ buoc: "VAI", vai: "ME" }, { cookie: cookieTT() }))).status).toBe(429);
  });
});
