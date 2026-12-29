// @vitest-environment node
/**
 * [PP-BD-*] POST /api/disc/bat-dau — bước SĐT (sau kết quả) (lõi lead, tần suất, catalog được giả; không DB).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoQua, NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

const m = vi.hoisted(() => ({ rateLimit: vi.fn(), taoLead: vi.fn(), boQua: vi.fn(), cauHinh: vi.fn(), ghiBuoc: vi.fn() }));
vi.mock("@/lib/settings/service", () => ({ getSetting: m.cauHinh }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/cong-thong-tin/tao-lead", () => ({ taoLeadTuCong: m.taoLead }));
vi.mock("@/lib/goc-gia-dinh/qua/catalog", () => ({ boQuaDangBat: m.boQua }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/audit/log", () => ({ logLeadAudit: vi.fn() }));
const san = vi.hoisted(() => ({ goi: vi.fn(async () => true) }));
vi.mock("@/lib/security/dong-deu-thoi-gian", () => ({ phuThuocThoiGianThat: () => ({ now: () => new Date() }), denNguongThoiGian: san.goi }));
// Chỉ giả phần chạm DB của `server.ts`; ký/đặt cookie dùng bản THẬT.
vi.mock("@/lib/disc/tien-trinh/server", async (orig) => ({ ...(await orig<typeof import("@/lib/disc/tien-trinh/server")>()), ghiBuocHanhTrinh: m.ghiBuoc }));

import { COOKIE_QUA, docBoQuaTrongThe } from "@/lib/goc-gia-dinh/the-qua";
import { COOKIE_TIEN_TRINH, PHIEN_BAN_DONG_Y_BAT_DAU, PHIEN_BAN_DONG_Y_BAT_DAU_KHONG_QUA, VAN_BAN_DONG_Y_BAT_DAU } from "@/lib/disc/tien-trinh/hop-dong";
import { docPhien } from "@/lib/disc/tien-trinh/phien";
import { POST } from "./route";

const KHOA = "r".repeat(48);
const OK = { soDienThoai: "0905 123 456", dongY: true };
const bo = (nguon: NguonQua): BoQua => ({ nguon, ten: "Bộ thử", moTa: "x", phienBan: "7", mon: [{ id: "a", ten: "A", moTa: "a", loai: "xem", quyMo: "1 trang", bat: true }] });

const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/disc/bat-dau", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...headers },
  });
const setCookie = (r: Response) => r.headers.get("set-cookie") ?? "";
const giaTri = (r: Response, ten: string) => {
  const c = setCookie(r);
  const i = c.indexOf(`${ten}=`);
  return i < 0 ? null : decodeURIComponent(c.slice(i + ten.length + 1).split(";")[0]!);
};

const env0 = { ...process.env };
beforeEach(() => {
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  process.env.DISC_MOI_ENABLED = "true";
  process.env.DISC_ENABLED = "true";
  process.env.NEXTAUTH_SECRET = KHOA;
  m.rateLimit.mockReset().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.taoLead.mockReset().mockResolvedValue({ leadId: "lead-1", laLeadMoi: true });
  m.boQua.mockReset().mockImplementation(bo);
  m.cauHinh.mockReset().mockResolvedValue({});
  m.ghiBuoc.mockReset().mockResolvedValue(undefined);
  san.goi.mockClear();
});
afterEach(() => {
  process.env = { ...env0 };
});

describe("[PP-BD-01] cờ, nguồn gốc, hình dạng (probe `POST {}`)", () => {
  it("TEST (cờ bật): POST {} JSON + cùng nguồn ⇒ 400, không lead", async () => {
    const r = await POST(req({}));
    expect(r.status).toBe(400);
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  it.each([["V2 bật", "true"], ["V2 tắt", undefined]])("[W15] PROD (cờ DISC MỚI tắt, %s) ⇒ 404 không thân, TRƯỚC cả đếm tần suất; cờ DISC tắt cũng vậy", async (_t, v2) => {
    if (v2 === undefined) delete process.env.GOC_GIA_DINH_V2_ENABLED;
    for (const v of [undefined, "false", "TRUE", "1"]) {
      if (v === undefined) delete process.env.DISC_MOI_ENABLED;
      else process.env.DISC_MOI_ENABLED = v;
      const r = await POST(req({}));
      expect(r.status, `DISC_MOI_ENABLED=${v}`).toBe(404);
      expect(await r.text()).toBe("");
      expect(setCookie(r)).toBe("");
    }
    process.env.DISC_MOI_ENABLED = "true";
    delete process.env.DISC_ENABLED;
    const r = await POST(req(OK));
    expect(r.status).toBe(404);
    expect(m.rateLimit).not.toHaveBeenCalled();
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  it("khác nguồn ⇒ 403; không phải JSON ⇒ 415 (không tạo lead)", async () => {
    expect((await POST(req(OK, { "sec-fetch-site": "cross-site" }))).status).toBe(403);
    expect((await POST(req(OK, { "content-type": "text/plain" }))).status).toBe(415);
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  it("dongY không phải true ⇒ 400 truong dongY (nút đồng ý mới là đồng ý)", async () => {
    for (const dongY of [false, undefined, "true"]) {
      const r = await POST(req({ soDienThoai: "0905123456", dongY }));
      expect(r.status).toBe(400);
      expect(await r.json()).toMatchObject({ ok: false, kieu: "DU_LIEU_KHONG_HOP_LE", truong: "dongY" });
    }
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  it("SĐT sai ⇒ 400 truong soDienThoai; JSON hỏng ⇒ 400; body quá trần ⇒ 413", async () => {
    const r = await POST(req({ soDienThoai: "abc", dongY: true }));
    expect(r.status).toBe(400);
    expect(await r.json()).toMatchObject({ kieu: "DU_LIEU_KHONG_HOP_LE", truong: "soDienThoai" });
    expect((await POST(req("{khong-phai-json"))).status).toBe(400);
    expect((await POST(req({ ...OK, bay: "x".repeat(6000) }))).status).toBe(413);
  });
  it("tần suất theo IP ⇒ 429 kiểu QUA_NHIEU_YEU_CAU", async () => {
    m.rateLimit.mockResolvedValue({ success: false, remaining: 0, resetAt: 0 });
    const r = await POST(req(OK));
    expect(r.status).toBe(429);
    expect(await r.json()).toMatchObject({ ok: false, kieu: "QUA_NHIEU_YEU_CAU" });
  });
});

describe("[PP-BD-02] tạo lead qua LÕI của nhan-qua: TAI_LIEU, không giao Sale, không tư vấn", () => {
  it("200 {ok,buocTiep:'VAI'}; lõi nhận nguồn disc, KHÔNG họ tên, nhanTin=false, tuVan=false, văn bản + phiên bản đồng ý của bước 1, bộ quà disc", async () => {
    const r = await POST(req({ ...OK, hoTen: "Nguyễn A", email: "a@b.vn", namSinh: 2016 }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, buocTiep: "VAI" });
    expect(m.taoLead).toHaveBeenCalledTimes(1);
    const [phieu, tinHieu, , dongY] = m.taoLead.mock.calls[0]!;
    expect(phieu).toMatchObject({ nguon: "disc", hoTen: "", diaChi: null, tiepThi: false, nguCanh: null });
    expect(phieu.soDienThoai).toBe("84905123456");
    expect(JSON.stringify(phieu)).not.toMatch(/a@b\.vn|Nguyễn A|2016/); // trường lạ trong body không đi vào lõi
    expect(tinHieu).toMatchObject({ origin: null });
    expect(dongY).toMatchObject({
      nhanTin: false,
      tuVan: false,
      nguon: "disc",
      boQua: { nguon: "disc", phienBan: "7" },
      vanBan: { phienBan: PHIEN_BAN_DONG_Y_BAT_DAU, xuLy: VAN_BAN_DONG_Y_BAT_DAU.thongBao },
    });
  });
  it("KHÔNG oracle: SĐT mới và SĐT đã có lead trả cùng hình, cùng mã, cùng cookie tiến trình hợp lệ", async () => {
    const moi = await POST(req(OK));
    m.taoLead.mockResolvedValue({ leadId: "lead-cu-9", laLeadMoi: false });
    const cu = await POST(req(OK));
    expect(cu.status).toBe(moi.status);
    expect(await cu.json()).toEqual(await moi.clone().json());
    expect(giaTri(cu, COOKIE_TIEN_TRINH)).toBeTruthy();
    expect(giaTri(moi, COOKIE_TIEN_TRINH)).toBeTruthy();
    expect(san.goi).toHaveBeenCalledTimes(2); // cùng sàn thời gian
  });
  it("cookie sr_disc_tt: ký, mang leadId của lead do SERVER giữ, httpOnly + SameSite=Lax; KHÔNG chứa SĐT; thẻ quà disc được cấp", async () => {
    const r = await POST(req(OK));
    const the = giaTri(r, COOKIE_TIEN_TRINH)!;
    expect(docPhien("tt", the, { bayGio: new Date(), khoa: KHOA })).toBe("lead-1");
    expect(docPhien("hs", the, { bayGio: new Date(), khoa: KHOA })).toBeNull(); // miền ký riêng: không dùng chéo với sr_disc_hs
    expect(the).not.toMatch(/0905|905123456/);
    const sc = setCookie(r);
    expect(sc).toMatch(/HttpOnly/i);
    expect(sc).toMatch(/SameSite=lax/i);
    expect(docBoQuaTrongThe(giaTri(r, COOKIE_QUA), { bayGio: new Date(), khoa: KHOA })).toEqual(["disc"]);
    expect(m.ghiBuoc).toHaveBeenCalledWith("lead-1", "BAT_DAU");
  });
  it("ô bẫy ⇒ thành công GIẢ: không lead, không cookie", async () => {
    const r = await POST(req({ ...OK, bay: "x" }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, buocTiep: "VAI" });
    expect(setCookie(r)).toBe("");
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  // Owner 27/12/2026 đảo ca «quản trị đã tắt lời mời quà ⇒ 404»: SĐT nay hỏi sau kết quả, đây là lối nhận hồ sơ duy nhất khi không có phiếu quà.
  it("quản trị đã tắt lời mời quà ⇒ VẪN có lead + cookie tiến trình để nhận hồ sơ, nhưng KHÔNG cấp thẻ quà, văn bản đồng ý không nhắc bộ quà", async () => {
    m.boQua.mockReturnValue(null);
    const r = await POST(req(OK));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, buocTiep: "VAI" });
    expect(docPhien("tt", giaTri(r, COOKIE_TIEN_TRINH)!, { bayGio: new Date(), khoa: KHOA })).toBe("lead-1");
    expect(giaTri(r, COOKIE_QUA)).toBeNull();
    const dongY = m.taoLead.mock.calls[0]![3];
    expect(dongY).toMatchObject({ nhanTin: false, tuVan: false, boQua: null, vanBan: { phienBan: PHIEN_BAN_DONG_Y_BAT_DAU_KHONG_QUA, xuLy: VAN_BAN_DONG_Y_BAT_DAU.thongBaoKhongQua } });
    expect(dongY.vanBan.xuLy).not.toMatch(/quà/);
    expect(PHIEN_BAN_DONG_Y_BAT_DAU_KHONG_QUA).not.toBe(PHIEN_BAN_DONG_Y_BAT_DAU);
  });
  it("lỗi hạ tầng ⇒ 503 CHUA_LUU_DUOC (không nói đã lưu, không lộ lỗi, không cookie)", async () => {
    m.taoLead.mockRejectedValue(new Error("ECONNREFUSED 0905123456"));
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await POST(req(OK));
    expect(r.status).toBe(503);
    const b = await r.json();
    expect(b).toMatchObject({ ok: false, kieu: "CHUA_LUU_DUOC" });
    expect(JSON.stringify(b)).not.toMatch(/0905|ECONN/);
    expect(setCookie(r)).toBe("");
    expect(JSON.stringify(im.mock.calls)).not.toMatch(/0905|ECONNREFUSED/); // log chỉ có MÃ lỗi
    im.mockRestore();
  });
  it("[W15-S2] cờ DISC MỚI bật + V2 TẮT ⇒ bước 1 chạy (200, cookie tiến trình) nhưng TRUNG TÍNH quà: không đọc cấu hình quà, boQua null, KHÔNG thẻ sr_qua", async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    m.boQua.mockReturnValue(null); // quản trị tắt quà cũng KHÔNG chặn DISC MỚI khi V2 tắt
    const r = await POST(req(OK));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, buocTiep: "VAI" });
    expect(m.boQua).not.toHaveBeenCalled();
    const [, , , dongY] = m.taoLead.mock.calls[0]!;
    expect(dongY).toMatchObject({ nhanTin: false, tuVan: false, nguon: "disc", boQua: null });
    // U-01 (07/12/2026): V2 tắt ⇒ máy chủ ghi ĐÚNG văn bản người dùng thấy — không nhắc «bộ quà», phiên bản riêng (không đè phiên bản có quà).
    expect(dongY.vanBan).toEqual({ phienBan: PHIEN_BAN_DONG_Y_BAT_DAU_KHONG_QUA, xuLy: VAN_BAN_DONG_Y_BAT_DAU.thongBaoKhongQua, nhanTin: "", tuVan: "" });
    expect(JSON.stringify(dongY.vanBan)).not.toMatch(/bộ quà/);
    expect(PHIEN_BAN_DONG_Y_BAT_DAU_KHONG_QUA).not.toBe(PHIEN_BAN_DONG_Y_BAT_DAU);
    expect(giaTri(r, COOKIE_TIEN_TRINH)).toBeTruthy();
    expect(giaTri(r, COOKIE_QUA)).toBeNull();
    expect(m.ghiBuoc).toHaveBeenCalledWith("lead-1", "BAT_DAU");
  });
  it("trần cứng theo SĐT ⇒ 429, không lead", async () => {
    m.rateLimit.mockImplementation(async ({ key }: { key: string }) => ({ success: !key.startsWith("disc:bd:sdt:"), remaining: 0, resetAt: 0 }));
    const r = await POST(req(OK));
    expect(r.status).toBe(429);
    expect(m.taoLead).not.toHaveBeenCalled();
  });
});
