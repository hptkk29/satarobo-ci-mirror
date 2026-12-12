import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * [GNC-*] Owner 12/12/2026 — người chốt ĐÃ CÓ thì GIỮ khi có người bấm Chuyển đổi (màn cũ `convertLeadToEnrollment` / `convertLeadV2`).
 * Màn Chuyển đổi đơn hợp nhất điền `Lead.convertedById` = Sale phụ trách; trước đó cả hai đường này ghi `convertedById: actor.id` vô điều kiện
 * ⇒ kế toán / quản lý bấm nút là cướp 4% của Sale phụ trách. Nay người bấm chỉ thành người chốt khi cột còn TRỐNG (quy ước cũ không đổi cho lead trống).
 */
const m = vi.hoisted(() => ({
  convertedById: null as string | null,
  claims: [] as Array<{ where: Record<string, unknown>; data: Record<string, unknown> }>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: async () => {} }));
vi.mock("@/lib/events/publish", () => ({ publishEvent: async () => {} }));
vi.mock("@/lib/lead/status-trail-write", () => ({ recordLeadStatusChange: async () => {} }));
vi.mock("@/lib/finance/invoice-code", () => ({ nextInvoiceCode: async () => "DH-1" }));
vi.mock("@/lib/chat/sync-membership", () => ({ syncConversationMembership: async () => {} }));
vi.mock("@/lib/parents/dau-fa", async () => {
  const that = await vi.importActual<typeof import("@/lib/parents/dau-fa")>("@/lib/parents/dau-fa");
  return {
    ...that,
    ghiVetChanFa: () => {},
    tkFaChuaXacMinhSdtTheoSdt: async () => false,
    tkFaChuaXacMinhSdtTheoId: async () => false,
    tkFaChuaXacMinhSdtTheoEmail: async () => false,
  };
});
vi.mock("@/lib/db", () => {
  const tx = {
    lead: {
      findUnique: async () => ({
        id: "l1",
        deletedAt: null,
        convertedAt: null,
        convertedById: m.convertedById,
        centerId: "c1",
        phone: "0912341234",
        parentName: "PH",
        childName: "Bé",
        status: "MOI",
        assignedToId: null,
        email: null,
      }),
      updateMany: async (a: { where: Record<string, unknown>; data: Record<string, unknown> }) => (m.claims.push(a), { count: 1 }),
    },
    center: { findUnique: async () => ({ code: "CS1" }) },
    user: { findFirst: async () => null, upsert: async () => ({ id: "ph1" }) },
    student: { create: async () => ({ id: "hv1" }) },
    enrollment: { create: async () => ({ id: "gd1" }) },
    order: { create: async () => ({ code: "DH-1" }) },
  };
  return { db: { $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx) } };
});

import { convertLeadToEnrollment } from "./convert-lead";

const goi = () => convertLeadToEnrollment({ id: "ke-toan-bam-nut", name: "KT" }, { leadId: "l1", classId: "cl1", courseId: "co1", amount: 1_000_000 });
const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("[GNC] convert-lead: người chốt đã có thì giữ", () => {
  beforeEach(() => {
    m.convertedById = null;
    m.claims.length = 0;
  });

  it("[GNC-01] lead CHƯA có người chốt ⇒ người bấm thành người chốt (quy ước cũ không đổi)", async () => {
    await goi();
    expect(m.claims).toHaveLength(1);
    expect(m.claims[0]!.data.convertedById).toBe("ke-toan-bam-nut");
  });

  it("[GNC-02] lead ĐÃ có người chốt (Sale phụ trách) ⇒ GIỮ, người bấm KHÔNG ghi đè", async () => {
    m.convertedById = "sale-phu-trach";
    await goi();
    expect(m.claims).toHaveLength(1);
    expect(m.claims[0]!.data.convertedById).toBe("sale-phu-trach");
    expect(m.claims[0]!.data.convertedById).not.toBe("ke-toan-bam-nut");
  });

  it("[GNC-03] vẫn ghi trạng thái + mốc chốt như cũ (chỉ cột người chốt đổi cách quyết)", async () => {
    m.convertedById = "sale-phu-trach";
    await goi();
    expect(m.claims[0]!.data.status).toBe("DA_DANG_KY");
    expect(m.claims[0]!.data.convertedAt).toBeInstanceOf(Date);
    expect(m.claims[0]!.where).toMatchObject({ id: "l1", convertedAt: null });
  });
});

describe("[GNC-W] lưới ghim mã nguồn — hai đường convert cùng một luật", () => {
  // Mã TRƯỚC bản vá (cả hai tệp): `data: { status: "DA_DANG_KY", convertedById: actor.id, convertedAt: … }`.
  const bo = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  for (const p of ["lib/crm/convert-lead.ts", "lib/crm/convert-lead-v2.ts"]) {
    it(`[GNC-W1] ${p}: claim ghi \`convertedById: lead.convertedById ?? actor.id\`, không còn ghi vô điều kiện \`actor.id\``, () => {
      const src = bo(doc(p));
      expect(src.match(/convertedById:\s*lead\.convertedById\s*\?\?\s*actor\.id/g) ?? []).toHaveLength(1);
      expect(src.match(/convertedById:\s*actor\.id/g) ?? []).toHaveLength(0);
    });
  }

  it("[GNC-W2] v2 phải ĐỌC `convertedById` của lead (nếu quên select thì `??` luôn rơi về người bấm — im lặng)", () => {
    const src = bo(doc("lib/crm/convert-lead-v2.ts"));
    expect(src).toMatch(/select:\s*\{[\s\S]*?\bconvertedById:\s*true/);
  });
});
