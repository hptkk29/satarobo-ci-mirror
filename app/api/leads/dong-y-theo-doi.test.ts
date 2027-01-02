// @vitest-environment node
/** [LDY] POST /api/leads: lead luôn được tạo; Meta CAPI / GA4 chỉ gửi theo lựa chọn cookie. Cơ sở dữ liệu và mạng đều giả. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({ cookie: null as string | null, tao: vi.fn(), meta: vi.fn(async (_: unknown) => {}), ga: vi.fn(async (_: unknown) => {}) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "user-agent": "vitest", ...(M.cookie ? { cookie: M.cookie } : {}) }) }));
vi.mock("@/lib/db", () => {
  const tx = { lead: { create: M.tao, findUnique: async () => null }, center: { findUnique: async () => null, findFirst: async () => null }, course: { findUnique: async () => null } };
  return { db: { ...tx, $transaction: async (f: (t: unknown) => unknown) => f(tx) } };
});
vi.mock("@/lib/tracking", () => ({ sendMetaCapi: M.meta, sendGa4Event: M.ga }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }));
vi.mock("@/lib/lead/dedup", () => ({ findRecentDuplicate: async () => null, logDuplicateAttempt: vi.fn() }));
vi.mock("@/lib/goc-gia-dinh/server/su-kien-may-chu", () => ({ henGhiSuKien: vi.fn() }));
vi.mock("@/lib/goc-gia-dinh/server/dong-y", () => ({ ghiDeNghiNangBacKhongXacMinh: vi.fn(), nangDoPhuHuynhLienHe: vi.fn() }));
vi.mock("@/lib/goc-gia-dinh/server/ke-thua-bac", () => ({ cotThuaKe: () => ({}), ghiVetThuaKe: vi.fn(), xetThuaKeBac: async () => ({ kieu: "KHONG" }) }));
vi.mock("@/lib/lead/auto-assign", () => ({ autoAssignNewLead: async () => {} }));
vi.mock("@/lib/lead/assign-lead", () => ({ chiaChoLead: async () => {} }));
vi.mock("@/lib/finance/hoa-don/ma-phu-huynh", () => ({ capMaChoLeadMoi: vi.fn() }));
vi.mock("@/lib/affiliate", () => ({ resolveAffiliateByCode: async () => null }));
vi.mock("@/lib/affiliate/nhan-referral", () => ({ chuanBiReferral: vi.fn(), ghiReferralChoLeadCu: vi.fn(), ghiReferralSauKhiTaoLead: vi.fn() }));
vi.mock("@/lib/affiliate/theo-doi-cong-khai", () => ({ docCoTheoDoi: async () => false }));
vi.mock("@/lib/affiliate/giu-cho-click", () => ({ nhaChoClick: vi.fn() }));
vi.mock("@/lib/lead/giao-lead-sale-gioi-thieu", () => ({ giaoLeadChoSaleGioiThieu: async () => false }));
vi.mock("@/lib/settings/service", () => ({ getSetting: async () => 5 }));
vi.mock("@/lib/nguon/noi-day", () => ({ chuanBiQuyNguon: async () => [{ bat: false }], ghiNguonDenSauChoLeadCu: vi.fn(), ghiQuyNguonLeadMoi: vi.fn() }));
vi.mock("@/lib/security/dong-deu-thoi-gian", () => ({ denNguongThoiGian: async () => {}, phuThuocThoiGianThat: () => ({ now: () => new Date() }) }));

import { NextRequest } from "next/server";
import { POST } from "./route";

const chon = (v: Record<string, boolean>) => `_ga=GA1.1.123.456; satarobo-consent=${encodeURIComponent(JSON.stringify({ necessary: true, ...v }))}`;
type Meta = { userData: { phone?: string; email?: string; fbp?: string } };
async function gui(cookie: string | null) {
  M.cookie = cookie;
  const body = { parentName: "Phụ huynh Thử", phone: "0900000001", email: "thu@example.test", source: "lien-he", eventId: "ev-thu-1", fbp: "fb.1.1.1", timeOnPage: 30, consentMarketing: true, dongYChinhSachBaoMat: true };
  const r = await POST(new NextRequest("http://localhost/api/leads", { method: "POST", body: JSON.stringify(body) }));
  expect(r.status).toBe(200);
  expect(M.tao).toHaveBeenCalledTimes(1); // lead luôn được tạo
  return { meta: M.meta.mock.calls.map((c) => c[0] as Meta), ga: M.ga.mock.calls.map((c) => c[0] as { clientId: string }) };
}

beforeEach(() => {
  vi.clearAllMocks();
  M.tao.mockResolvedValue({ id: "lead-1", centerId: null });
});

describe("[LDY]", () => {
  it.each([
    ["chưa chọn", null],
    ["từ chối", chon({ analytics: false, marketing: false })],
    ["cookie hỏng", "satarobo-consent=%7Bhong"],
  ])("[LDY-01] %s ⇒ lead vẫn tạo, không gửi Meta lẫn GA", async (_ten, c) => {
    expect(await gui(c)).toEqual({ meta: [], ga: [] });
  });
  it("[LDY-02] chỉ phân tích ⇒ chỉ GA, mã máy lấy từ `_ga`", async () => {
    const r = await gui(chon({ analytics: true, marketing: false }));
    expect(r.meta).toEqual([]);
    expect(r.ga.map((g) => g.clientId)).toEqual(["123.456"]);
  });
  it("[LDY-03] chỉ tiếp thị, cookie cũ không có lienHe ⇒ chỉ Meta, không SĐT/email", async () => {
    const r = await gui(chon({ analytics: false, marketing: true }));
    expect(r.ga).toEqual([]);
    expect(r.meta).toHaveLength(1);
    expect(r.meta[0]!.userData.phone).toBeUndefined();
    expect(r.meta[0]!.userData.email).toBeUndefined();
    expect(r.meta[0]!.userData.fbp).toBe("fb.1.1.1");
  });
  it("[LDY-04] tiếp thị có lienHe ⇒ Meta nhận SĐT/email (để mã hoá)", async () => {
    const r = await gui(chon({ analytics: false, marketing: true, lienHe: true }));
    expect(r.meta[0]!.userData.phone).toBeTruthy();
    expect(r.meta[0]!.userData.email).toBe("thu@example.test");
  });
  it("[LDY-05] có phân tích nhưng chưa có `_ga` ⇒ dùng eventId, không mượn fbp", async () => {
    const r = await gui(chon({ analytics: true, marketing: true }).replace("_ga=GA1.1.123.456; ", ""));
    expect(r.ga[0]!.clientId).toBe("ev-thu-1");
  });
});
