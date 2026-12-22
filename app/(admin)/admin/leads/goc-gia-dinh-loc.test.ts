// [GGD-LOC] Danh sách lead × «Góc gia đình»: bộ lọc theo mức đồng ý / bộ quà, nhãn trên dòng, và cờ TẮT = y như trước.
//
// Chạy CHÍNH trang `/leads` với một kho lead giả. Kho giả áp `where` theo NGỮ NGHĨA SQL của NULL (`NOT IN` / `<>` loại dòng NULL),
// nên đổi bộ lọc sang phủ định là ca đối chứng «lead thường vẫn hiện» đỏ. Khoá lạ trong `where` ⇒ NÉM, không lặng lẽ bỏ qua.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement, ReactNode } from "react";

type Lead = Record<string, unknown> & { id: string; familyConsentStage: string | null; familyGifts: string[] };

const h = vi.hoisted(() => {
  const trangThai = { kho: [] as Record<string, unknown>[], quyen: new Set<string>(), findMany: [] as Record<string, unknown>[] };

  function khop(dong: Record<string, unknown>, where: Record<string, unknown>): boolean {
    return Object.entries(where).every(([khoa, dk]) => {
      if (khoa === "AND") return (dk as Record<string, unknown>[]).every((w) => khop(dong, w));
      if (khoa === "OR") return (dk as Record<string, unknown>[]).some((w) => khop(dong, w));
      const v = dong[khoa] ?? null;
      if (dk === null || typeof dk !== "object") return v === dk;
      const op = dk as Record<string, unknown>;
      if ("in" in op) return v !== null && (op.in as unknown[]).includes(v);
      if ("notIn" in op) return v !== null && !(op.notIn as unknown[]).includes(v);
      if ("not" in op) return v !== null && v !== op.not;
      if ("has" in op) return Array.isArray(v) && v.includes(op.has);
      throw new Error(`kho giả chưa hiểu điều kiện: ${khoa} ${JSON.stringify(dk)}`);
    });
  }

  const lead = {
    findMany: vi.fn(async (a: { where: Record<string, unknown>; select?: Record<string, unknown> }) => {
      trangThai.findMany.push(a as Record<string, unknown>);
      // Truy vấn «ghim phân bổ lại» có khoá riêng, không thuộc phép lọc đang kiểm.
      if (a.select && "phanBoLaiNguoiAt" in a.select) return [];
      return trangThai.kho.filter((d) => khop(d, a.where));
    }),
    count: vi.fn(async (a: { where: Record<string, unknown> }) => trangThai.kho.filter((d) => khop(d, a.where)).length),
  };
  const rong = { findMany: vi.fn(async () => []) };
  return { trangThai, sdb: { lead, leadSourceGroup: rong, center: rong, user: rong } };
});

vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => ({ user: { id: "u1" } })) }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: vi.fn(async () => ({ userId: "u1" })) }));
vi.mock("@/lib/db-scope", () => ({ scopedDb: () => h.sdb }));
vi.mock("@/lib/auth/check-permission", () => ({
  checkPermission: vi.fn(async (a: string) => h.trangThai.quyen.has(a)),
  checkPermissionDetail: vi.fn(async () => ({ allowed: true, fieldMask: [] })),
  canViewLeadPii: vi.fn(async () => true),
}));
vi.mock("@/lib/lead/tim-lead-db", () => ({ timIdLead: vi.fn(async () => null) }));
vi.mock("@/lib/enrollment-flow", () => ({ getNonEnrollableCenterIds: vi.fn(async () => []) }));
vi.mock("@/lib/export/quyen-xuat", () => ({ duocXuatCuaPhienHienTai: vi.fn(async () => false) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(() => { throw new Error("REDIRECT"); }) }));
vi.mock("./_components/leads-table", () => ({ LeadsTable: function LeadsTable() { return null; } }));
vi.mock("./_components/leads-kanban", () => ({ LeadsKanban: function LeadsKanban() { return null; } }));
vi.mock("./_components/refresh-button", () => ({ LeadsRefreshButton: () => null }));

