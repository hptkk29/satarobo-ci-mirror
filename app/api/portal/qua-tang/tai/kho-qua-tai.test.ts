// @vitest-environment node
/**
 * [KQ-TAI-*] Route tải DUY NHẤT của kho quà Cổng PH (HF6 W5). Phiên, quyền, registry tải được giả.
 *   [KQ-TAI-01] nguồn lạ / cờ tắt ⇒ 404 TRƯỚC khi chạm phiên
 *   [KQ-TAI-02] chưa đăng nhập / không PARENT ⇒ 401; chế độ học sinh ⇒ 404
 *   [KQ-TAI-03] món không có nguồn tải / tên tệp ngoài whitelist / sai khuôn ⇒ 404, KHÔNG gọi phucVu
 *   [KQ-TAI-04] món bị quản trị gỡ ⇒ 404; không có quyền bộ ⇒ 404 (cùng mã — không oracle), KHÔNG gọi phucVu
 *   [KQ-TAI-05] đủ điều kiện ⇒ 200 attachment + private no-store + nosniff; nhánh chuyển hướng ⇒ 302 chỉ tới https
 *   [KQ-TAI-06] quá lượt ⇒ 429; phucVu ném ⇒ 503
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  rateLimit: vi.fn(),
  hocSinh: vi.fn(),
  bo: vi.fn(),
  quyen: vi.fn(),
  phucVu: vi.fn(),
  co: { disc: true, "suc-khoe": true, "tu-sach": true } as Record<string, boolean>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ auth: m.auth }));
// N1 (L5-D): docPhienMienPhi kiểm phiên còn SỐNG qua checkSessionLiveness (DB) — các ca ở đây không phải ca đó, nên coi là sống.
vi.mock("@/lib/auth/live-session", () => ({ checkSessionLiveness: async () => ({ live: true }) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: m.hocSinh }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); }, redirect: () => { throw new Error("redirect"); } }));
vi.mock("@/lib/portal/kho-qua/quyen", () => ({
  CO_TINH_NANG_QUA: { disc: () => m.co.disc, "suc-khoe": () => m.co["suc-khoe"], "tu-sach": () => m.co["tu-sach"] },
  boQuaTrongKho: m.bo,
  docQuyenKhoQua: m.quyen,
}));
vi.mock("@/lib/portal/kho-qua/tai", () => ({
  nguonTaiMon: (nguon: string, id: string) => (nguon === "tu-sach" && id === "robot-giay" ? { tep: ["robot-giay.pdf"], phucVu: m.phucVu } : null),
}));

import { GET } from "./[nguon]/[mon]/[tep]/route";

const goi = (nguon: string, mon: string, tep: string) => GET(new Request("http://localhost/x"), { params: Promise.resolve({ nguon, mon, tep }) });
const BO = { "tu-sach": { mon: [{ id: "robot-giay" }] } };

beforeEach(() => {
  m.co.disc = m.co["suc-khoe"] = m.co["tu-sach"] = true;
  m.auth.mockReset().mockResolvedValue({ user: { id: "u-ph", role: "PARENT" } });
  m.rateLimit.mockReset().mockResolvedValue({ success: true });
  m.hocSinh.mockReset().mockResolvedValue(false);
  m.bo.mockReset().mockResolvedValue(BO);
  m.quyen.mockReset().mockResolvedValue({ duocCap: ["tu-sach"], daXacMinhSdt: true });
  m.phucVu.mockReset().mockResolvedValue({ duLieu: new Uint8Array([37, 80, 68, 70]), contentType: "application/pdf", tenTai: "Robot giấy.pdf" });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("[KQ-TAI] route tải kho quà", () => {
  it("[KQ-TAI-01] nguồn lạ / cờ tắt ⇒ 404 trước khi chạm phiên", async () => {
    expect((await goi("xyz", "robot-giay", "robot-giay.pdf")).status).toBe(404);
    m.co["tu-sach"] = false;
    expect((await goi("tu-sach", "robot-giay", "robot-giay.pdf")).status).toBe(404);
    expect(m.auth).not.toHaveBeenCalled();
  });

  it("[KQ-TAI-02] chưa đăng nhập / không phải PARENT ⇒ 401; chế độ học sinh ⇒ 404", async () => {
    m.auth.mockResolvedValueOnce(null);
    expect((await goi("tu-sach", "robot-giay", "robot-giay.pdf")).status).toBe(401);
    m.auth.mockResolvedValueOnce({ user: { id: "u-nv", role: "SALES_CSM" } });
    expect((await goi("tu-sach", "robot-giay", "robot-giay.pdf")).status).toBe(401);
    m.hocSinh.mockResolvedValueOnce(true);
    expect((await goi("tu-sach", "robot-giay", "robot-giay.pdf")).status).toBe(404);
    expect(m.phucVu).not.toHaveBeenCalled();
  });

  it("[KQ-TAI-03] không có nguồn tải / tệp ngoài whitelist / sai khuôn ⇒ 404, không gọi phucVu", async () => {
    expect((await goi("tu-sach", "30-thu-thach", "a.pdf")).status).toBe(404);
    expect((await goi("tu-sach", "robot-giay", "khac.pdf")).status).toBe(404);
    expect((await goi("tu-sach", "robot-giay", "../robot-giay.pdf")).status).toBe(404);
    expect(m.phucVu).not.toHaveBeenCalled();
  });

  it("[KQ-TAI-04] món bị gỡ / không có quyền bộ ⇒ 404, không gọi phucVu", async () => {
    m.bo.mockResolvedValueOnce({});
    expect((await goi("tu-sach", "robot-giay", "robot-giay.pdf")).status).toBe(404);
    m.quyen.mockResolvedValueOnce({ duocCap: ["disc"], daXacMinhSdt: false });
    expect((await goi("tu-sach", "robot-giay", "robot-giay.pdf")).status).toBe(404);
    expect(m.phucVu).not.toHaveBeenCalled();
    expect(m.quyen).toHaveBeenCalledWith("u-ph", BO);
  });

  it("[KQ-TAI-05] đủ điều kiện ⇒ 200 attachment, private no-store, nosniff", async () => {
    const r = await goi("tu-sach", "robot-giay", "robot-giay.pdf");
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.headers.get("content-type")).toBe("application/pdf");
    expect(r.headers.get("content-disposition")).toContain('attachment; filename="Robot-giay.pdf"');
    expect(m.phucVu).toHaveBeenCalledWith("robot-giay.pdf");
  });

  it("[KQ-TAI-05] chuyển hướng: https ⇒ 302; http/javascript ⇒ 404", async () => {
    m.phucVu.mockResolvedValueOnce({ loai: "chuyen-huong", url: "https://r2.example.com/x.pdf?sig=1" });
    const r = await goi("tu-sach", "robot-giay", "robot-giay.pdf");
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("https://r2.example.com/x.pdf?sig=1");
    m.phucVu.mockResolvedValueOnce({ loai: "chuyen-huong", url: "javascript:alert(1)" });
    expect((await goi("tu-sach", "robot-giay", "robot-giay.pdf")).status).toBe(404);
  });

  it("[KQ-TAI-06] quá lượt ⇒ 429; phucVu ném ⇒ 503; phucVu null ⇒ 404", async () => {
    m.rateLimit.mockResolvedValueOnce({ success: false });
    expect((await goi("tu-sach", "robot-giay", "robot-giay.pdf")).status).toBe(429);
    m.phucVu.mockRejectedValueOnce(new Error("r2"));
    expect((await goi("tu-sach", "robot-giay", "robot-giay.pdf")).status).toBe(503);
    m.phucVu.mockResolvedValueOnce(null);
    expect((await goi("tu-sach", "robot-giay", "robot-giay.pdf")).status).toBe(404);
  });
});
