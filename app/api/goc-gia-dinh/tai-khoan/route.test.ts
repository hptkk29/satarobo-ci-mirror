// @vitest-environment node
/** [QTK-API-*] Cổng của `/api/goc-gia-dinh/tai-khoan` + tín hiệu trang (không DB). Hành vi trên DB thật: `tests/disc-db/goc-gia-dinh-qua-tai-khoan.test.ts`. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  tk: vi.fn(),
  cap: vi.fn(),
  lienHe: vi.fn(),
  moi: vi.fn(),
  gioiHan: vi.fn(),
  sau: vi.fn(),
  auth: vi.fn(),
  daCo: vi.fn(),
  the: vi.fn(),
  google: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", async (goc) => ({ ...(await goc<typeof import("next/server")>()), after: M.sau }));
vi.mock("@/lib/auth", () => ({ auth: M.auth }));
vi.mock("@/lib/auth/khoi-google-trang", () => ({ layNutGoogle: M.google }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: M.gioiHan }));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaDeMoiVaCapMoi: M.moi }));
vi.mock("@/lib/goc-gia-dinh/doc-the-qua", () => ({ theQuaDaNhan: M.the }));
vi.mock("@/lib/goc-gia-dinh/server/qua-tai-khoan-doc", () => ({ boQuaCuaTaiKhoan: M.daCo }));
vi.mock("@/lib/goc-gia-dinh/server/qua-tai-khoan", () => ({ taiKhoanNhanQua: M.tk, capQuaChoTaiKhoan: M.cap, ghiLienHeQua: M.lienHe }));

import { DUONG_DAN_API_QUA_TAI_KHOAN } from "@/lib/goc-gia-dinh/qua-tai-khoan-hop-dong";
import { docTaiKhoanTrang } from "@/lib/goc-gia-dinh/server/tai-khoan-trang";
import { POST } from "./route";

const CO = ["GOC_GIA_DINH_V2_ENABLED", "DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED"];
const goi = (than: unknown, h: Record<string, string> = {}) =>
  POST(
    new Request(`http://localhost${DUONG_DAN_API_QUA_TAI_KHOAN}`, {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...h },
      body: typeof than === "string" ? than : JSON.stringify(than),
    }),
  );
const NHAN = { viec: "nhan", loai: "disc" };
const chuaGhi = () => {
  expect(M.cap).not.toHaveBeenCalled();
  expect(M.sau).not.toHaveBeenCalled();
};

beforeEach(() => {
  for (const f of Object.values(M)) f.mockReset();
  for (const k of CO) vi.stubEnv(k, "true");
  M.gioiHan.mockResolvedValue({ success: true });
  M.tk.mockResolvedValue({ userId: "u1", hoTen: "A", soDienThoai: null });
  M.moi.mockResolvedValue({ phienBan: "1" });
  M.cap.mockResolvedValue(1);
  M.the.mockResolvedValue([]);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("[QTK-API-01] cổng", () => {
  it("cờ V2 tắt ⇒ 404 không thân, không đọc phiên, không truy vấn, không đếm tần suất — cả hai việc", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "");
    for (const than of [NHAN, { viec: "gan-the" }]) {
      const r = await goi(than);
      expect([r.status, await r.text()]).toEqual([404, ""]);
    }
    for (const f of [M.gioiHan, M.tk, M.moi]) expect(f).not.toHaveBeenCalled();
    chuaGhi();
  });
  it("cờ của bộ tắt / quản trị ngừng cấp mới ⇒ 404, không ghi", async () => {
    vi.stubEnv("DISC_ENABLED", "");
    expect((await goi(NHAN)).status).toBe(404);
    expect(M.tk).not.toHaveBeenCalled();
    vi.stubEnv("DISC_ENABLED", "true");
    M.moi.mockResolvedValue(null);
    expect((await goi(NHAN)).status).toBe(404);
    chuaGhi();
  });
  it.each([
    ["trang khác", NHAN, { "sec-fetch-site": "cross-site" }, 403],
    ["form text/plain", NHAN, { "content-type": "text/plain" }, 415],
    ["không phải JSON", "{", {}, 400],
    ["bộ lạ", { viec: "nhan", loai: "khac" }, {}, 400],
    ["việc lạ", { viec: "xoa" }, {}, 400],
    ["thân quá lớn", { ...NHAN, x: "a".repeat(2000) }, {}, 413],
  ])("%s ⇒ từ chối trước khi đọc phiên", async (_t, than, h, status) => {
    expect((await goi(than, h as Record<string, string>)).status).toBe(status);
    expect(M.tk).not.toHaveBeenCalled();
    chuaGhi();
  });
  it("quá tần suất theo IP hoặc theo tài khoản ⇒ 429, không ghi", async () => {
    M.gioiHan.mockResolvedValueOnce({ success: false });
    expect((await goi(NHAN)).status).toBe(429);
    M.gioiHan.mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ success: false });
    expect((await goi(NHAN)).status).toBe(429);
    chuaGhi();
  });
  it("không có tài khoản hợp lệ ⇒ 401; userId trong thân bị bỏ qua", async () => {
    M.tk.mockResolvedValueOnce(null);
    expect((await goi({ ...NHAN, userId: "nan-nhan" })).status).toBe(401);
    chuaGhi();
    const r = await goi({ ...NHAN, userId: "nan-nhan", soDienThoai: "0905123456" });
    expect([r.status, r.headers.get("cache-control"), r.headers.get("set-cookie")]).toEqual([200, "private, no-store", null]);
    expect(M.cap).toHaveBeenCalledExactlyOnceWith("u1", ["disc"], "ACCOUNT");
  });
  it("ghi quyền hỏng ⇒ 503, không nói «đã nhận», không ghi CRM; CRM chỉ chạy SAU phản hồi và chỉ khi vừa cấp mới", async () => {
    M.cap.mockRejectedValueOnce(new Error("db"));
    expect((await goi(NHAN)).status).toBe(503);
    expect(M.sau).not.toHaveBeenCalled();
    await goi(NHAN);
    expect(M.sau).toHaveBeenCalledTimes(1);
    expect(M.lienHe).not.toHaveBeenCalled();
    M.cap.mockResolvedValueOnce(0);
    await goi(NHAN);
    expect(M.sau).toHaveBeenCalledTimes(1);
  });
});

describe("[QTK-API-02] tín hiệu tài khoản cho trang", () => {
  it("cờ V2 tắt ⇒ null, không đọc phiên", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "");
    expect(await docTaiKhoanTrang()).toBeNull();
    expect(M.auth).not.toHaveBeenCalled();
  });
  it("khách: chỉ những lối đang mở; không lối nào ⇒ null", async () => {
    vi.stubEnv("PH_TU_DANG_KY_ENABLED", "false");
    M.auth.mockResolvedValue(null);
    M.google.mockResolvedValue({ kieu: "gui" });
    expect(await docTaiKhoanTrang()).toEqual({ kieu: "khach", google: { kieu: "gui" }, email: expect.any(Boolean) });
    expect(M.daCo).not.toHaveBeenCalled();
  });
  it("phụ huynh: bộ đã có + thẻ còn bộ chưa gắn; bộ mở bằng link không tính", async () => {
    M.auth.mockResolvedValue({ user: { id: "u1", role: "PARENT", roles: ["PARENT"] } });
    M.daCo.mockResolvedValue(["disc"]);
    M.the.mockResolvedValue([{ nguon: "disc", het: 1, tuLink: false }, { nguon: "tu-sach", het: 1, tuLink: true }]);
    expect(await docTaiKhoanTrang()).toEqual({ kieu: "phu-huynh", daCo: ["disc"], conThe: false });
    M.the.mockResolvedValue([{ nguon: "tu-sach", het: 1, tuLink: false }]);
    expect(await docTaiKhoanTrang()).toEqual({ kieu: "phu-huynh", daCo: ["disc"], conThe: true });
    // Bộ tắt cờ: route không gắn được ⇒ không được báo «còn thẻ» (nếu không, mọi lượt xem đều gọi route).
    vi.stubEnv("TU_SACH_ENABLED", "");
    expect(await docTaiKhoanTrang()).toEqual({ kieu: "phu-huynh", daCo: ["disc"], conThe: false });
  });
  it("nhân sự / kiêm nhiệm / lỗi ⇒ null (giữ phiếu như cũ)", async () => {
    M.auth.mockResolvedValue({ user: { id: "n", role: "PARENT", roles: ["PARENT", "TEACHER"] } });
    expect(await docTaiKhoanTrang()).toBeNull();
    expect(M.daCo).not.toHaveBeenCalled();
    M.auth.mockRejectedValue(new Error("x"));
    expect(await docTaiKhoanTrang()).toBeNull();
  });
});