import LeadsPage from "./page";

const lead = (id: string, familyConsentStage: string | null, familyGifts: string[] = []): Lead => ({
  id, familyConsentStage, familyGifts, familyConsultConsentAt: null, deletedAt: null, status: "MOI", assignedToId: "u1", createdById: null,
  parentName: `PH ${id}`, phone: "0900000000", email: null, childName: null, childAge: null, source: "web", note: null,
  utmSource: null, utmMedium: null, utmCampaign: null, eventId: null, landingPage: null, referrer: null, ipAddress: null, userAgent: null,
  consentMarketing: false, createdAt: new Date("2026-11-01"), lastInboundAt: null, inboundCount: 1, isSharedWithTeam: false,
  center: null, course: null, assignedTo: null, attribution: null, tasks: [], children: [],
});

/** Tìm phần tử React theo tên component trong cây trang trả về (không cần dựng DOM). */
function timPhanTu(nut: ReactNode, ten: string): ReactElement<Record<string, unknown>> | null {
  if (Array.isArray(nut)) {
    for (const n of nut) {
      const kq = timPhanTu(n, ten);
      if (kq) return kq;
    }
    return null;
  }
  if (!nut || typeof nut !== "object" || !("props" in nut)) return null;
  const el = nut as ReactElement<Record<string, unknown>>;
  if (typeof el.type === "function" && el.type.name === ten) return el;
  return timPhanTu(el.props.children as ReactNode, ten);
}

type Dong = { id: string; gocGiaDinh: { nguon: string[]; trialLead: boolean; canhBaoKhongMoiHoc: boolean } | null };

async function moTrang(sp: Record<string, string> = {}) {
  const cay = await LeadsPage({ searchParams: Promise.resolve(sp) });
  const kanban = sp.view === "kanban";
  const bang = timPhanTu(cay, kanban ? "LeadsKanban" : "LeadsTable")!;
  const dong = bang.props.leads as Dong[];
  return { cay, dong, ids: dong.map((d) => d.id) };
}

const TAT_CA = ["thuong", "thuong-co-qua", "tai-lieu", "nhan-tin", "tu-van"];

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
  h.trangThai.findMany.length = 0;
  h.trangThai.quyen = new Set(["leads:view-all"]);
  h.trangThai.kho = [
    lead("thuong", null),
    lead("thuong-co-qua", null, ["suc-khoe"]),
    lead("tai-lieu", "TAI_LIEU", ["disc"]),
    lead("nhan-tin", "NHAN_TIN", ["tu-sach", "disc"]),
    lead("tu-van", "TU_VAN", ["tu-sach"]),
  ];
});

describe("[GGD-LOC-01] bộ lọc", () => {
  it("đối chứng dương: KHÔNG lọc ⇒ lead thường (NULL) vẫn hiện cùng mọi lead khác", async () => {
    const { ids } = await moTrang();
    expect(ids).toEqual(TAT_CA);
  });

  it.each([
    ["TAI_LIEU", ["tai-lieu"]],
    ["NHAN_TIN", ["nhan-tin"]],
    ["TU_VAN", ["tu-van"]],
  ])("lọc mức đồng ý %s", async (dongY, mong) => {
    expect((await moTrang({ dongY })).ids).toEqual(mong);
  });

  it("lọc theo bộ quà đã cấp", async () => {
    expect((await moTrang({ boQua: "disc" })).ids).toEqual(["tai-lieu", "nhan-tin"]);
    expect((await moTrang({ boQua: "suc-khoe" })).ids).toEqual(["thuong-co-qua"]);
  });

  it("hai bộ lọc cùng lúc là phép VÀ", async () => {
    expect((await moTrang({ dongY: "NHAN_TIN", boQua: "disc" })).ids).toEqual(["nhan-tin"]);
    expect((await moTrang({ dongY: "TU_VAN", boQua: "disc" })).ids).toEqual([]);
  });

  it("giá trị lạ trên URL ⇒ không lọc", async () => {
    expect((await moTrang({ dongY: "KHAC", boQua: "x" })).ids).toEqual(TAT_CA);
  });

  it("kanban lọc cùng một phép", async () => {
    expect((await moTrang({ view: "kanban", boQua: "disc" })).ids).toEqual(["tai-lieu", "nhan-tin"]);
  });

  it("người chỉ xem lead của mình: bộ lọc KHÔNG thay mệnh đề sở hữu", async () => {
    h.trangThai.quyen = new Set(["leads:view-own"]);
    h.trangThai.kho.push({ ...lead("cua-nguoi-khac", "TAI_LIEU", ["disc"]), assignedToId: "u2" });
    expect((await moTrang({ boQua: "disc" })).ids).toEqual(["tai-lieu", "nhan-tin"]);
  });

  it("thiếu cả hai quyền xem lead ⇒ bị đá, không truy vấn", async () => {
    h.trangThai.quyen = new Set();
    await expect(moTrang({ boQua: "disc" })).rejects.toThrow("REDIRECT");
    expect(h.trangThai.findMany).toHaveLength(0);
  });
});

