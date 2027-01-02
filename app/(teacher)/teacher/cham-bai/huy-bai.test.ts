// [HBQ-*] AI được huỷ bài đã giao (02/01/2027): GV của lớp, hoặc người dạy thay với bài CHÍNH HỌ giao ở buổi đó.
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  lop: [] as string[], quyen: vi.fn(), quyenThay: vi.fn(), bai: vi.fn(), buoi: vi.fn(), huy: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "u1", name: "GV" } }) }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({ userId: "u1", assignedClassIds: new Set(h.lop) }) }));
vi.mock("@/lib/auth/check-permission", () => ({ checkPermission: h.quyen, decidePermissionWithGrant: h.quyenThay }));
vi.mock("@/lib/db-scope", () => {
  const sdb = () => ({
    assignment: { findUnique: h.bai },
    user: { findUnique: async () => ({ employeeId: "nv1" }) },
    classSession: { findUnique: h.buoi },
    $transaction: async (f: (tx: unknown) => unknown) => f({}),
  });
  return { actorGiangDay: (a: unknown) => a, scopedDb: sdb, withMakeupException: sdb };
});
vi.mock("@/lib/teachers/day-thay", () => ({ moRongCoSoDay: (a: unknown) => a }));
vi.mock("@/lib/assignments/publish-draft", () => ({ resolveTemplateDup: vi.fn(), publishDraftAssignment: vi.fn() }));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: vi.fn() }));
vi.mock("@/lib/assignments/huy-bai-giao", () => ({ huyBaiDaGiao: h.huy, LoiHuyBai: class extends Error {} }));

import { huyBaiDaGiaoAction } from "./_actions";

const BAI = { id: "b1", classId: "l1", createdById: "nv1", classSessionId: "s1" };
const BUOI = { classId: "l1", status: "SCHEDULED", centerId: "cs", substituteTeacherId: "u1", actualTeacherId: null, class: { teacherId: "u9", centerId: "cs" } };
const goi = () => huyBaiDaGiaoAction({ assignmentId: "b1" });

beforeEach(() => {
  vi.clearAllMocks();
  h.lop = [];
  h.quyen.mockResolvedValue(true);
  h.quyenThay.mockReturnValue(true);
  h.bai.mockResolvedValue(BAI);
  h.buoi.mockResolvedValue(BUOI);
  h.huy.mockResolvedValue({ ket: "DA_XOA" });
});

describe("[HBQ] quyền huỷ bài đã giao", () => {
  it("[HBQ-01] GV của lớp huỷ được cả bài người khác giao; thiếu quyền giao bài thì không", async () => {
    h.lop = ["l1"];
    h.bai.mockResolvedValue({ ...BAI, createdById: "nv2" });
    expect(await goi()).toEqual({ ok: true, ket: "DA_XOA" });
    h.quyen.mockResolvedValue(false);
    expect((await goi()).ok).toBe(false);
    expect(h.huy).toHaveBeenCalledTimes(1);
  });
  it("[HBQ-02] người dạy thay huỷ được bài chính mình giao ở buổi đó", async () => {
    expect((await goi()).ok).toBe(true);
  });
  it.each([
    ["bài của GV khác", () => h.bai.mockResolvedValue({ ...BAI, createdById: "nv2" })],
    ["bài không gắn buổi", () => h.bai.mockResolvedValue({ ...BAI, classSessionId: null })],
    ["buổi mình không dạy thay", () => h.buoi.mockResolvedValue({ ...BUOI, substituteTeacherId: "u5" })],
    ["buổi đã huỷ", () => h.buoi.mockResolvedValue({ ...BUOI, status: "CANCELLED" })],
    ["thiếu quyền", () => h.quyenThay.mockReturnValue(false)],
  ])("[HBQ-03] ngoài lớp mình — %s ⇒ từ chối, không ghi", async (_ten, doi) => {
    doi();
    expect((await goi()).ok).toBe(false);
    expect(h.huy).not.toHaveBeenCalled();
  });
});
