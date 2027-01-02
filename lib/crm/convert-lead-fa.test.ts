import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * [FA-L51-V1] L5-1 + L5-6 — convert v1: SĐT thuộc TK gia đình CHƯA xác minh ⇒ KHÔNG chặn tiền/ghi danh; không upsert phụ huynh, học viên `parentUserId=null`,
 * kết quả mang `canhBao`. Khe đua sau upsert (TK gia đình vừa commit) ⇒ `throw` (rollback). Cờ TẮT ⇒ vị từ false ⇒ hành vi cũ.
 */
const m = vi.hoisted(() => ({
  nhatKy: [] as string[],
  faTheoSdt: false,
  faTheoId: false,
  faLoi: false,
  phoneLead: "0912341234" as string | null,
  timEmailTrucTiep: 0,
  upsert: vi.fn(async (_a: unknown) => ({ id: "ph1" })),
  studentCreate: vi.fn(async (_a: { data: Record<string, unknown> }) => ({ id: "hv1" })),
  enrollmentCreate: vi.fn(async (_a: unknown) => ({ id: "gd1" })),
  publish: vi.fn(async (_t: string, _p: Record<string, unknown>) => {}),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: async () => {} }));
vi.mock("@/lib/events/publish", () => ({ publishEvent: (t: string, p: Record<string, unknown>) => m.publish(t, p) }));
vi.mock("@/lib/lead/status-trail-write", () => ({ recordLeadStatusChange: async () => {} }));
vi.mock("@/lib/finance/invoice-code", () => ({ nextInvoiceCode: async () => "DH-1" }));
vi.mock("@/lib/chat/sync-membership", () => ({ syncConversationMembership: async () => {} }));
vi.mock("@/lib/parents/dau-fa", async () => {
  const that = await vi.importActual<typeof import("@/lib/parents/dau-fa")>("@/lib/parents/dau-fa");
  return {
    ...that,
    ghiVetChanFa: () => {},
    tkFaChuaXacMinhSdtTheoSdt: async () => {
      m.nhatKy.push("kiem-sdt");
      if (m.faLoi) throw new Error("db");
      return m.faTheoSdt;
    },
    tkFaChuaXacMinhSdtTheoId: async () => {
      m.nhatKy.push("kiem-id");
      return m.faTheoId;
    },
    tkFaChuaXacMinhSdtTheoEmail: async () => {
      m.nhatKy.push("kiem-email");
      if (m.faLoi) throw new Error("db");
      return m.faTheoSdt;
    },
  };
});
vi.mock("@/lib/db", () => {
  const tx = {
    lead: {
      findUnique: async () => ({ id: "l1", deletedAt: null, convertedAt: null, centerId: "c1", phone: m.phoneLead, parentName: "PH", childName: "Bé", status: "MOI", assignedToId: null, email: null }),
      updateMany: async () => (m.nhatKy.push("ghi:claim"), { count: 1 }),
    },
    center: { findUnique: async () => ({ code: "CS1" }) },
    user: { findFirst: async () => (m.timEmailTrucTiep++, null), upsert: (a: unknown) => (m.nhatKy.push("ghi:user"), m.upsert(a)) },
    student: { create: (a: { data: Record<string, unknown> }) => (m.nhatKy.push("ghi:student"), m.studentCreate(a)) },
    enrollment: { create: (a: unknown) => (m.nhatKy.push("ghi:enrollment"), m.enrollmentCreate(a)) },
    order: { create: async () => ({ code: "DH-1" }) },
  };
  return { db: { $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx) } };
});

import { convertLeadToEnrollment, ConvertError } from "./convert-lead";

const goi = () => convertLeadToEnrollment({ id: "a1", name: "NV" }, { leadId: "l1", classId: "cl1", courseId: "co1", amount: 1_000_000 });

