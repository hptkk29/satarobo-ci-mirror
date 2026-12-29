// @vitest-environment node
/**
 * [DISC-API-XEM-*] POST /api/disc/xem — đổi token (ở THÂN) lấy dữ liệu dựng hồ sơ. Không DB, không mạng; dữ liệu GIẢ.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  rateLimit: vi.fn(async (_a: unknown) => ({ success: true, remaining: 1, resetAt: 0 })),
  moHoSo: vi.fn(),
  dung: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/disc/email-ho-so-prisma", () => ({ moHoSoStore: {} }));
vi.mock("@/lib/disc/email-ho-so", () => ({ moHoSo: m.moHoSo }));
vi.mock("@/lib/disc/tai-bao-cao-ho-so", () => ({ dungKetQuaCongKhaiTuBai: m.dung }));

import * as route from "./route";
const { POST } = route;

const TOKEN = "v2.sub1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const URL_API = "http://localhost/api/disc/xem";
const post = (body: unknown, h: Record<string, string> = {}, url = URL_API) =>
  new Request(url, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...h } });

const env0 = { ...process.env };
beforeEach(() => {
  process.env.DISC_ENABLED = "true";
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  process.env.DISC_MOI_ENABLED = "true";
  m.rateLimit.mockClear().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.moHoSo.mockReset().mockResolvedValue({ ok: true, submissionId: "sub1", duLieu: { subjects: [], createdAt: new Date(), engineVersion: "e" } });
  m.dung.mockReset().mockReturnValue({ nhom: [], phuHuynh: { ok: true }, hocSinh: { ok: true }, ghepDoi: null });
});
afterEach(() => {
  process.env = { ...env0 };
  vi.restoreAllMocks();
});

describe("[DISC-API-XEM-01] cổng vào", () => {
  it("cờ tắt ⇒ 404 rỗng trước mọi việc", async () => {
    delete process.env.DISC_ENABLED;
    expect((await POST(post({ token: TOKEN }))).status).toBe(404);
    expect(m.rateLimit).not.toHaveBeenCalled();
    expect(m.moHoSo).not.toHaveBeenCalled();
  });
  // FLAG-AUDIT-0512 L3 → W15: đường này là của DISC MỚI. DISC bật mà DISC MỚI TẮT/vắng/sai giá trị ⇒ 404 rỗng TRƯỚC mọi tác dụng phụ (kể cả V2 bật — S3).
  it.each([["vắng", undefined], ["false", "false"], ["TRUE (sai chữ hoa)", "TRUE"], ["1", "1"], ["rỗng", ""]])(
    "[L3/W15-S3] DISC bật + V2 bật + DISC MỚI %s ⇒ 404 rỗng; không giới hạn, không đọc body, KHÔNG đổi token/đọc hồ sơ, không đặt cookie, không lộ gì",
    async (_ten, v2) => {
      if (v2 === undefined) delete process.env.DISC_MOI_ENABLED;
      else process.env.DISC_MOI_ENABLED = v2;
      const res = await POST(post({ token: TOKEN }));
      expect(res.status).toBe(404);
      expect(await res.text()).toBe("");
      expect(res.headers.get("set-cookie")).toBeNull();
      expect(m.rateLimit).not.toHaveBeenCalled();
      expect(m.moHoSo).not.toHaveBeenCalled();
      expect(m.dung).not.toHaveBeenCalled();
    },
  );
  it("[W15-S2] DISC MỚI bật + V2 TẮT + token đúng ⇒ mở được hồ sơ (200)", async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    const res = await POST(post({ token: TOKEN }));
    expect(res.status).toBe(200);
    expect(m.moHoSo).toHaveBeenCalledTimes(1);
  });
  it("[L3] DISC MỚI bật nhưng DISC tắt ⇒ vẫn 404", async () => {
    delete process.env.DISC_ENABLED;
    expect((await POST(post({ token: TOKEN }))).status).toBe(404);
    expect(m.moHoSo).not.toHaveBeenCalled();
  });
  it("[L3] V2 bật + DISC bật + token đúng ⇒ mở được hồ sơ (200, moHoSo được gọi)", async () => {
    const res = await POST(post({ token: TOKEN }));
    expect(res.status).toBe(200);
    expect(m.moHoSo).toHaveBeenCalledTimes(1);
  });
  it("chỉ export POST: token không bao giờ đi trên URL (không GET)", () => {
    expect((route as Record<string, unknown>).GET).toBeUndefined();
  });
  it.each([["cross-site"], ["same-site"]])("CSRF/trang lạ (Sec-Fetch-Site: %s) ⇒ từ chối, không mở", async (v) => {
    const r = await POST(post({ token: TOKEN }, { "sec-fetch-site": v }));
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(m.moHoSo).not.toHaveBeenCalled();
  });
  it("không phải application/json ⇒ từ chối", async () => {
    expect((await POST(post({ token: TOKEN }, { "content-type": "text/plain" }))).status).toBeGreaterThanOrEqual(400);
    expect(m.moHoSo).not.toHaveBeenCalled();
  });
  it("chạm trần IP ⇒ 429, không mở", async () => {
    m.rateLimit.mockResolvedValueOnce({ success: false, remaining: 0, resetAt: 0 });
    const r = await POST(post({ token: TOKEN }));
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ ok: false, loi: "QUA_NHIEU_YEU_CAU" });
    expect(m.moHoSo).not.toHaveBeenCalled();
  });
  it("thân quá lớn ⇒ 413", async () => {
    expect((await POST(post({ token: TOKEN, rac: "x".repeat(3000) }))).status).toBe(413);
    expect(m.moHoSo).not.toHaveBeenCalled();
  });
});

describe("[DISC-API-XEM-02] token ở THÂN; mọi lỗi token cùng một 404", () => {
  it("token đúng ⇒ 200 {ok:true, ketQua}; token được trao cho moHoSo từ THÂN, `?token=` trên URL bị bỏ qua hoàn toàn", async () => {
    const r = await POST(post({ token: TOKEN }, {}, `${URL_API}?token=tu-url&t=khac`));
    expect(r.status).toBe(200);
    const b = await r.json();
    expect(b.ok).toBe(true);
    expect(b.ketQua).toBeTruthy();
    expect(m.moHoSo.mock.calls[0]![0].token).toBe(TOKEN);
    expect(JSON.stringify(m.moHoSo.mock.calls[0]![0])).not.toMatch(/tu-url|khac/);
  });
  it("phản hồi KHÔNG lặp lại token", async () => {
    const r = await POST(post({ token: TOKEN }));
    expect(JSON.stringify(await r.json())).not.toContain(TOKEN);
  });
  it.each([["token sai/hết hạn/chưa gửi/bài đã nhận"], ["thân không phải JSON"], ["thiếu token"]])("%s ⇒ CÙNG 404 LIEN_KET_KHONG_DUNG_DUOC", async (n) => {
    m.moHoSo.mockResolvedValue({ ok: false, loi: "LIEN_KET_KHONG_DUNG_DUOC" });
    const body = n.startsWith("thân không") ? "không-phải-json" : n === "thiếu token" ? {} : { token: "v2.sai.sai" };
    const r = await POST(post(body));
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ ok: false, loi: "LIEN_KET_KHONG_DUNG_DUOC" });
    expect(m.dung).not.toHaveBeenCalled();
  });
  it("token ĐÚNG nhưng không dựng được hồ sơ ⇒ 503 CHUA_DUNG_DUOC (nói thật, không trang trắng)", async () => {
    m.dung.mockReturnValue(null);
    const r = await POST(post({ token: TOKEN }));
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ ok: false, loi: "CHUA_DUNG_DUOC" });
  });
  it("hạ tầng NÉM ⇒ 503 chung, KHÔNG log token / nội dung lỗi", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    m.moHoSo.mockRejectedValueOnce(new Error(`lỗi chứa ${TOKEN} và dữ liệu trẻ`));
    const r = await POST(post({ token: TOKEN }));
    expect(r.status).toBe(503);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/AAAA|dữ liệu trẻ|sub1/);
  });
});

describe("[DISC-API-XEM-03] header an toàn trên MỌI phản hồi", () => {
  const can = (r: Response) => {
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("x-robots-tag")).toMatch(/noindex/);
    expect(r.headers.get("referrer-policy")).toBe("no-referrer");
  };
  it("200", async () => can(await POST(post({ token: TOKEN }))));
  it("404 token sai", async () => {
    m.moHoSo.mockResolvedValue({ ok: false, loi: "LIEN_KET_KHONG_DUNG_DUOC" });
    can(await POST(post({ token: "x" })));
  });
  it("429", async () => {
    m.rateLimit.mockResolvedValueOnce({ success: false, remaining: 0, resetAt: 0 });
    can(await POST(post({ token: TOKEN })));
  });
  it("503", async () => {
    m.dung.mockReturnValue(null);
    can(await POST(post({ token: TOKEN })));
  });
  it("403 CSRF", async () => can(await POST(post({ token: TOKEN }, { "sec-fetch-site": "cross-site" }))));
});

describe("[DISC-API-XEM-04] mở hồ sơ KHÔNG chạm CRM", () => {
  it("route không import Lead/Student/CRM", async () => {
    const { readFileSync } = await import("node:fs");
    const t = readFileSync("app/api/disc/xem/route.ts", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").split(/\r?\n/).map((d) => d.replace(/(^|[^:"'`])\/\/.*$/, "$1")).join("\n");
    expect(t).not.toMatch(/crm|\.lead\b|student|familyJourney/i);
  });
});
