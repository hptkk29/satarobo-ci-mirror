/** [GGD-IMP-*] Kế hoạch nhập «danh sách đăng ký»: lead mới chỉ nhận quà không được gán người, không đổi bước (OD-04). */
import { describe, expect, it } from "vitest";
import { planRegisteredImport, type ExistingLead, type ParsedRegistered, type PlanContext } from "./import-registered";

const SDT = "84905123456";
const parsed = {
  parents: [
    { phone: SDT, parentName: "Phụ huynh A", otherParentNames: [], children: [], salesName: "Sale Một", centerCode: null, parentCccd: null, address: null, extraNotes: [], sheetNames: ["S"], rowNumbers: [2] },
  ],
} as unknown as ParsedRegistered;

const lead = (familyConsentStage: string | null): ExistingLead => ({
  id: "L1",
  parentName: "Phụ huynh A",
  phone: SDT,
  status: "MOI",
  note: null,
  centerId: "c1",
  orgUnitId: "o1",
  courseId: "k1",
  assignedToId: null,
  familyConsentStage,
  children: [],
});

const keHoach = (bac: string | null) => {
  const ctx: PlanContext = {
    centerByCode: new Map(),
    orgUnitByCode: new Map(),
    courseByKey: new Map(),
    salesUsers: [{ id: "s1", name: "Sale Một", role: "SALES_CSM", roles: ["SALES_CSM"] }] as unknown as PlanContext["salesUsers"],
    existingByPhone: new Map([[SDT, lead(bac)]]),
  };
  const kh = planRegisteredImport(parsed, ctx);
  expect(kh.merges).toHaveLength(1);
  return kh.merges[0]!.set;
};

describe("[GGD-IMP-01] cổng ở kế hoạch (bản xem trước cũng đọc kế hoạch này)", () => {
  it.each(["TAI_LIEU", "NHAN_TIN", "GIA_TRI_LA"])("bậc %s ⇒ không gán người, không đổi bước", (bac) => {
    const set = keHoach(bac);
    expect(set.assignedToId).toBeUndefined();
    expect(set.status).toBeUndefined();
  });
  it.each([null, "TU_VAN"])("đối chứng dương, bậc %s ⇒ như cũ", (bac) => {
    expect(keHoach(bac)).toMatchObject({ assignedToId: "s1", status: "DA_DANG_KY" });
  });
});
