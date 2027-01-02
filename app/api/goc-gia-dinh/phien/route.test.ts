// @vitest-environment node
/**
 * [GGD-PHIEN-*] /api/goc-gia-dinh/phien — lớp HTTP (lõi lead, tần suất, catalog được giả; không DB).
 * Cookie hợp lệ/hết hạn/giả; không lộ SĐT/id; không tạo lead; body không mang SĐT/email/dữ liệu con; nguồn khác ⇒ chặn.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoQua, NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

const m = vi.hoisted(() => ({ rateLimit: vi.fn(), boQua: vi.fn(), cauHinh: vi.fn(), timSdt: vi.fn(), gop: vi.fn() }));
vi.mock("@/lib/settings/service", () => ({ getSetting: m.cauHinh }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/goc-gia-dinh/qua/catalog", () => ({ boQuaDangBat: m.boQua }));
vi.mock("@/lib/db", () => ({ db: { lead: { findFirst: m.timSdt } } }));
vi.mock("@/lib/goc-gia-dinh/server/dong-y", () => ({ gopDongYLeadCu: m.gop }));

import { kyPhien } from "@/lib/disc/tien-trinh/phien";
import { COOKIE_QUA, docTheQua, kyTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { GET, POST } from "./route";

const KHOA = "p".repeat(48);
const SDT = "84900000456";
const bo = (nguon: NguonQua): BoQua => ({ nguon, ten: "Bộ thử", moTa: "x", phienBan: "7", mon: [{ id: "a", ten: "A", moTa: "a", loai: "xem", quyMo: "1 trang", bat: true }] });
const ttCookie = (ma = "lead_song", tuoiGiay?: number) => `sr_disc_tt=${kyPhien("tt", ma, { bayGio: new Date(), khoa: KHOA, tuoiGiay })}`;
const qlCookie = (ma = "lead_song", tuoiGiay?: number) => `sr_ggd_ql=${kyPhien("ql", ma, { bayGio: new Date(), khoa: KHOA, tuoiGiay })}`;
const H = { "content-type": "application/json", "sec-fetch-site": "same-origin" };
const get = (headers: Record<string, string> = {}) => new Request("http://localhost/api/goc-gia-dinh/phien", { headers: { "sec-fetch-site": "same-origin", ...headers } });
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/goc-gia-dinh/phien", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { ...H, ...headers } });

const env0 = { ...process.env };
beforeEach(() => {
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  process.env.TU_SACH_ENABLED = "true";
  process.env.SUC_KHOE_ENABLED = "true";
  process.env.DISC_ENABLED = "true";
  process.env.NEXTAUTH_SECRET = KHOA;
  m.rateLimit.mockReset().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.boQua.mockReset().mockImplementation(bo);
  m.cauHinh.mockReset().mockResolvedValue({});
  m.timSdt.mockReset().mockImplementation(async ({ where }: { where: { id: string } }) => (where.id === "lead_song" ? { phone: SDT } : null));
  m.gop.mockReset().mockResolvedValue({ vuaVaoTuyenSinh: false });
});
afterEach(() => {
  process.env = { ...env0 };
});

describe("[GGD-PHIEN-GET] đọc «người này đã cho gì»", () => {
  it("cookie lead hợp lệ ⇒ daCoSdt + 4 số cuối; phản hồi KHÔNG có SĐT đầy đủ / id lead; no-store", async () => {
    const r = await GET(get({ cookie: ttCookie() }));
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toContain("no-store");
    const text = await r.text();
    expect(JSON.parse(text)).toEqual({ daCoSdt: true, daNhanQuyenLoi: false, boQuaDaNhan: [], soCuoi4: "0456", daCoEmail: false });
    expect(text).not.toContain(SDT);
    expect(text).not.toContain("lead_song");
  });

  it("phiên nhận quyền lợi (sr_ggd_ql, từ phiếu Sức khỏe/Tủ sách) cũng được đọc", async () => {
    const r = await GET(get({ cookie: qlCookie() }));
    expect(await r.json()).toMatchObject({ daCoSdt: true, soCuoi4: "0456" });
  });

  it("thẻ quà có bộ nhưng cấu hình gỡ hết món ⇒ không liệt kê bộ đó (cùng phép qua-da-nhan)", async () => {
    m.boQua.mockImplementation((n: NguonQua) => (n === "tu-sach" ? { ...bo(n), mon: [] } : bo(n)));
    const the = kyTheQua({ boQua: ["suc-khoe", "tu-sach"], bayGio: new Date(), khoa: KHOA });
    const r = await GET(get({ cookie: `${COOKIE_QUA}=${the}` }));
    expect(await r.json()).toMatchObject({ daNhanQuyenLoi: true, boQuaDaNhan: ["suc-khoe"] });
  });

  it.each([
    ["không cookie", ""],
    ["cookie hết hạn", ttCookie("lead_song", -10)],
    ["sr_ggd_ql hết hạn", qlCookie("lead_song", -10)],
    ["cookie giả", "sr_disc_tt=eyJ2IjoxfQ.gia"],
    ["giá trị sr_disc_tt đặt vào tên sr_ggd_ql", `sr_ggd_ql=${kyPhien("tt", "lead_song", { bayGio: new Date(), khoa: KHOA })}`],
    ["lead đã xoá", ttCookie("lead_da_xoa")],
  ])("%s ⇒ toàn false (cùng một hình dạng)", async (_t, c) => {
    const r = await GET(get(c ? { cookie: c } : {}));
    expect(await r.json()).toEqual({ daCoSdt: false, daNhanQuyenLoi: false, boQuaDaNhan: [], soCuoi4: null, daCoEmail: false });
  });

  it("trang khác gọi (Sec-Fetch-Site cross-site) ⇒ rỗng, không tra DB", async () => {
    const r = await GET(get({ cookie: ttCookie(), "sec-fetch-site": "cross-site" }));
    expect((await r.json()).daCoSdt).toBe(false);
    expect(m.timSdt).not.toHaveBeenCalled();
  });

  it("cờ V2 tắt ⇒ 404", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "false";
    expect((await GET(get())).status).toBe(404);
  });
});

describe("[GGD-PHIEN-POST] nhận quyền lợi KHÔNG hỏi lại SĐT", () => {
  it("có phiên ⇒ 200, gộp vào lead CỦA PHIÊN (không tạo lead, không tư vấn/nhận tin), cộng thẻ sr_qua", async () => {
    const r = await POST(post({ loai: "suc-khoe" }, { cookie: ttCookie() }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, duongDanQua: expect.stringContaining("suc-khoe") });
    expect(m.gop).toHaveBeenCalledTimes(1);
    const [leadId, dongY, , luot] = m.gop.mock.calls[0]!;
    expect(leadId).toBe("lead_song");
    expect(dongY).toMatchObject({ nhanTin: false, tuVan: false, nguon: "suc-khoe", boQua: { nguon: "suc-khoe", phienBan: "7" } });
    expect(luot.kenh).toBe("nhan-theo-phien");
    const setCookie = r.headers.get("set-cookie") ?? "";
    const the = decodeURIComponent(setCookie.split(`${COOKIE_QUA}=`)[1]!.split(";")[0]!);
    expect(docTheQua(the, { bayGio: new Date(), khoa: KHOA }).map((x) => x.nguon)).toEqual(["suc-khoe"]);
    expect(setCookie.toLowerCase()).toContain("httponly");
    // Không gia hạn ngầm phiên SĐT.
    expect(setCookie).not.toContain("sr_disc_tt=");
  });

  it("phiên nhận quyền lợi (sr_ggd_ql) ⇒ nhận được, gộp vào đúng lead", async () => {
    const r = await POST(post({ loai: "tu-sach" }, { cookie: qlCookie() }));
    expect(r.status).toBe(200);
    expect(m.gop.mock.calls[0]![0]).toBe("lead_song");
  });

  it("thẻ cũ có bộ khác ⇒ cộng dồn, không mất bộ đã nhận", async () => {
    const cu = kyTheQua({ boQua: ["disc"], bayGio: new Date(), khoa: KHOA });
    const r = await POST(post({ loai: "tu-sach" }, { cookie: `${ttCookie()}; ${COOKIE_QUA}=${cu}` }));
    const the = decodeURIComponent((r.headers.get("set-cookie") ?? "").split(`${COOKIE_QUA}=`)[1]!.split(";")[0]!);
    expect(docTheQua(the, { bayGio: new Date(), khoa: KHOA }).map((x) => x.nguon).sort()).toEqual(["disc", "tu-sach"]);
  });

  it.each([
    ["không cookie", ""],
    ["cookie hết hạn", ttCookie("lead_song", -10)],
    ["cookie giả", "sr_disc_tt=abc.def"],
    ["chỉ có thẻ quà (không phải phiên SĐT)", `${COOKIE_QUA}=${kyTheQua({ boQua: ["disc"], bayGio: new Date(), khoa: KHOA })}`],
    ["lead đã xoá", ttCookie("lead_da_xoa")],
  ])("%s ⇒ 401 CHUA_CO_PHIEN, không ghi CRM, không đặt thẻ", async (_t, c) => {
    const r = await POST(post({ loai: "suc-khoe" }, c ? { cookie: c } : {}));
    expect(r.status).toBe(401);
    expect((await r.json()).ma).toBe("CHUA_CO_PHIEN");
    expect(m.gop).not.toHaveBeenCalled();
    expect(r.headers.get("set-cookie")).toBeNull();
  });

  it("body mang SĐT/email/dữ liệu con ⇒ bị gỡ, không đi vào lõi CRM", async () => {
    const r = await POST(post({ loai: "suc-khoe", soDienThoai: "0900000999", email: "a@b.vn", bmi: 30, tenSach: "X" }, { cookie: ttCookie() }));
    expect(r.status).toBe(200);
    const s = JSON.stringify(m.gop.mock.calls[0]);
    expect(s).not.toMatch(/0900000999|a@b\.vn|bmi|tenSach/);
  });

  it("loại sai / JSON hỏng ⇒ 400", async () => {
    expect((await POST(post({ loai: "khac" }, { cookie: ttCookie() }))).status).toBe(400);
    expect((await POST(post("{", { cookie: ttCookie() }))).status).toBe(400);
  });

  it("trang khác gửi (Sec-Fetch-Site cross-site) ⇒ 403, không ghi", async () => {
    const r = await POST(post({ loai: "suc-khoe" }, { cookie: ttCookie(), "sec-fetch-site": "cross-site" }));
    expect(r.status).toBe(403);
    expect(m.gop).not.toHaveBeenCalled();
  });

  it("lỗi ghi đồng ý ⇒ 503 nói thật, KHÔNG đặt thẻ", async () => {
    m.gop.mockRejectedValueOnce(new Error("tx"));
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await POST(post({ loai: "suc-khoe" }, { cookie: ttCookie() }));
    im.mockRestore();
    expect(r.status).toBe(503);
    expect((await r.json()).ok).toBe(false);
    expect(r.headers.get("set-cookie")).toBeNull();
  });

  it("quá tần suất theo lead ⇒ 429, không ghi", async () => {
    m.rateLimit.mockImplementation(async ({ key }: { key: string }) => ({ success: !key.startsWith("ggd:phien:lead:"), remaining: 0, resetAt: 0 }));
    expect((await POST(post({ loai: "suc-khoe" }, { cookie: ttCookie() }))).status).toBe(429);
    expect(m.gop).not.toHaveBeenCalled();
  });

  it("tính năng của loại đang tắt ⇒ 404", async () => {
    delete process.env.SUC_KHOE_ENABLED;
    expect((await POST(post({ loai: "suc-khoe" }, { cookie: ttCookie() }))).status).toBe(404);
  });
});
