// @vitest-environment node
/**
 * [GGD-CONG-*] Cổng «KHÔNG GỌI» — gọi THẲNG từng cửa chia (không qua cửa khác, để cổng này không che cổng kia). DB giả: mọi phép
 * ghi/đọc ngoài câu đọc bậc lead đều ném, nên cửa nào thiếu cổng là đỏ.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ findUnique: vi.fn(), dung: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/db", () => {
  const cam = (ten: string) => () => {
    m.dung(ten);
    throw new Error(`đi quá cổng: ${ten}`);
  };
  return {
    db: {
      lead: { findUnique: m.findUnique, findMany: m.findMany, update: cam("lead.update"), groupBy: cam("lead.groupBy") },
      leadActivity: { count: cam("leadActivity.count") },
      leadAssignmentConfig: { findUnique: cam("leadAssignmentConfig.findUnique") },
      user: { findMany: cam("user.findMany"), findUnique: cam("user.findUnique") },
      center: { findMany: cam("center.findMany"), findFirst: cam("center.findFirst") },
      orgUnit: { findFirst: cam("orgUnit.findFirst"), findUnique: cam("orgUnit.findUnique") },
      leadAssignmentLog: { create: cam("leadAssignmentLog.create") },
      $transaction: cam("$transaction"),
    },
  };
});
vi.mock("@/lib/settings/service", () => ({ getSetting: vi.fn(async () => 30) }));

import { autoAssignNewLead, reassignForCenter } from "./auto-assign";
import { autoAssignLead } from "./assign";
import { chiaChoLead } from "./assign-lead";
import { giaoLeadChoSaleGioiThieu } from "./giao-lead-sale-gioi-thieu";
import { LY_DO_CHUA_VAO_TUYEN_SINH } from "./cong-tuyen-sinh";
import { runSlaCheck } from "@/lib/crm/sla";
import { LOC_LEAD_VAO_TUYEN_SINH } from "@/lib/goc-gia-dinh/hop-dong";

const lead = (familyConsentStage: string | null) => ({ id: "L1", centerId: "c1", status: "MOI", assignedToId: null, parentName: "PH", city: null, ward: null, familyConsentStage });
const ACTOR = { actorId: null, actorName: "test" };
const sale = { userId: "s1", centerId: "c1", isSale: true };

beforeEach(() => {
  m.findUnique.mockReset();
  m.dung.mockReset();
  m.findMany.mockReset().mockResolvedValue([]);
});

describe.each(["TAI_LIEU", "NHAN_TIN", "GIA_TRI_LA", ""])("lead %s bị chặn ở từng cửa", (bac) => {
  beforeEach(() => m.findUnique.mockResolvedValue(lead(bac)));

  it("[GGD-CONG-01] autoAssignNewLead", async () => {
    await expect(autoAssignNewLead("L1", ACTOR)).resolves.toMatchObject({ ok: false, skipped: true, error: LY_DO_CHUA_VAO_TUYEN_SINH });
    expect(m.dung).not.toHaveBeenCalled();
  });
  it("[GGD-CONG-02] chiaChoLead: vòng chia, link giới thiệu, chia lại", async () => {
    for (const entryPoint of ["LANDING", "RESHUFFLE", "IMPORT", "FORM"] as const) {
      await expect(chiaChoLead("L1", { targetCenterId: "c1", createdById: null, entryPoint, aff: sale })).resolves.toMatchObject({
        ok: false,
        assignedToId: null,
        consumedTurn: false,
      });
    }
    expect(m.dung).not.toHaveBeenCalled();
  });
  it("[GGD-CONG-03] autoAssignLead (nút «Chia tự động» + webhook cũ)", async () => {
    await expect(autoAssignLead("L1", ACTOR)).resolves.toEqual({ ok: false, error: LY_DO_CHUA_VAO_TUYEN_SINH });
    expect(m.dung).not.toHaveBeenCalled();
  });
  it("[GGD-CONG-07] reassignForCenter (chuyển cơ sở): không rút sổ lượt, không chọn ai", async () => {
    await expect(reassignForCenter("c2", null, "L1")).resolves.toBeNull();
    expect(m.dung).not.toHaveBeenCalled();
  });
  it("[GGD-CONG-08] GIAO TAY cũng bị chặn: chiaChoLead chỉ đích danh (MANAGER / cột sale file nhập) và manualAssignLead", async () => {
    for (const entryPoint of ["MANAGER", "IMPORT"] as const) {
      await expect(chiaChoLead("L1", { targetCenterId: "c1", createdById: "ql", entryPoint, explicitOwnerId: "s1" })).resolves.toMatchObject({ ok: false, assignedToId: null });
    }
    expect(m.dung).not.toHaveBeenCalled();
  });
  it("[GGD-CONG-04] giaoLeadChoSaleGioiThieu: không đụng cả cơ sở của lead", async () => {
    await expect(giaoLeadChoSaleGioiThieu({ leadId: "L1", coSoKhachChon: "c2", nguoiGioiThieu: sale, nhanLog: "t" })).resolves.toBe(false);
    // Chỉ MỘT câu đọc (bậc lead) — cổng đứng trước phép đọc/ghi cơ sở.
    expect(m.findUnique).toHaveBeenCalledTimes(1);
    expect(m.dung).not.toHaveBeenCalled();
  });
});

describe("[GGD-CONG-05] đối chứng dương: lead TƯ VẤN và lead thường (NULL) đi tiếp", () => {
  it.each(["TU_VAN", null])("bậc %s", async (bac) => {
    m.findUnique.mockResolvedValue(lead(bac));
    await expect(autoAssignNewLead("L1", ACTOR)).rejects.toThrow("đi quá cổng");
    await expect(autoAssignLead("L1", ACTOR)).rejects.toThrow("đi quá cổng");
    await expect(reassignForCenter("c2", null, "L1")).rejects.toThrow("đi quá cổng");
    await expect(chiaChoLead("L1", { targetCenterId: "c1", createdById: null, entryPoint: "LANDING" })).rejects.toThrow("đi quá cổng");
  });
});

describe("[GGD-CONG-06] SLA", () => {
  it("câu quét mang đúng bộ lọc tuyển sinh (OR NULL ∨ TU_VAN, không NOT IN)", async () => {
    await runSlaCheck(new Date("2026-12-01T00:00:00.000Z"));
    expect(m.findMany.mock.calls[0]![0].where).toEqual({ deletedAt: null, convertedAt: null, ...LOC_LEAD_VAO_TUYEN_SINH });
    expect(JSON.stringify(m.findMany.mock.calls[0]![0].where)).not.toContain("notIn");
  });
});