describe("[FA-L51-V1] convert-lead v1: không chặn tiền khi SĐT thuộc TK gia đình chưa xác minh", () => {
  beforeEach(() => {
    m.nhatKy.length = 0;
    m.faTheoSdt = false;
    m.faTheoId = false;
    m.faLoi = false;
    m.phoneLead = "0912341234";
    m.timEmailTrucTiep = 0;
    for (const f of [m.upsert, m.studentCreate, m.enrollmentCreate, m.publish]) f.mockClear();
  });

  it("[FA-L51-V1-1] bình thường ⇒ upsert phụ huynh, nối con, canhBao=null (hành vi cũ)", async () => {
    const kq = await goi();
    expect(m.upsert).toHaveBeenCalledTimes(1);
    expect(m.studentCreate.mock.calls[0]![0].data.parentUserId).toBe("ph1");
    expect(kq.canhBao).toBeNull();
    expect(m.publish.mock.calls[0]![1].parentUserId).toBe("ph1");
  });

  it("[FA-L51-V1-2] SĐT thuộc TK gia đình chưa xác minh ⇒ KHÔNG ném: không upsert phụ huynh, con parentUserId=null, ghi danh + đơn vẫn tạo, có canhBao mã cố định", async () => {
    m.faTheoSdt = true;
    const kq = await goi();
    expect(m.upsert).not.toHaveBeenCalled();
    expect(m.studentCreate.mock.calls[0]![0].data.parentUserId).toBeNull();
    expect(m.enrollmentCreate).toHaveBeenCalledTimes(1);
    expect(kq.order.code).toBe("DH-1");
    expect(kq.canhBao).toEqual({ lyDo: "GHI_DANH_KHONG_NOI_PHU_HUYNH_TK_GIA_DINH", thongBao: expect.any(String) });
    expect(m.publish.mock.calls[0]![1].parentUserId).toBeNull();
  });

  it("[FA-L51-V1-3] không kiểm được ⇒ KHÔNG nối nhưng KHÔNG chặn tiền", async () => {
    m.faLoi = true;
    const kq = await goi();
    expect(m.upsert).not.toHaveBeenCalled();
    expect(kq.canhBao).not.toBeNull();
    expect(m.enrollmentCreate).toHaveBeenCalledTimes(1);
  });

  it("[FA-L51-V1-4] L5-6: khe đua — kiểm theo SĐT sạch nhưng sau upsert id đó đã là TK gia đình chưa xác minh ⇒ THROW trước khi tạo học viên (rollback)", async () => {
    m.faTheoId = true;
    await expect(goi()).rejects.toBeInstanceOf(ConvertError);
    expect(m.studentCreate).not.toHaveBeenCalled();
    expect(m.enrollmentCreate).not.toHaveBeenCalled();
  });

  it("[FA-L51-V1-6] L5-3: lead chỉ có email (không SĐT): v1 KHÔNG tự tra User theo email trước vị từ (cờ tắt ⇒ 0 truy vấn thêm); lỗi tra ⇒ không nối nhưng không chặn", async () => {
    m.phoneLead = null;
    const kq = await convertLeadToEnrollment({ id: "a1", name: "NV" }, { leadId: "l1", classId: "cl1", courseId: "co1", amount: 1, parentEmail: "ph@example.invalid" });
    expect(m.timEmailTrucTiep).toBe(0);
    expect(m.nhatKy).toContain("kiem-email");
    expect(kq.canhBao).toBeNull();
    m.faLoi = true;
    m.phoneLead = null;
    expect((await convertLeadToEnrollment({ id: "a1", name: "NV" }, { leadId: "l1", classId: "cl1", courseId: "co1", amount: 1, parentEmail: "ph@example.invalid" })).canhBao).not.toBeNull();
  });

  it("[FA-L51-V1-5] cổng đứng TRƯỚC phép ghi phụ huynh/học viên", async () => {
    m.faTheoSdt = true;
    await goi();
    const iKiem = m.nhatKy.indexOf("kiem-sdt");
    expect(iKiem).toBeGreaterThan(-1);
    expect(iKiem).toBeLessThan(m.nhatKy.indexOf("ghi:student"));
  });
});
