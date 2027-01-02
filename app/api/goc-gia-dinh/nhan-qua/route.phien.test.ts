// @vitest-environment node
/**
 * [GGD-RT-PHIEN] P0-04 (02/12/2026): phiếu nhận quà của MỌI nguồn đặt phiên NHẬN QUYỀN LỢI `sr_ggd_ql` (để công cụ khác không hỏi lại SĐT);
 * `sr_disc_tt` (tiến trình DISC) + bước `BAT_DAU` CHỈ cho nguồn `disc` như cũ; ô bẫy / lỗi không đặt phiên.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoQua, NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

const m = vi.hoisted(() => ({ rateLimit: vi.fn(), taoLead: vi.fn(), boQua: vi.fn(), cauHinh: vi.fn(), buoc: vi.fn() }));
vi.mock("@/lib/settings/service", () => ({ getSetting: m.cauHinh }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/cong-thong-tin/tao-lead", () => ({ taoLeadTuCong: m.taoLead }));
vi.mock("@/lib/goc-gia-dinh/qua/catalog", () => ({ boQuaDangBat: m.boQua }));
vi.mock("@/lib/security/dong-deu-thoi-gian", () => ({ phuThuocThoiGianThat: () => ({ now: () => new Date() }), denNguongThoiGian: async () => true }));
vi.mock("@/lib/disc/tien-trinh/server", async () => {
  const { kyPhien, TEN_COOKIE, tuyChonCookie } = await import("@/lib/disc/tien-trinh/phien");
  return {
    datCookiePhien: (res: { cookies: { set: (a: string, b: string, c: unknown) => unknown } }, loai: "tt" | "hs", ma: string, now: Date) =>
      res.cookies.set(TEN_COOKIE[loai], kyPhien(loai, ma, { bayGio: now, khoa: process.env.NEXTAUTH_SECRET! }), tuyChonCookie(loai, false)),
    ghiBuocHanhTrinh: m.buoc,
  };
});

import { docPhien } from "@/lib/disc/tien-trinh/phien";
import { POST } from "./route";

const KHOA = "q".repeat(48);
const bo = (nguon: NguonQua): BoQua => ({ nguon, ten: "Bộ thử", moTa: "x", phienBan: "7", mon: [{ id: "a", ten: "A", moTa: "a", loai: "xem", quyMo: "1 trang", bat: true }] });
const phieu = (nguon: NguonQua, them: Record<string, unknown> = {}) => ({ nguon, soDienThoai: "0900 000 123", dongY: { xuLy: true, nhanTin: false, tuVan: false }, ...them });
const req = (body: unknown) =>
  new Request("http://localhost/api/goc-gia-dinh/nhan-qua", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
  });
const leadTrong = (r: Response, loai: "tt" | "ql") => {
  const ten = loai === "tt" ? "sr_disc_tt" : "sr_ggd_ql";
  const sc = r.headers.get("set-cookie") ?? "";
  if (!sc.includes(`${ten}=`)) return null;
  return docPhien(loai, decodeURIComponent(sc.split(`${ten}=`)[1]!.split(";")[0]!), { bayGio: new Date(), khoa: KHOA });
};

const env0 = { ...process.env };
beforeEach(() => {
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  process.env.DISC_MOI_ENABLED = "true";
  process.env.TU_SACH_ENABLED = "true";
  process.env.SUC_KHOE_ENABLED = "true";
  process.env.DISC_ENABLED = "true";
  process.env.NEXTAUTH_SECRET = KHOA;
  m.rateLimit.mockReset().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.taoLead.mockReset().mockResolvedValue({ leadId: "lead_1", laLeadMoi: true });
  m.boQua.mockReset().mockImplementation(bo);
  m.cauHinh.mockReset().mockResolvedValue({});
  m.buoc.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  process.env = { ...env0 };
});

describe("[GGD-RT-PHIEN]", () => {
  it.each(["suc-khoe", "tu-sach"] as const)("%s ⇒ đặt sr_ggd_ql cho đúng lead; KHÔNG sr_disc_tt, KHÔNG bước hành trình DISC", async (nguon) => {
    const r = await POST(req(phieu(nguon)));
    expect(r.status).toBe(200);
    expect(leadTrong(r, "ql")).toBe("lead_1");
    expect(leadTrong(r, "tt")).toBeNull();
    expect(r.headers.get("set-cookie")).not.toContain("sr_disc_tt=");
    expect(m.buoc).not.toHaveBeenCalled();
  });

  it("[W15-S3] disc + cờ DISC MỚI TẮT (V2 bật) ⇒ nhận quà bình thường + sr_ggd_ql, nhưng KHÔNG sr_disc_tt, KHÔNG bước hành trình DISC", async () => {
    delete process.env.DISC_MOI_ENABLED;
    const r = await POST(req(phieu("disc")));
    expect(r.status).toBe(200);
    expect(leadTrong(r, "ql")).toBe("lead_1");
    expect(leadTrong(r, "tt")).toBeNull();
    expect(r.headers.get("set-cookie")).not.toContain("sr_disc_tt=");
    expect(m.buoc).not.toHaveBeenCalled();
  });

  it("disc ⇒ sr_disc_tt + BAT_DAU (như trước) và cả sr_ggd_ql", async () => {
    const r = await POST(req(phieu("disc")));
    expect(leadTrong(r, "tt")).toBe("lead_1");
    expect(leadTrong(r, "ql")).toBe("lead_1");
    expect(m.buoc).toHaveBeenCalledWith("lead_1", "BAT_DAU");
  });

  it("ô bẫy ⇒ không lead, không phiên", async () => {
    const r = await POST(req(phieu("tu-sach", { bay: "x" })));
    expect(r.status).toBe(200);
    expect(m.taoLead).not.toHaveBeenCalled();
    expect(leadTrong(r, "ql")).toBeNull();
    expect(leadTrong(r, "tt")).toBeNull();
  });

  it("tạo lead lỗi ⇒ 503, không phiên", async () => {
    m.taoLead.mockRejectedValueOnce(new Error("db"));
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await POST(req(phieu("suc-khoe")));
    im.mockRestore();
    expect(r.status).toBe(503);
    expect(leadTrong(r, "ql")).toBeNull();
  });
});
