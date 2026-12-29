// @vitest-environment node
/**
 * [GGD-AFF-R] Đường đọc báo cáo link aff (`./aff.ts`) — giả lập `db` + client scope. Canh HAI tầng phạm vi Owner chốt 23/12/2026:
 *  - câu ĐẾM toàn hệ đi `db` trần nhưng KHÔNG chọn thông tin cá nhân nào;
 *  - danh sách TỪNG LEAD đi client đã `scopedDb` — không bao giờ `db` trần; tên phụ huynh chỉ khi có quyền.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  pham: "ALL" as "ALL" | string[],
  leadTrần: vi.fn(async (_a: unknown): Promise<unknown[]> => []),
  leadScope: vi.fn(async (_a: unknown): Promise<unknown[]> => []),
  taiSan: vi.fn(async (_a: unknown): Promise<unknown[]> => []),
  bam: vi.fn(async (_a: unknown): Promise<unknown[]> => []),
  doiTac: vi.fn(async (_a: unknown): Promise<unknown[]> => []),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    lead: { findMany: h.leadTrần },
    affiliateTrackingAsset: { findMany: h.taiSan },
    referralClick: { groupBy: h.bam },
    affiliate: { findMany: h.doiTac },
  },
}));
vi.mock("@/lib/db-scope", () => ({ getModelVisibleCenterIds: () => h.pham }));

import type { Actor } from "@/lib/auth/actor";
import { CHON_DEM_TOAN_HE, docBaoCaoAff } from "./aff";

const actor = { userId: "u1" } as unknown as Actor;
const sdb = { lead: { findMany: h.leadScope } } as never;
const conTrial = { status: "MOI", children: [] };
const ref = (partyId: string) => ({ affiliateReferrals: [{ partyId }] });

beforeEach(() => {
  vi.clearAllMocks();
  h.pham = ["cs1"];
  h.leadTrần.mockResolvedValue([]);
  h.leadScope.mockResolvedValue([]);
  h.taiSan.mockResolvedValue([]);
  h.bam.mockResolvedValue([]);
  h.doiTac.mockResolvedValue([]);
});

describe("[GGD-AFF-R-01] câu đếm toàn hệ", () => {
  it("`select` KHÔNG có id, tên, SĐT, email, địa chỉ, ghi chú — chỉ cột để đếm", async () => {
    await docBaoCaoAff({ actor, sdb, khoang: {}, xemTen: true });
    const sel = (h.leadTrần.mock.calls[0]![0] as { select: Record<string, unknown> }).select;
    expect(sel).toBe(CHON_DEM_TOAN_HE);
    for (const cam of ["id", "parentName", "phone", "email", "addressLine", "note", "zaloName", "facebookUrl"]) expect(sel, cam).not.toHaveProperty(cam);
    expect(Object.keys(sel).sort()).toEqual(["affiliateReferrals", "children", "convertedAt", "familyConsentStage", "familyGifts", "landingPage", "status"]);
  });

  it("lead chưa xoá, tạo ở một trong ba trang quà HOẶC đã nhận bộ quà; cùng lọc ngày với danh sách", async () => {
    await docBaoCaoAff({ actor, sdb, khoang: { tu: "2026-12-01", den: "2026-12-23" }, xemTen: false });
    const w1 = (h.leadTrần.mock.calls[0]![0] as { where: { deletedAt: unknown; AND: unknown[] } }).where;
    const w2 = (h.leadScope.mock.calls[0]![0] as { where: unknown }).where;
    expect(w1.deletedAt).toBeNull();
    expect(w1.AND[0]).toEqual({ OR: [{ familyGifts: { hasSome: ["disc", "suc-khoe", "tu-sach"] } }, { landingPage: { in: ["/disc", "/suc-khoe", "/tu-sach"] } }] });
    expect(w1.AND).toHaveLength(2); // + lọc ngày
    expect(w2).toEqual(w1);
  });

  it("lượt bấm chỉ của link trỏ vào ba trang quà; khoảng ngày theo ngày VN", async () => {
    h.taiSan.mockResolvedValue([{ id: "a1", landingPath: "/disc", partyId: "p1" }]);
    await docBaoCaoAff({ actor, sdb, khoang: { tu: "2026-12-01", den: "2026-12-01" }, xemTen: false });
    expect((h.taiSan.mock.calls[0]![0] as { where: { landingPath: { in: string[] } } }).where.landingPath.in).toEqual(["/disc", "/disc/", "/suc-khoe", "/suc-khoe/", "/tu-sach", "/tu-sach/"]);
    const w = (h.bam.mock.calls[0]![0] as { where: { assetId: unknown; occurredAt: { gte: Date; lte: Date } } }).where;
    expect(w.assetId).toEqual({ in: ["a1"] });
    expect(w.occurredAt.gte.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(w.occurredAt.lte.getTime()).toBeGreaterThan(new Date("2026-12-01T16:59:00Z").getTime());
    expect(w.occurredAt.lte.getTime()).toBeLessThan(new Date("2026-12-01T17:00:00Z").getTime());
  });

  it("không có link nào trỏ vào trang quà ⇒ không truy vấn lượt bấm", async () => {
    await docBaoCaoAff({ actor, sdb, khoang: {}, xemTen: false });
    expect(h.bam).not.toHaveBeenCalled();
  });
});

describe("[GGD-AFF-R-02] danh sách từng lead đi client đã scope", () => {
  it("danh sách lấy từ `sdb`, KHÔNG từ `db` trần; lead cơ sở khác (không có trong `sdb`) không hiện dù có trong số đếm toàn hệ", async () => {
    h.leadTrần.mockResolvedValue([
      { landingPage: "/disc", familyGifts: ["disc"], familyConsentStage: "TU_VAN", convertedAt: null, ...conTrial, ...ref("p1") },
      { landingPage: "/disc", familyGifts: [], familyConsentStage: "TAI_LIEU", convertedAt: null, ...conTrial, ...ref("p1") },
    ]);
    h.leadScope.mockResolvedValue([
      { id: "L-cs1", parentName: "Chị A", createdAt: new Date("2026-12-20T02:00:00Z"), lastInboundAt: null, landingPage: "/disc", familyGifts: ["disc"], familyConsentStage: "TU_VAN", convertedAt: null, ...conTrial, ...ref("p1") },
    ]);
    h.doiTac.mockResolvedValue([{ id: "p1", name: "Cô Lan", code: "VBRERFA8HK" }]);
    const kq = await docBaoCaoAff({ actor, sdb, khoang: {}, xemTen: true });
    expect(kq.trang.find((t) => t.nguon === "disc")!.tong).toMatchObject({ lead: 2, nhanQua: 1 });
    expect(kq.trang.find((t) => t.nguon === "disc")!.doiTac[0]).toMatchObject({ ten: "Cô Lan", ma: "VBRERFA8HK", lead: 2, nhanQua: 1, tuVan: 1 });
    expect(kq.lead.dong.map((l) => l.id)).toEqual(["L-cs1"]);
    expect(kq.lead.dong[0]).toMatchObject({ ten: "Chị A", doiTac: { ten: "Cô Lan", ma: "VBRERFA8HK" }, tuVan: true, trang: ["disc"], boQua: ["disc"] });
    expect(kq.lead.phamVi).toBe("GIOI_HAN");
  });

  it("không có quyền xem thông tin cá nhân ⇒ KHÔNG chọn `parentName`, tên trả null", async () => {
    h.leadScope.mockResolvedValue([{ id: "L1", createdAt: new Date(), lastInboundAt: null, landingPage: "/tu-sach", familyGifts: [], familyConsentStage: null, convertedAt: null, ...conTrial, affiliateReferrals: [] }]);
    const kq = await docBaoCaoAff({ actor, sdb, khoang: {}, xemTen: false });
    expect((h.leadScope.mock.calls[0]![0] as { select: { parentName: boolean } }).select.parentName).toBe(false);
    expect(kq.lead.dong[0]).toMatchObject({ ten: null, doiTac: null, trang: ["tu-sach"], boQua: [] });
  });

  it("Hội sở (tầm nhìn ALL) ⇒ phamVi TAT_CA", async () => {
    h.pham = "ALL";
    expect((await docBaoCaoAff({ actor, sdb, khoang: {}, xemTen: false })).lead.phamVi).toBe("TAT_CA");
  });
});
