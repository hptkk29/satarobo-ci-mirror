// @vitest-environment node
/**
 * [KQ-LIST-V2-*] FLAG-AUDIT-0512 L1 — trang `/portal/qua-tang` khi cờ GGD V2 TẮT: chỉ hộp quà 3 công cụ như trước V2; KHÔNG dựng kho, KHÔNG nút «nhận quà»/«xác minh SĐT»,
 * KHÔNG đọc thẻ `sr_qua` / `User` / `Lead.familyGifts`. Chạy qua `@/lib/flags` + `kho-qua/quyen` THẬT (mock phiên/dữ liệu/component). Không DB, không mạng.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  hen: vi.fn(),
  ctx: vi.fn(),
  khuyenMai: vi.fn(),
  maCoSo: vi.fn(),
  dungKho: vi.fn(),
  theQua: vi.fn(),
  timUser: vi.fn(),
  timLead: vi.fn(),
  cauHinh: vi.fn(),
  timDaCap: vi.fn(),
  theDu: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Map([["host", "test.satarobo.vn"]]) }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NEXT_404"); }, redirect: () => { throw new Error("NEXT_REDIRECT"); } }));
vi.mock("@/lib/goc-gia-dinh/server/su-kien-may-chu", () => ({ henGhiSuKien: m.hen }));
vi.mock("@/lib/auth", () => ({ auth: m.auth }));
vi.mock("@/lib/portal/session", () => ({ getPortalContext: m.ctx }));
vi.mock("@/lib/portal/khuyen-mai-ph", () => ({ docKhuyenMaiChoPhuHuynh: m.khuyenMai, docMaCoSo: m.maCoSo }));
vi.mock("@/components/portal/qua-tang-page", () => ({ QuaTangPage: () => null }));
vi.mock("@/lib/portal/kho-qua/danh-sach", () => ({ dungKhoQua: m.dungKho }));
vi.mock("@/lib/db", () => ({ db: { user: { findFirst: m.timUser }, lead: { findMany: m.timLead }, familyGiftEntitlement: { findMany: m.timDaCap } } }));
vi.mock("@/lib/goc-gia-dinh/doc-the-qua", () => ({ boQuaDaNhan: () => m.theQua(), theQuaDaNhan: () => m.theDu() }));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaChoNguoiDaNhan: (n: string) => m.cauHinh(n) }));

import Page from "./page";

const CO = ["DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED", "GOC_GIA_DINH_V2_ENABLED"] as const;
const cu = Object.fromEntries(CO.map((k) => [k, process.env[k]]));
/** `Page()` trả phần tử `<QuaTangPage …/>` (chưa render): đọc props của nó. */
const propsCua = (el: unknown) => (el as { props: Record<string, unknown> }).props;
const DUNG_KHO = [{ nguon: "tu-sach", ten: "Bộ", moTa: "", duocCap: true, mon: [], duongNhan: null }];

beforeEach(() => {
  process.env.DISC_ENABLED = process.env.SUC_KHOE_ENABLED = process.env.TU_SACH_ENABLED = "true"; // PROD hiện tại
  delete process.env.GOC_GIA_DINH_V2_ENABLED;
  m.hen.mockReset();
  m.auth.mockReset().mockResolvedValue({ user: { id: "u-ph", role: "PARENT" } });
  m.ctx.mockReset().mockResolvedValue(null);
  m.maCoSo.mockReset().mockResolvedValue(null);
  m.khuyenMai.mockReset().mockResolvedValue([]);
  m.dungKho.mockReset().mockResolvedValue(DUNG_KHO);
  m.theQua.mockReset().mockResolvedValue(["tu-sach"]);
  m.timUser.mockReset().mockResolvedValue({ phone: "84905123456", phoneVerifiedAt: new Date("2026-12-01T00:00:00Z") });
  m.timLead.mockReset().mockResolvedValue([{ familyGifts: ["tu-sach"] }]);
  m.timDaCap.mockReset().mockResolvedValue([]);
  m.theDu.mockReset().mockResolvedValue([{ nguon: "tu-sach", het: 0, tuLink: false }]);
  m.cauHinh.mockReset().mockResolvedValue({ nguon: "tu-sach", ten: "Bộ", moTa: "", phienBan: "1", mon: [{ id: "robot-giay" }] });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  for (const k of CO) {
    if (cu[k] === undefined) delete process.env[k];
    else process.env[k] = cu[k];
  }
  vi.restoreAllMocks();
});