describe("[GGD-LOC-02] nhãn trên dòng", () => {
  it("lead thường không có khối; lead dính quà có nguồn + cảnh báo đúng mức", async () => {
    const { dong } = await moTrang();
    const theo = new Map(dong.map((d) => [d.id, d.gocGiaDinh]));
    expect(theo.get("thuong")).toBeNull();
    expect(theo.get("thuong-co-qua")).toMatchObject({ nguon: ["suc-khoe"], canhBaoKhongMoiHoc: false });
    expect(theo.get("tai-lieu")).toMatchObject({ nguon: ["disc"], canhBaoKhongMoiHoc: true });
    expect(theo.get("tu-van")).toMatchObject({ canhBaoKhongMoiHoc: false });
  });

  it("trial lead đọc từ dữ liệu học thử của bé", async () => {
    h.trangThai.kho[2]!.children = [{ trialStatus: "ATTENDED", trialEnrollments: [], trialHistory: [] }];
    const { dong } = await moTrang();
    expect(dong.find((d) => d.id === "tai-lieu")!.gocGiaDinh!.trialLead).toBe(true);
    expect(dong.find((d) => d.id === "tu-van")!.gocGiaDinh!.trialLead).toBe(false);
  });
});

describe("[GGD-LOC-03] cờ V2 TẮT ⇒ y như trước", () => {
  beforeEach(() => vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false"));

  it("tham số trên URL bị bỏ qua, không ô lọc; nhãn cảnh báo CHỈ còn ở lead chưa đồng ý (cổng chặn đi theo dữ liệu)", async () => {
    const { ids, dong, cay } = await moTrang({ dongY: "TAI_LIEU", boQua: "disc" });
    expect(ids).toEqual(TAT_CA);
    expect(timPhanTu(cay, "FilterBar")!.props.gocGiaDinhBat).toBe(false);
    // Lead thường (kể cả đã có quà mà bậc NULL) và lead đồng ý tư vấn: không nhãn nào, y như trước.
    expect(dong.filter((d) => d.gocGiaDinh !== null).map((d) => d.id)).toEqual(["tai-lieu", "nhan-tin"]);
    expect(dong.filter((d) => d.gocGiaDinh !== null).every((d) => d.gocGiaDinh!.canhBaoKhongMoiHoc)).toBe(true);
  });

  it("không truy vấn nào của trang nhắc tới cột Góc gia đình hay hỏi thêm dấu vết học thử", async () => {
    await moTrang({ dongY: "TAI_LIEU", boQua: "disc" });
    const chu = JSON.stringify(h.trangThai.findMany);
    expect(chu).not.toContain("familyConsentStage");
    expect(chu).not.toContain("familyGifts");
    expect(chu).not.toContain("trialEnrollments");
  });
});
