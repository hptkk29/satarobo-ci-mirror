// @vitest-environment node
/**
 * [GGD-RT-*] POST /api/goc-gia-dinh/nhan-qua — lớp HTTP (lõi lead, tần suất, catalog được giả; không DB).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoQua, NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

const m = vi.hoisted(() => ({ rateLimit: vi.fn(), taoLead: vi.fn(), boQua: vi.fn(), cauHinh: vi.fn() }));
vi.mock("@/lib/settings/service", () => ({ getSetting: m.cauHinh }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/cong-thong-tin/tao-lead", () => ({ taoLeadTuCong: m.taoLead }));
vi.mock("@/lib/goc-gia-dinh/qua/catalog", () => ({ boQuaDangBat: m.boQua }));
// Sàn thời gian được giả: chỉ đếm có được gọi ở mỗi nhánh (độ dài sàn đã có test riêng của lib/security).
const san = vi.hoisted(() => ({ goi: vi.fn(async () => true) }));
vi.mock("@/lib/security/dong-deu-thoi-gian", () => ({ phuThuocThoiGianThat: () => ({ now: () => new Date() }), denNguongThoiGian: san.goi }));

import { PHIEN_BAN_DONG_Y, VAN_BAN_DONG_Y } from "@/lib/goc-gia-dinh/hop-dong";
import { COOKIE_QUA, docBoQuaTrongThe, kyTheQua, docTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { POST } from "./route";

const KHOA = "r".repeat(48);
const OK = { nguon: "tu-sach", soDienThoai: "0905 123 456", dongY: { xuLy: true, nhanTin: false, tuVan: false } };
const bo = (nguon: NguonQua): BoQua => ({ nguon, ten: "Bộ thử", moTa: "x", phienBan: "7", mon: [{ id: "a", ten: "A", moTa: "a", loai: "xem", quyMo: "1 trang", bat: true }] });

const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/goc-gia-dinh/nhan-qua", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...headers },
  });
const cookie = (r: Response) => r.headers.get("set-cookie") ?? "";
const theCua = (r: Response) => decodeURIComponent(cookie(r).split(`${COOKIE_QUA}=`)[1]!.split(";")[0]!);

const env0 = { ...process.env };
beforeEach(() => {
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  process.env.TU_SACH_ENABLED = "true";
  process.env.DISC_ENABLED = "true";
  delete process.env.SUC_KHOE_ENABLED;
  process.env.NEXTAUTH_SECRET = KHOA;
  m.rateLimit.mockReset().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.taoLead.mockReset().mockResolvedValue({ leadId: "lead-1", laLeadMoi: true });
  m.boQua.mockReset().mockImplementation(bo);
  m.cauHinh.mockReset().mockResolvedValue({});
});
afterEach(() => {
  process.env = { ...env0 };
});

describe("[GGD-RT-SAN] mọi phản hồi nói về một số điện thoại đều qua cùng sàn thời gian (W13/F6)", () => {
  beforeEach(() => san.goi.mockClear());

  it.each([
    ["số mới", () => m.taoLead.mockResolvedValue({ leadId: "l", laLeadMoi: true }), OK, 200],
    ["số đã có hồ sơ", () => m.taoLead.mockResolvedValue({ leadId: "l", laLeadMoi: false }), OK, 200],
    ["ô bẫy máy", () => {}, { ...OK, bay: "x" }, 200],
    ["lỗi hạ tầng", () => m.taoLead.mockRejectedValue(new Error("db")), OK, 503],
    ["trần theo số", () => m.rateLimit.mockImplementation(async ({ key }: { key: string }) => ({ success: !key.startsWith("ggd:sdt:"), remaining: 0, resetAt: 0 })), OK, 429],
  ] as const)("%s ⇒ gọi sàn đúng một lần", async (_t, dung, than, status) => {
    dung();
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await POST(req(than))).status).toBe(status);
    expect(san.goi).toHaveBeenCalledTimes(1);
    im.mockRestore();
  });

  it("đối chứng: phiếu sai hình dạng (chưa đụng tới số nào) không phải chờ", async () => {
    expect((await POST(req({ ...OK, soDienThoai: "abc" }))).status).toBe(400);
    expect(san.goi).not.toHaveBeenCalled();
  });
});

describe("[GGD-RT-HAN] phiếu thật không kéo dài bộ mở bằng link (W13/F4)", () => {
  it("máy đang giữ bộ DISC mở bằng link (còn 3 ngày) gửi phiếu Tủ sách ⇒ DISC giữ đúng hạn, Tủ sách đủ 180 ngày", async () => {
    const hanLink = Math.floor(Date.now() / 1000) + 3 * 86_400;
    const theLink = kyTheQua({ boQua: [], giu: [{ nguon: "disc", het: hanLink, tuLink: true }], bayGio: new Date(), khoa: KHOA });
    const r = await POST(req(OK, { cookie: `${COOKIE_QUA}=${theLink}` }));
    expect(r.status).toBe(200);
    const sau = docTheQua(theCua(r), { bayGio: new Date(), khoa: KHOA });
    expect(sau.find((x) => x.nguon === "disc")).toEqual({ nguon: "disc", het: hanLink, tuLink: true });
    expect(sau.find((x) => x.nguon === "tu-sach")!.het).toBeGreaterThan(hanLink + 170 * 86_400);
  });
});

describe("[GGD-RT-00] cấu hình quản trị chặn CẢ lời gọi thẳng", () => {
  const luu = (v: Record<string, unknown>) => m.cauHinh.mockResolvedValue({ "tu-sach": { tat: false, monTat: [], tieuDe: "", moTa: "", nutNhan: "", ...v } });
  it("đối chứng dương: chưa tắt gì ⇒ 200, tạo lead, đặt thẻ", async () => {
    luu({});
    const r = await POST(req(OK));
    expect(r.status).toBe(200);
    expect(cookie(r)).toContain(`${COOKIE_QUA}=`);
    expect(m.taoLead).toHaveBeenCalledTimes(1);
  });
  it.each([
    ["tắt lời mời", { tat: true }],
    ["tắt hết món", { monTat: ["a"] }],
  ])("%s ⇒ 404 không thân: không lead, không thẻ", async (_ten, cauHinh) => {
    luu(cauHinh);
    const r = await POST(req(OK));
    expect(r.status).toBe(404);
    expect(await r.text()).toBe("");
    expect(cookie(r)).toBe("");
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  it("tắt lời mời của bộ KHÁC ⇒ bộ này vẫn cấp", async () => {
    m.cauHinh.mockResolvedValue({ disc: { tat: true, monTat: [], tieuDe: "", moTa: "", nutNhan: "" } });
    expect((await POST(req(OK))).status).toBe(200);
  });
});

describe("[GGD-RT-01] cờ và bộ quà", () => {
  it("cờ V2 tắt ⇒ 404 không thân, TRƯỚC cả đếm tần suất", async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    const r = await POST(req(OK));
    expect(r.status).toBe(404);
    expect(await r.text()).toBe("");
    expect(m.rateLimit).not.toHaveBeenCalled();
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  it("[W15-S2] cờ DISC MỚI bật KHÔNG mở phiếu nhận quà: V2 tắt ⇒ vẫn 404 rỗng, không đếm, không lead", async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    process.env.DISC_MOI_ENABLED = "true";
    const r = await POST(req(OK));
    expect(r.status).toBe(404);
    expect(await r.text()).toBe("");
    expect(m.rateLimit).not.toHaveBeenCalled();
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  it("tính năng của nguon tắt ⇒ 404 dù tính năng khác bật", async () => {
    expect((await POST(req({ ...OK, nguon: "suc-khoe" }))).status).toBe(404);
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  it("bộ quà không còn món bật ⇒ 404", async () => {
    m.boQua.mockReturnValue(null);
    expect((await POST(req(OK))).status).toBe(404);
    expect(m.taoLead).not.toHaveBeenCalled();
  });
});

describe("[GGD-RT-02] thành công", () => {
  it("200 + no-store + thẻ httpOnly đúng bộ; đồng ý và phiên bản do MÁY CHỦ gắn; trường lạ bị gỡ", async () => {
    const r = await POST(req({ ...OK, ketQua: { diem: 9 }, bmi: 17, phienBanDongY: "gia-mao", hoTen: null }));
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(await r.json()).toEqual({ ok: true, duongDanQua: "/goc-gia-dinh/qua/tu-sach" });
    expect(cookie(r).toLowerCase()).toContain("httponly");
    expect(docBoQuaTrongThe(theCua(r), { bayGio: new Date(), khoa: KHOA })).toEqual(["tu-sach"]);
    const [phieu, , , dongY] = m.taoLead.mock.calls[0]!;
    expect(phieu).toEqual({ nguon: "tu-sach", hoTen: "", soDienThoai: "84905123456", diaChi: null, tiepThi: false, nguCanh: null });
    expect(dongY).toEqual({
      nhanTin: false,
      tuVan: false,
      nguon: "tu-sach",
      boQua: { nguon: "tu-sach", phienBan: "7" },
      vanBan: { phienBan: PHIEN_BAN_DONG_Y, ...VAN_BAN_DONG_Y },
    });
  });
  it("thẻ CỘNG DỒN bộ đã nhận; thẻ giả mạo bị bỏ", async () => {
    const cu = kyTheQua({ boQua: ["disc"], bayGio: new Date(), khoa: KHOA });
    expect(docBoQuaTrongThe(theCua(await POST(req(OK, { cookie: `${COOKIE_QUA}=${cu}` }))), { bayGio: new Date(), khoa: KHOA })).toEqual(["disc", "tu-sach"]);
    const gia = kyTheQua({ boQua: ["disc", "suc-khoe"], bayGio: new Date(), khoa: "k".repeat(48) });
    expect(docBoQuaTrongThe(theCua(await POST(req(OK, { cookie: `${COOKIE_QUA}=${gia}` }))), { bayGio: new Date(), khoa: KHOA })).toEqual(["tu-sach"]);
  });
  it("phản hồi giống hệt giữa SĐT mới và SĐT đã là lead", async () => {
    const a = await POST(req(OK));
    m.taoLead.mockResolvedValue({ leadId: "lead-cu", laLeadMoi: false });
    const b = await POST(req(OK));
    expect(await b.json()).toEqual(await a.json());
    expect(b.status).toBe(a.status);
  });
  it("phường/xã chỉ nhận khi tích tư vấn", async () => {
    await POST(req({ ...OK, phuong: "Phường Hải Châu" }));
    expect(m.taoLead.mock.calls[0]![0].diaChi).toBeNull();
    await POST(req({ ...OK, dongY: { xuLy: true, nhanTin: false, tuVan: true }, phuong: "Phường Hải Châu" }));
    expect(m.taoLead.mock.calls[1]![0].diaChi).toMatchObject({ thanhPho: "Tp Đà Nẵng", phuong: "Phường Hải Châu" });
  });
});

describe("[GGD-RT-03] từ chối", () => {
  it("ô bẫy ⇒ thành công GIẢ: không lead, không thẻ", async () => {
    const r = await POST(req({ ...OK, bay: "http://spam.example" }));
    expect(r.status).toBe(200);
    expect((await r.json()).ok).toBe(true);
    expect(cookie(r)).toBe("");
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  it("thiếu ô xử lý dữ liệu / SĐT sai ⇒ 400 đúng trường", async () => {
    const r = await POST(req({ ...OK, soDienThoai: "123", dongY: { xuLy: false, nhanTin: true, tuVan: true } }));
    expect(r.status).toBe(400);
    expect((await r.json()).loi.map((l: { truong: string }) => l.truong).sort()).toEqual(["dongY", "soDienThoai"]);
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  it("JSON hỏng ⇒ 400; body quá lớn ⇒ 413", async () => {
    expect((await POST(req("{hong"))).status).toBe(400);
    expect((await POST(req({ ...OK, hoTen: "x".repeat(20_000) }))).status).toBe(413);
  });
  it.each([[1], [2], [3]])("rateLimit lượt %i chặn ⇒ 429, không lead, không thẻ", async (lan) => {
    let n = 0;
    m.rateLimit.mockImplementation(async () => ({ success: ++n !== lan, remaining: 0, resetAt: 0 }));
    const r = await POST(req(OK));
    expect(r.status).toBe(429);
    expect(cookie(r)).toBe("");
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  it("khoá tần suất không chứa SĐT thô", async () => {
    await POST(req(OK));
    expect(m.rateLimit.mock.calls.map((c) => c[0].key).join(" ")).not.toMatch(/905123456/);
  });
  it("lỗi hạ tầng ⇒ 503 chung, không thẻ, log chỉ mã", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    m.taoLead.mockRejectedValue(Object.assign(new Error("dup (phone)=(84905123456)"), { code: "XYZ" }));
    const r = await POST(req(OK));
    expect(r.status).toBe(503);
    expect(JSON.stringify(await r.json())).not.toMatch(/905123456|XYZ/);
    expect(cookie(r)).toBe("");
    expect(log.mock.calls.flat().join(" ")).not.toMatch(/905123456/);
    log.mockRestore();
  });
});
