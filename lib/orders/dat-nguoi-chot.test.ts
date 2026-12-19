import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * [DNC-*] Màn «Chuyển đổi đơn» điền `Lead.convertedById` = Sale phụ trách lead (Owner 11/12/2026).
 * Hoa hồng Sale (engine mới `LEAD_CONVERTED_BY`, engine cũ `nguoiHuong`) đọc cột này; trống ⇒ Sale 4% treo `LEAD_THIEU_NGUOI`.
 */
const m = vi.hoisted(() => ({
  audit: [] as { action: string; entityId: string; oldValues: unknown; newValues: Record<string, unknown> }[],
  updateMany: vi.fn(async (_a: unknown): Promise<{ count: number }> => ({ count: 1 })),
}));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: async (a: (typeof m.audit)[number]) => void m.audit.push(a) }));

import { datNguoiChotTheoSalePhuTrach, MA_LY_DO_NGUOI_CHOT_THEO_SALE } from "./dat-nguoi-chot";

const tx = { lead: { updateMany: (a: unknown) => m.updateMany(a) } } as never;
const actor = { id: "kiet", name: "Admin bấm hộ" };
const goi = (o: Partial<{ leadId: string | null; saleId: string | null }> = {}) =>
  datNguoiChotTheoSalePhuTrach(tx, { leadId: "lead1", saleId: "loc", orderId: "o1", maDon: "ORD-1", actor, ...o });

describe("[DNC] datNguoiChotTheoSalePhuTrach", () => {
  beforeEach(() => {
    m.audit.length = 0;
    m.updateMany.mockClear();
    m.updateMany.mockImplementation(async () => ({ count: 1 }));
  });

  it("[DNC-01] lead có Sale phụ trách, chưa có người chốt ⇒ điền ĐÚNG Sale phụ trách (không phải người bấm)", async () => {
    const kq = await goi();
    expect(kq.daDien).toBe(true);
    expect(m.updateMany).toHaveBeenCalledWith({ where: { id: "lead1", convertedById: null, deletedAt: null }, data: { convertedById: "loc" } });
    expect(JSON.stringify(m.updateMany.mock.calls)).not.toContain("kiet");
  });

  it("[DNC-02] chỉ điền ô TRỐNG: điều kiện `convertedById: null` có trong where (không bao giờ đè người chốt sẵn có)", async () => {
    await goi();
    const a = m.updateMany.mock.calls[0]![0] as { where: Record<string, unknown> };
    expect(a.where).toHaveProperty("convertedById", null);
  });

  it("[DNC-03] ô đã có người chốt (updateMany đổi 0 dòng) ⇒ không ghi audit, daDien=false", async () => {
    m.updateMany.mockImplementation(async () => ({ count: 0 }));
    const kq = await goi();
    expect(kq.daDien).toBe(false);
    expect(m.audit).toHaveLength(0);
  });

  it("[DNC-04] đơn không có lead hoặc lead chưa có Sale phụ trách ⇒ KHÔNG đụng DB, KHÔNG đoán", async () => {
    expect((await goi({ leadId: null })).daDien).toBe(false);
    expect((await goi({ saleId: null })).daDien).toBe(false);
    expect(m.updateMany).not.toHaveBeenCalled();
    expect(m.audit).toHaveLength(0);
  });

  it("[DNC-05] điền thật ⇒ ghi audit SET_CONVERTED_BY: cũ=null, mới=Sale, mã lý do cố định, kèm đơn", async () => {
    await goi();
    expect(m.audit).toHaveLength(1);
    expect(m.audit[0]).toMatchObject({
      action: "SET_CONVERTED_BY",
      entityId: "lead1",
      oldValues: { convertedById: null },
      newValues: { convertedById: "loc", reasonCode: MA_LY_DO_NGUOI_CHOT_THEO_SALE, orderId: "o1", maDon: "ORD-1" },
    });
  });

  it("[DNC-06] lưới ghim: ghiChuyenDoi GỌI hàm này TRONG transaction (không nối thì cột trống lại, Sale 4% treo)", () => {
    const src = readFileSync(resolve(process.cwd(), "lib/orders/chuyen-doi-ghi.ts"), "utf8");
    expect(src).toMatch(/datNguoiChotTheoSalePhuTrach\(\s*tx\s*,/);
    expect(src.indexOf("datNguoiChotTheoSalePhuTrach(tx")).toBeGreaterThan(src.indexOf("db.$transaction"));
    expect(src.indexOf("datNguoiChotTheoSalePhuTrach(tx")).toBeLessThan(src.indexOf("ganKhoanSauChuyenDoi(tx"));
  });

  it("[DNC-07] nguồn của Sale là `lead.assignedToId` (cùng nguồn với Enrollment.saleId), không phải actor", () => {
    const src = readFileSync(resolve(process.cwd(), "lib/orders/chuyen-doi-don.ts"), "utf8");
    expect(src).toMatch(/saleId:\s*order\.lead\?\.assignedToId\s*\?\?\s*null/);
  });
});
