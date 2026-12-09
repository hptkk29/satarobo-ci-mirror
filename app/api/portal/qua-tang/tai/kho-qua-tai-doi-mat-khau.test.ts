// @vitest-environment node
/**
 * [FA-W5-TAI] Route tải quà với PH còn bị buộc đổi mật khẩu (cờ V2 bật, DB `mustChangePassword = true`): chặn TRƯỚC `phucVu`/rate-limit/đọc kho.
 * Dùng cổng THẬT (`phai-doi-mat-khau` + `phien-mien-phi`), chỉ giả DB/phiên. Cờ V2 tắt ⇒ route chạy như cũ (không đọc DB).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  rateLimit: vi.fn(),
  hocSinh: vi.fn(),
  bo: vi.fn(),
  quyen: vi.fn(),
  phucVu: vi.fn(),
  userFind: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ auth: m.auth }));
// N1 (L5-D): docPhienMienPhi kiểm phiên còn SỐNG qua checkSessionLiveness (DB) — các ca ở đây không phải ca đó, nên coi là sống.
vi.mock("@/lib/auth/live-session", () => ({ checkSessionLiveness: async () => ({ live: true }) }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: m.userFind } } }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: m.hocSinh }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); }, redirect: () => { throw new Error("redirect"); } }));
vi.mock("@/lib/portal/kho-qua/quyen", () => ({
  CO_TINH_NANG_QUA: { disc: () => true, "suc-khoe": () => true, "tu-sach": () => true },
  boQuaTrongKho: m.bo,
  docQuyenKhoQua: m.quyen,
}));
vi.mock("@/lib/portal/kho-qua/tai", () => ({
  nguonTaiMon: (nguon: string, id: string) => (nguon === "tu-sach" && id === "robot-giay" ? { tep: ["robot-giay.pdf"], phucVu: m.phucVu } : null),
}));

import { GET } from "./[nguon]/[mon]/[tep]/route";

const goi = () => GET(new Request("http://localhost/x"), { params: Promise.resolve({ nguon: "tu-sach", mon: "robot-giay", tep: "robot-giay.pdf" }) });

beforeEach(() => {
  m.auth.mockReset().mockResolvedValue({ user: { id: "u-ph", role: "PARENT" } });
  m.rateLimit.mockReset().mockResolvedValue({ success: true });
  m.hocSinh.mockReset().mockResolvedValue(false);
  m.bo.mockReset().mockResolvedValue({ "tu-sach": { mon: [{ id: "robot-giay" }] } });
  m.quyen.mockReset().mockResolvedValue({ duocCap: ["tu-sach"], daXacMinhSdt: true });
  m.phucVu.mockReset().mockResolvedValue({ duLieu: new Uint8Array([37, 80, 68, 70]), contentType: "application/pdf", tenTai: "Robot giấy.pdf" });
  m.userFind.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllEnvs());

describe("[FA-W5-TAI] route tải quà × bắt đổi mật khẩu", () => {
  it("cờ bật + DB buộc đổi ⇒ 401, KHÔNG rate-limit, KHÔNG đọc kho/quyền, KHÔNG phucVu", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    m.userFind.mockResolvedValue({ mustChangePassword: true });
    expect((await goi()).status).toBe(401);
    expect(m.phucVu).not.toHaveBeenCalled();
    expect(m.rateLimit).not.toHaveBeenCalled();
    expect(m.bo).not.toHaveBeenCalled();
    expect(m.quyen).not.toHaveBeenCalled();
  });

  it("⚠️ fail-closed: cờ bật + không có bản ghi user ⇒ 401", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    m.userFind.mockResolvedValue(null);
    expect((await goi()).status).toBe(401);
    expect(m.phucVu).not.toHaveBeenCalled();
  });

  it("cờ bật + không bị buộc ⇒ 200 như cũ", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    m.userFind.mockResolvedValue({ mustChangePassword: false });
    expect((await goi()).status).toBe(200);
    expect(m.phucVu).toHaveBeenCalledTimes(1);
  });

  it("cờ TẮT ⇒ 0 truy vấn DB cho cổng, route chạy như cũ dù DB (giả) nói buộc đổi", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    m.userFind.mockResolvedValue({ mustChangePassword: true });
    expect((await goi()).status).toBe(200);
    expect(m.userFind).not.toHaveBeenCalled();
  });
});