describe("[KQ-LIST-V2] trang kho quà theo cờ V2", () => {
  it.each([["vắng", undefined], ["false", "false"], ["TRUE (sai chữ hoa)", "TRUE"]])(
    "[KQ-LIST-V2-01] V2 %s ⇒ hộp quà 3 công cụ vẫn hiện (như trước V2), KHÔNG kho, KHÔNG link xác minh SĐT, KHÔNG đọc dữ liệu quà",
    async (_ten, v2) => {
      if (v2 !== undefined) process.env.GOC_GIA_DINH_V2_ENABLED = v2;
      const props = propsCua(await Page());
      expect((props.qua as unknown[]).length).toBe(3); // hộp quà 3 công cụ của main vẫn nguyên (không phá luồng đang sống)
      expect(props.kho).toBeUndefined();
      expect(props.duongXacMinh).toBeUndefined();
      expect(props.daXacMinhSdt).toBeUndefined();
      expect(m.dungKho).not.toHaveBeenCalled();
      expect(m.theQua).not.toHaveBeenCalled();
      expect(m.timUser).not.toHaveBeenCalled();
      expect(m.timLead).not.toHaveBeenCalled();
      expect(m.timDaCap).not.toHaveBeenCalled();
      expect(m.theDu).not.toHaveBeenCalled();
      expect(m.cauHinh).not.toHaveBeenCalled();
    },
  );
  it("[KQ-LIST-V2-02] V2 bật ⇒ kho được dựng và truyền xuống, kèm đường xác minh SĐT (hồi quy luồng ON)", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    const props = propsCua(await Page());
    expect(props.kho).toEqual(DUNG_KHO);
    expect(props.duongXacMinh).toBe("/portal/xac-minh-sdt?callbackUrl=%2Fportal%2Fqua-tang");
    expect(m.dungKho).toHaveBeenCalledTimes(1);
    expect(m.theQua).toHaveBeenCalledTimes(1);
    expect(props.ganThe).toBe(true); // thẻ phiếu SĐT trên máy chưa ghi vào tài khoản ⇒ gắn ngầm
    m.timDaCap.mockResolvedValue([{ giftSet: "tu-sach" }]);
    expect(propsCua(await Page()).ganThe).toBe(false);
  });
  it("[KQ-LIST-V2-03] chưa đăng nhập ⇒ /login; không phải PARENT ⇒ 404 (cả khi V2 bật) — không dựng gì", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    m.auth.mockResolvedValueOnce(null);
    await expect(Page()).rejects.toThrow("NEXT_REDIRECT");
    m.auth.mockResolvedValueOnce({ user: { id: "u-nv", role: "SALES_CSM" } });
    await expect(Page()).rejects.toThrow("NEXT_404");
    expect(m.dungKho).not.toHaveBeenCalled();
  });
  it("[KQ-LIST-V2-04] ba cờ tính năng tắt ⇒ 404 dù V2 bật (hộp quà tắt hẳn như trước)", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    for (const k of ["DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED"] as const) delete process.env[k];
    await expect(Page()).rejects.toThrow("NEXT_404");
  });
});

it("[GGD-CONG] cờ V2 bật ⇒ ghi «mở Cổng» một lần; cờ tắt ⇒ không", async () => {
  await Page();
  expect(m.hen).not.toHaveBeenCalled();
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  await Page();
  expect(m.hen.mock.calls).toEqual([["portal_entry", "chung"]]);
});
