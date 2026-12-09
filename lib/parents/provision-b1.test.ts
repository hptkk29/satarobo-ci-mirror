import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  existing: null as { id: string; phone: string | null; deletedAt: Date | null } | null,
  faChuaXm: false,
  faLoi: false,
  updateMany: vi.fn(async () => ({ count: 1 })),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/flags", () => ({ isAuthPhoneProvisioningEnabled: () => true }));
vi.mock("@/lib/settings/service", () => ({ getSetting: async () => false }));
vi.mock("@/lib/zalo/service", () => ({ sendZaloNotification: async () => ({}) }));
vi.mock("@/lib/zalo/templates", () => ({ buildAccountZnsParams: () => ({}) }));
vi.mock("@/lib/parents/dau-fa", () => ({
  LY_DO_TK_FA_CHUA_XAC_MINH_SDT: "TK_GIA_DINH_CHUA_XAC_MINH_SDT",
  ghiVetChanFa: () => {},
  tkFaChuaXacMinhSdtTheoId: async () => {
    if (m.faLoi) throw new Error("db");
    return m.faChuaXm;
  },
}));
vi.mock("@/lib/db", () => ({
  db: {
    order: { findUnique: async () => ({ id: "o1", customerName: "A", customerPhone: "0912345678", customerEmail: null, centerId: "c1", studentId: "s1" }) },
    user: { findFirst: async () => m.existing, update: async () => ({}), create: async () => ({ id: "moi" }), findUnique: async () => null },
    student: { updateMany: m.updateMany },
  },
}));

import { ensureParentAccountForOrder } from "./provision";

describe("[FA-B1-P] provision.ts không nối con vào TK gia đình chưa xác minh SĐT", () => {
  beforeEach(() => {
    m.existing = { id: "u-fa", phone: "84912345678", deletedAt: null };
    m.faChuaXm = false;
    m.faLoi = false;
    m.updateMany.mockClear();
  });

  it("[FA-B1-P1] TK thường ⇒ nối con như cũ", async () => {
    const r = await ensureParentAccountForOrder("o1");
    expect(r).toEqual({ ok: true, created: false, userId: "u-fa" });
    expect(m.updateMany).toHaveBeenCalledTimes(1);
  });

  it("[FA-B1-P2] TK gia đình chưa xác minh SĐT ⇒ KHÔNG nối con, trả lý do, không ném", async () => {
    m.faChuaXm = true;
    const r = await ensureParentAccountForOrder("o1");
    expect(r).toEqual({ ok: false, reason: "TK_GIA_DINH_CHUA_XAC_MINH_SDT" });
    expect(m.updateMany).not.toHaveBeenCalled();
  });

  it("[FA-B1-P3] không kiểm được (lỗi DB) ⇒ fail-closed: không nối, không ném", async () => {
    m.faLoi = true;
    const r = await ensureParentAccountForOrder("o1");
    expect(r.ok).toBe(false);
    expect(m.updateMany).not.toHaveBeenCalled();
  });
});
