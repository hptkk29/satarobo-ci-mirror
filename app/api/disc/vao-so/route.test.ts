// @vitest-environment node
/** [VS-API-*] Cổng của `/api/disc/vao-so` (không DB). Ghi thật trên Postgres: `tests/disc-db/vao-so-gia-dinh.test.ts`. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({ tk: vi.fn(), doc: vi.fn(), luu: vi.fn(), gioiHan: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: M.gioiHan }));
vi.mock("@/lib/goc-gia-dinh/server/qua-tai-khoan", () => ({ taiKhoanNhanQua: M.tk }));
vi.mock("@/lib/disc/so-gia-dinh/luu-tu-cong-khai", () => ({ docSoDeChon: M.doc, luuTuCongKhai: M.luu }));

import { DUONG_DAN_API_VAO_SO, PHIEN_BAN_LUU_VAO_SO } from "@/lib/disc/vao-so-hop-dong";
import { POST } from "./route";

const goi = (than: unknown, h: Record<string, string> = {}) =>
  POST(new Request(`http://localhost${DUONG_DAN_API_VAO_SO}`, { method: "POST", headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...h }, body: typeof than === "string" ? than : JSON.stringify(than) }));
const LUU = { viec: "luu", idempotencyKey: "k".repeat(22), dongY: PHIEN_BAN_LUU_VAO_SO, nguoiLon: { cach: "moi", ten: "TEN-BI-MAT", vai: "me" }, baiNguoiLon: { maBoDe: "PH", traLoi: { cau1: 3 } } };
const loi = vi.spyOn(console, "error");

beforeEach(() => {
  for (const f of Object.values(M)) f.mockReset();
  vi.stubEnv("DISC_ENABLED", "true");
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
  M.gioiHan.mockResolvedValue({ success: true });
  M.tk.mockResolvedValue({ userId: "u1", hoTen: "A", soDienThoai: null });
  M.doc.mockResolvedValue({ coSo: false, nguoi: [] });
  M.luu.mockResolvedValue({ ok: true, daLuu: { nguoiLon: "Mẹ", con: null } });
  loi.mockReset().mockImplementation(() => {});
});
afterEach(() => vi.unstubAllEnvs());
const chuaLam = () => {
  expect(M.doc).not.toHaveBeenCalled();
  expect(M.luu).not.toHaveBeenCalled();
};

describe("[VS-API-01] cổng", () => {
  it.each(["DISC_ENABLED", "GOC_GIA_DINH_V2_ENABLED"])("%s tắt ⇒ 404 rỗng cho cả hai việc, không đếm tần suất, không đọc phiên", async (co) => {
    vi.stubEnv(co, "");
    for (const than of [LUU, { viec: "doc" }]) {
      const r = await goi(than);
      expect([r.status, await r.text()]).toEqual([404, ""]);
    }
    expect(M.gioiHan).not.toHaveBeenCalled();
    expect(M.tk).not.toHaveBeenCalled();
    chuaLam();
  });
  it.each([
    ["trang khác", LUU, { "sec-fetch-site": "cross-site" }, 403],
    ["form text/plain", LUU, { "content-type": "text/plain" }, 415],
    ["không phải JSON", "{", {}, 400],
    ["việc lạ", { viec: "xoa" }, {}, 400],
    ["gửi kèm điểm", { ...LUU, diem: { D: 99 } }, {}, 400],
    ["gửi kèm userId", { ...LUU, userId: "nan-nhan" }, {}, 400],
    ["chưa đồng ý", { ...LUU, dongY: undefined }, {}, 400],
    ["thân quá lớn", { ...LUU, x: "a".repeat(9000) }, {}, 413],
  ])("%s ⇒ từ chối trước khi đọc phiên", async (_t, than, h, status) => {
    expect((await goi(than, h as Record<string, string>)).status).toBe(status);
    expect(M.tk).not.toHaveBeenCalled();
    chuaLam();
  });
  it("không phải phụ huynh đang đăng nhập (khách, nhân sự, cổng học sinh) ⇒ 401 cho cả hai việc", async () => {
    M.tk.mockResolvedValue(null);
    expect((await goi(LUU)).status).toBe(401);
    expect((await goi({ viec: "doc" })).status).toBe(401);
    chuaLam();
  });
  it("quá tần suất theo IP hoặc theo tài khoản ⇒ 429", async () => {
    M.gioiHan.mockResolvedValueOnce({ success: false });
    expect((await goi(LUU)).status).toBe(429);
    M.gioiHan.mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ success: false });
    expect((await goi(LUU)).status).toBe(429);
    chuaLam();
  });
  it("hợp lệ ⇒ ghi cho userId của PHIÊN; phản hồi không đệm", async () => {
    const r = await goi(LUU);
    expect([r.status, r.headers.get("cache-control")]).toEqual([200, "private, no-store"]);
    expect(M.luu.mock.calls[0]![0]).toBe("u1");
    expect(M.luu.mock.calls[0]![2].engine).toBeTruthy();
    await goi({ viec: "doc" });
    expect(M.doc).toHaveBeenCalledExactlyOnceWith("u1");
  });
  it("từ chối nghiệp vụ ⇒ 4xx có lời; lỗi máy chủ ⇒ 503, không nói «đã lưu», không để lọt tên/câu trả lời vào log", async () => {
    M.luu.mockResolvedValueOnce({ ok: false, ma: "LOP_KHONG_KHOP" });
    const r = await goi(LUU);
    expect([r.status, (await r.json()).ma]).toEqual([409, "LOP_KHONG_KHOP"]);
    M.luu.mockRejectedValueOnce(new Error("TEN-BI-MAT cau1=3"));
    const h = await goi(LUU);
    const than = await h.text();
    expect(h.status).toBe(503);
    expect(JSON.parse(than).ok).toBe(false);
    expect(than + JSON.stringify(loi.mock.calls)).not.toMatch(/TEN-BI-MAT|cau1/);
    expect(loi).toHaveBeenCalledTimes(1);
  });
});
