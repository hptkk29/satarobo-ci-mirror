// @vitest-environment jsdom
/** Màn «Cài đặt hồ sơ» sau khi vào bằng Google: cổng, phép ghi, và biểu mẫu. DB giả. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const M = vi.hoisted(() => ({ phien: vi.fn(), count: vi.fn(), updateMany: vi.fn(), audit: vi.fn(), lienHe: vi.fn(), ghi: vi.fn(), doan: [] as string[] }));
class Chuyen extends Error {}
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers({ origin: "https://satarobo.vn" }) }));
vi.mock("next/server", () => ({ after: (f: () => unknown) => void f() }));
vi.mock("@/lib/goc-gia-dinh/server/qua-tai-khoan", () => ({ ghiLienHeSauHoSo: M.lienHe }));
vi.mock("@/lib/goc-gia-dinh/server/su-kien-may-chu", () => ({ ghiSuKienMayChu: M.ghi }));
vi.mock("next/navigation", () => ({
  useSelectedLayoutSegments: () => M.doan,
  redirect: (d: string) => {
    throw new Chuyen(d);
  },
}));
vi.mock("@/lib/auth/live-session", () => ({ requireLiveSession: M.phien }));
vi.mock("@/lib/audit/log", () => ({ logUserAudit: M.audit }));
vi.mock("@/lib/db", () => ({ db: { user: { count: M.count }, $transaction: async (f: (tx: unknown) => unknown) => f({ user: { updateMany: M.updateMany } }) } }));

import { canHoanTatHoSoGoogle, dichSauHoSo } from "@/lib/auth/ho-so-google";
import { SangHoanTatHoSo, duongHoanTatKemDich } from "@/components/portal/sang-hoan-tat-ho-so";
import { hoanTatHoSoAction } from "./_actions";
import { HoanTatHoSoForm } from "./ho-so-form";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const DUNG = { hoTen: "  Nguyễn  Thị Lan ", soDienThoai: "0905 123 456" };
const bat = (b: boolean) => vi.stubEnv("PH_DANG_NHAP_GOOGLE_ENABLED", b ? "true" : "");

beforeEach(() => {
  bat(true);
  vi.stubEnv("AUTH_GOOGLE_ID", "id");
  vi.stubEnv("AUTH_GOOGLE_SECRET", "bi-mat");
  M.phien.mockReset().mockResolvedValue({ user: { id: "ph1", role: "PARENT", roles: ["PARENT"] } });
  M.count.mockReset().mockResolvedValue(1);
  M.updateMany.mockReset().mockResolvedValue({ count: 1 });
  M.audit.mockReset();
  M.lienHe.mockReset();
  M.ghi.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("[GG-HS-01] cổng", () => {
  it("chỉ chặn người có Google mà chưa có số nào; cờ TẮT ⇒ 0 truy vấn", async () => {
    expect(await canHoanTatHoSoGoogle("ph1")).toBe(true);
    expect(M.count).toHaveBeenCalledWith({ where: { id: "ph1", phone: null, contactPhone: null, accounts: { some: { provider: "google" } } } });
    M.count.mockResolvedValue(0);
    expect(await canHoanTatHoSoGoogle("ph1")).toBe(false);
    M.count.mockClear();
    bat(false);
    expect(await canHoanTatHoSoGoogle("ph1")).toBe(false);
    expect(M.count).not.toHaveBeenCalled();
  });
  it("🔴 Owner 29/12: layout chỉ chặn tài khoản ĐÃ có học viên; chưa có học viên ⇒ vào thẳng, chỉ mời thêm số", () => {
    const s = readFileSync(resolve(process.cwd(), "app/(portal)/portal/layout.tsx"), "utf8");
    const i = s.indexOf("if (thieuSoGoogle && (ctx?.children ?? []).length > 0) return <SangHoanTatHoSo duong={DUONG_HOAN_TAT_HO_SO} />;");
    expect(i).toBeGreaterThan(s.indexOf("await getPortalContext()"));
    expect(i).toBeGreaterThan(s.indexOf("if (!liveness.live) redirect"));
    expect(i).toBeLessThan(s.indexOf('ctx?.cheDo === "hoc-sinh"'));
    expect(s.match(/<SangHoanTatHoSo/g)).toHaveLength(1);
    expect(s).toContain("duongThemSo={thieuSoGoogle ? DUONG_HOAN_TAT_HO_SO : null}");
  });
});

describe("[GG-HS-02] phép ghi", () => {
  it("ghi `name` + `contactPhone` của CHÍNH người đăng nhập, 🔴 KHÔNG ghi `phone`; audit chỉ có tên trường", async () => {
    await expect(hoanTatHoSoAction(null, form({ ...DUNG, userId: "nguoi-khac" }))).rejects.toThrow(/^\/portal\/hoan-tat-ho-so\/xac-minh$/);
    const a = M.updateMany.mock.calls[0]![0];
    expect(a.data).toEqual({ name: "Nguyễn Thị Lan", contactPhone: "84905123456" });
    expect(a.where).toMatchObject({ id: "ph1", phone: null, contactPhone: null });
    expect(M.audit.mock.calls[0]![0].changedFields).toEqual(["name", "contactPhone"]);
    expect(JSON.stringify(M.audit.mock.calls)).not.toMatch(/905123456|Lan/);
  });
  it("hồ sơ đã đủ (gửi lần hai) ⇒ không đè, không audit", async () => {
    M.updateMany.mockResolvedValue({ count: 0 });
    await expect(hoanTatHoSoAction(null, form(DUNG))).rejects.toThrow(/^\/portal\/hoan-tat-ho-so\/xac-minh$/);
    expect(M.audit).not.toHaveBeenCalled();
  });
  it("đích quay về: trang trong /portal được giữ QUA bước xác minh; ngoài danh sách trắng ⇒ đường trần", async () => {
    await expect(hoanTatHoSoAction(null, form({ ...DUNG, callbackUrl: "/portal/qua-tang?tu=1" }))).rejects.toThrow(/^\/portal\/hoan-tat-ho-so\/xac-minh\?callbackUrl=%2Fportal%2Fqua-tang%3Ftu%3D1$/);
    for (const xau of ["https://ke-xau.example/portal", "//ke-xau.example/portal", "/admin", "/portal/../admin", "/portal/%2e%2e/admin", "/\\ke-xau.example", "javascript:alert(1)", "/portal/hoan-tat-ho-so?callbackUrl=/portal", ""]) {
      expect(dichSauHoSo(xau), xau).toBe("/portal");
      await expect(hoanTatHoSoAction(null, form({ ...DUNG, callbackUrl: xau })), xau).rejects.toThrow(/^\/portal\/hoan-tat-ho-so\/xac-minh$/);
    }
    expect(dichSauHoSo(["/portal/qua-tang"])).toBe("/portal");
  });
  it("vừa có số ⇒ ghi hồ sơ cho quà đã nhận trước đó; cờ V2 tắt / không phải lượt ghi ⇒ không", async () => {
    await expect(hoanTatHoSoAction(null, form(DUNG))).rejects.toThrow("/portal");
    expect(M.lienHe).not.toHaveBeenCalled();
    expect(M.ghi).not.toHaveBeenCalled();
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    await expect(hoanTatHoSoAction(null, form(DUNG))).rejects.toThrow("/portal");
    expect(M.ghi).toHaveBeenCalledExactlyOnceWith("profile_completed", "chung", null);
    expect(M.lienHe).toHaveBeenCalledExactlyOnceWith("ph1", { hoTen: "Nguyễn Thị Lan", soDienThoai: "84905123456" }, { cookieGioiThieu: null, origin: "https://satarobo.vn" });
    M.updateMany.mockResolvedValue({ count: 0 });
    await expect(hoanTatHoSoAction(null, form(DUNG))).rejects.toThrow("/portal");
    expect(M.lienHe).toHaveBeenCalledTimes(1);
  });
  it.each([
    ["phiên chết", null],
    ["nhân sự", { user: { id: "ns", role: "ADMIN", roles: ["ADMIN"] } }],
    ["phụ huynh kiêm giáo viên", { user: { id: "gv", role: "PARENT", roles: ["PARENT", "TEACHER"] } }],
  ])("🔴 %s ⇒ không ghi", async (_t, p) => {
    M.phien.mockResolvedValue(p);
    expect((await hoanTatHoSoAction(null, form(DUNG)))?.loi).toBeTruthy();
    expect(M.updateMany).not.toHaveBeenCalled();
  });
  it("🔴 cờ TẮT / SĐT sai / thiếu tên ⇒ báo đúng ô, không ghi", async () => {
    expect((await hoanTatHoSoAction(null, form({ ...DUNG, soDienThoai: "123" })))?.o).toBe("soDienThoai");
    expect((await hoanTatHoSoAction(null, form({ soDienThoai: DUNG.soDienThoai })))?.o).toBe("hoTen");
    bat(false);
    expect((await hoanTatHoSoAction(null, form(DUNG)))?.loi).toBeTruthy();
    expect(M.updateMany).not.toHaveBeenCalled();
  });
});

describe("[GG-HS-04] layout cổng đưa sang màn hồ sơ, giữ trang đang mở", () => {
  it("dựng đường theo cây route (bỏ route group); trang chủ cổng ⇒ đường trần", () => {
    expect(duongHoanTatKemDich("/portal/hoan-tat-ho-so", [], "?x=1")).toBe("/portal/hoan-tat-ho-so");
    const d = new URL(duongHoanTatKemDich("/portal/hoan-tat-ho-so", ["(nhom)", "qua-tang", "disc", "__PAGE__"], "?a=1&b=2"), "https://x.vn");
    expect(d.searchParams.get("callbackUrl")).toBe("/portal/qua-tang/disc?a=1&b=2");
    expect(dichSauHoSo(d.searchParams.get("callbackUrl"))).toBe("/portal/qua-tang/disc?a=1&b=2");
  });
  it("chuyển ngay khi lên màn, có link dự phòng", () => {
    const thay = vi.fn();
    vi.stubGlobal("location", { search: "", replace: thay });
    M.doan = ["qua-tang"];
    render(<SangHoanTatHoSo duong="/portal/hoan-tat-ho-so" />);
    expect(thay).toHaveBeenCalledWith("/portal/hoan-tat-ho-so?callbackUrl=%2Fportal%2Fqua-tang");
    expect(screen.getByRole("link").getAttribute("href")).toBe("/portal/hoan-tat-ho-so");
    vi.unstubAllGlobals();
  });
});

describe("[GG-HS-03] biểu mẫu", () => {
  it("tên điền sẵn sửa được, email khoá, SĐT bắt buộc; đăng xuất là thẻ <a> thường", () => {
    render(<HoanTatHoSoForm hoTen="Nguyễn Thị Lan" email="me@vi-du.vn" />);
    expect((screen.getByLabelText("Họ tên phụ huynh") as HTMLInputElement).value).toBe("Nguyễn Thị Lan");
    expect((screen.getByLabelText("Email") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText("Số điện thoại dùng Zalo") as HTMLInputElement).required).toBe(true);
    expect(screen.getByText("Đăng xuất").getAttribute("href")).toBe("/dang-xuat");
    expect(screen.getByText("Để sau").getAttribute("href")).toBe("/portal");
    expect(readFileSync(resolve(process.cwd(), "app/(auth)/portal/hoan-tat-ho-so/ho-so-form.tsx"), "utf8")).not.toContain('from "next/link"');
  });
});
