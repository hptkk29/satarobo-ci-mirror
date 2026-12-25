import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * [FA-L51-CD] L5-1 — đường TIỀN «chuyển đổi đơn» KHÔNG bị chặn khi SĐT thuộc tài khoản gia đình CHƯA xác minh:
 * vẫn ghi danh, KHÔNG tạo User, học viên `parentUserId = null`, kết quả mang `canhBao` (mã cố định). Không ném.
 */
const m = vi.hoisted(() => ({
  nhatKy: [] as string[],
  audit: [] as { action: string; newValues: Record<string, unknown> }[],
  fa: false,
  faLoi: false,
  cccdPh: null as string | null,
  conLead: null as { id: string; nationalId: string | null } | null,
  userCreate: vi.fn(async (_a: unknown) => ({ id: "u-moi" })),
  studentCreate: vi.fn(async (_a: { data: Record<string, unknown> }) => ({ id: "hv1" })),
  studentUpdateMany: vi.fn(async (_a: unknown) => ({ count: 1 })),
  enrollmentCreate: vi.fn(async (_a: unknown) => ({ id: "gd1" })),
  timCu: vi.fn(async (_a: { parentUserId: string }, _tx: unknown): Promise<string | null> => null),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: async (a: { action: string; newValues: Record<string, unknown> }) => void m.audit.push(a) }));
vi.mock("@/lib/codegen", () => ({ genStudentCodeV2ChoCoSo: async () => "HV001" }));
vi.mock("@/lib/crm/dedupe", () => ({ findExistingStudent: (a: { parentUserId: string }, tx: unknown) => m.timCu(a, tx) }));
vi.mock("@/lib/enrollments/ghi-danh-cu-trong-lop", () => ({
  cauChanGhiDanhCu: () => null,
  goGhiDanhCuDaKetThuc: async () => {},
  SELECT_GHI_DANH_CU: {},
  whereGhiDanhCu: () => ({}),
  xetGhiDanhCu: () => ({ loai: "KHONG_CO" }),
}));
vi.mock("@/lib/finance/gan-khoan-sau-chuyen-doi", () => ({ ganKhoanSauChuyenDoi: async () => ({}) }));
vi.mock("@/lib/students/dong-bo-lead-db", () => ({ dongBoTuHocVien: async () => {} }));
vi.mock("@/lib/students/dong-bo-lead", () => ({ CHON_CON_HOC_VIEN: {}, CHON_PH_HOC_VIEN: {} }));
vi.mock("@/lib/orders/hoc-vuot-chuyen-doi", () => ({ duyetYeuCauHocVuot: async () => ({ ok: true, soDongBu: 0 }), taoYeuCauHocVuot: async () => ({ id: "yc" }) }));
vi.mock("@/lib/parents/dau-fa", async () => {
  const that = await vi.importActual<typeof import("@/lib/parents/dau-fa")>("@/lib/parents/dau-fa");
  const kiem = async () => {
    m.nhatKy.push("kiem");
    if (m.faLoi) throw new Error("db");
    return m.fa;
  };
  return { ...that, ghiVetChanFa: () => {}, tkFaChuaXacMinhSdtTheoId: kiem, tkFaChuaXacMinhSdtTheoSdt: kiem };
});
vi.mock("@/lib/db", () => {
  const tx = {
    user: {
      create: (a: unknown) => (m.nhatKy.push("ghi:user"), m.userCreate(a)),
    },
    student: {
      findUnique: async () => null,
      update: async () => ({}),
      updateMany: (a: unknown) => (m.nhatKy.push("ghi:updateMany"), m.studentUpdateMany(a)),
      create: (a: { data: Record<string, unknown> }) => (m.nhatKy.push("ghi:student"), m.studentCreate(a)),
    },
    leadChild: { findFirst: async () => m.conLead },
    lead: { findUnique: async () => ({ parentNationalId: m.cccdPh }) },
    order: { findUnique: async () => ({ customerCccd: m.cccdPh }) },
    enrollment: { findFirst: async () => null, create: (a: unknown) => (m.nhatKy.push("ghi:enrollment"), m.enrollmentCreate(a)) },
    orderItem: { update: async () => ({}) },
    studentConsent: { findUnique: async () => null, upsert: async () => ({}) },
  };
  return { db: { $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx) } };
});

import { ghiChuyenDoi } from "./chuyen-doi-ghi";

const goi = (parentUserIdCu: string | null, doi: { leadId?: string; leadChildId?: string } = {}) =>
  ghiChuyenDoi({
    duLieu: { centerId: "c1", leadId: doi.leadId ?? null, saleId: null, orderId: "o1", maDon: "DH1", phuHuynh: { ten: "PH", email: null } } as never,
    keHoach: [
      { tenBe: "Bé A", ngaySinh: null, gioiTinh: null, lopTruong: null, truong: null, classId: "cl1", courseId: "co1", phamVi: null, buoiBatDauLuu: null, dongYHinhAnh: false, hocVuot: null, orderItemId: "oi1", leadChildId: doi.leadChildId ?? null },
    ] as never,
    ph: { ten: "PH", email: null, quanHe: null, gioiTinh: null, ngaySinh: null, facebook: null, diaChi: null, tinh: null, phuong: null } as never,
    sdtChuan: "84912341234",
    parentUserIdCu,
    orgUnitId: null,
    actor: { id: "a1", name: "NV" },
    bayGio: new Date("2026-12-03T00:00:00Z"),
    tuDuyet: false,
  });

describe("[FA-L51-CD] chuyen-doi-ghi: SĐT thuộc TK gia đình chưa xác minh ⇒ vẫn ghi danh, không nối phụ huynh", () => {
  beforeEach(() => {
    m.nhatKy.length = 0;
    m.audit.length = 0;
    m.fa = false;
    m.faLoi = false;
    m.cccdPh = null;
    m.conLead = null;
    for (const f of [m.userCreate, m.studentCreate, m.studentUpdateMany, m.enrollmentCreate, m.timCu]) f.mockClear();
  });

  it("[FA-L51-CD1] bình thường (TK cũ, không dấu FA) ⇒ nối phụ huynh như cũ, canhBao = null", async () => {
    const kq = await goi("p1");
    expect(kq.canhBao).toBeNull();
    expect(m.studentCreate.mock.calls[0]![0].data.parentUserId).toBe("p1");
    expect(m.userCreate).not.toHaveBeenCalled();
    expect(m.timCu.mock.calls[0]![0].parentUserId).toBe("p1");
  });

  it("[FA-L51-CD2] TK dùng lại là gia đình CHƯA xác minh ⇒ KHÔNG ném, ghi danh vẫn tạo, học viên parentUserId=null, có canhBao mã cố định", async () => {
    m.fa = true;
    const kq = await goi("u-fa");
    expect(kq.canhBao).toEqual({ lyDo: "GHI_DANH_KHONG_NOI_PHU_HUYNH_TK_GIA_DINH", thongBao: expect.any(String) });
    expect(m.enrollmentCreate).toHaveBeenCalledTimes(1);
    expect(m.studentCreate.mock.calls[0]![0].data.parentUserId).toBeNull();
    expect(m.studentUpdateMany).not.toHaveBeenCalled();
    expect(m.timCu.mock.calls[0]![0].parentUserId).toBe("");
  });

  it("[FA-L51-CD3] sắp tạo User theo SĐT mà SĐT thuộc TK gia đình chưa xác minh ⇒ KHÔNG tạo User (tránh đụng @unique), vẫn ghi danh", async () => {
    m.fa = true;
    const kq = await goi(null);
    expect(m.userCreate).not.toHaveBeenCalled();
    expect(kq.canhBao).not.toBeNull();
    expect(m.enrollmentCreate).toHaveBeenCalledTimes(1);
  });

  it("[FA-L51-CD4] không kiểm được (lỗi) ⇒ KHÔNG nối nhưng KHÔNG chặn tiền", async () => {
    m.faLoi = true;
    const kq = await goi("u-fa");
    expect(kq.canhBao).not.toBeNull();
    expect(m.studentCreate.mock.calls[0]![0].data.parentUserId).toBeNull();
    expect(m.enrollmentCreate).toHaveBeenCalledTimes(1);
  });

  it("[FA-L51-CD5] cổng đứng TRƯỚC phép ghi đầu tiên (QA-05)", async () => {
    m.fa = true;
    await goi("u-fa");
    expect(m.nhatKy[0]).toBe("kiem");
    expect(m.nhatKy.findIndex((x) => x.startsWith("ghi:"))).toBeGreaterThan(0);
  });

  it("[FA-L51-CD7] học viên cũ khớp (giả lập) mà không nối phụ huynh ⇒ KHÔNG gắn phụ huynh nào vào hồ sơ cũ (không updateMany parentUserId)", async () => {
    m.fa = true;
    m.timCu.mockResolvedValueOnce("hv-cu");
    await goi("u-fa");
    expect(m.studentUpdateMany).not.toHaveBeenCalled();
    expect(m.studentCreate).not.toHaveBeenCalled();
  });

  it("[FA-L51-CD8] audit CONVERT mang dấu khongNoiPhuHuynh (không PII) CHỈ khi không nối; ca thường audit không đổi", async () => {
    m.fa = true;
    await goi("u-fa");
    const a = m.audit.find((x) => x.action === "CONVERT")!;
    expect(a.newValues.khongNoiPhuHuynh).toBe(true);
    expect(JSON.stringify(a.newValues)).not.toMatch(/84912341234|0912341234/);
    m.audit.length = 0;
    m.fa = false;
    await goi("p1");
    expect(m.audit.find((x) => x.action === "CONVERT")!.newValues).not.toHaveProperty("khongNoiPhuHuynh");
  });

  it("[FA-L51-CD9] đường SỐNG: action chuyển đổi trả canhBao ra và form hiện toast cảnh báo (không chỉ submitConvertV2)", async () => {
    const { readFileSync } = await import("node:fs");
    const doc = (r: string) => readFileSync(r, "utf8").replace(/\r/g, "");
    expect(doc("app/(admin)/admin/orders/[id]/chuyen-doi/_actions.ts")).toMatch(/canhBao: kq\.canhBao/);
    expect(doc("app/(admin)/admin/orders/[id]/chuyen-doi/_components/form-chuyen-doi.tsx")).toMatch(/if \(kq\.canhBao\) toast\.warning\(kq\.canhBao\.thongBao/);
  });

  it("[FA-L51-CD6] TK thường, chưa có User ⇒ tạo User như cũ (hành vi cũ nguyên)", async () => {
    const kq = await goi(null);
    expect(m.userCreate).toHaveBeenCalledTimes(1);
    expect(kq.canhBao).toBeNull();
    expect(m.studentCreate.mock.calls[0]![0].data.parentUserId).toBe("u-moi");
  });
});

describe("[CCCD-CD] CCCD đã nhập lúc tạo đơn đi theo vào hồ sơ học viên (20/12/2026)", () => {
  beforeEach(() => {
    m.fa = false;
    m.faLoi = false;
    m.cccdPh = "048080000001";
    m.conLead = { id: "con1", nationalId: "048216000002" };
    m.studentUpdateMany.mockClear();
  });
  const ghi = () => m.studentUpdateMany.mock.calls.map((c) => c[0] as { where: Record<string, unknown>; data: Record<string, unknown> });

  it("[CCCD-CD1] đơn có phiếu lead: con lấy từ ĐÚNG con trên phiếu, ba/mẹ lấy từ phiếu; chỉ điền ô đang trống", async () => {
    await goi("p1", { leadId: "l1", leadChildId: "con1" });
    expect(ghi()).toContainEqual({ where: { id: "hv1", nationalId: null }, data: { nationalId: "048216000002" } });
    expect(ghi()).toContainEqual({ where: { id: "hv1", parentNationalId: null }, data: { parentNationalId: "048080000001" } });
  });

  it("[CCCD-CD2] đơn không phiếu: CCCD ba/mẹ lấy từ đơn; CCCD con không đoán", async () => {
    await goi("p1");
    expect(ghi()).toContainEqual({ where: { id: "hv1", parentNationalId: null }, data: { parentNationalId: "048080000001" } });
    expect(ghi().some((g) => "nationalId" in g.data)).toBe(false);
  });
});
