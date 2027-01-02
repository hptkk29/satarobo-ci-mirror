import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ sieu: true, feedback: [{ studentId: "a" }] as { studentId: string }[], complete: vi.fn() }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({ isSuperAdmin: h.sieu, isHoLevel: true, orgRoles: [], assignedClassIds: new Set() }) }));
vi.mock("@/lib/auth/check-permission", () => ({ checkPermission: async () => true }));
vi.mock("@/lib/db-scope", () => ({
  actorGiangDay: (a: unknown) => a,
  passesScope: () => true,
  scopedDb: () => ({
    classSession: { findUnique: async () => ({ id: "s", classId: "c", date: new Date("2026-11-21T03:00:00Z"), plan: null, lesson: null, status: "SCHEDULED", centerId: "x", class: { centerId: "x" } }) },
    enrollment: { findMany: async () => [{ studentId: "a" }] },
    attendance: { findMany: async () => [{ studentId: "a", status: "PRESENT" }] },
    studentSessionFeedback: { findMany: async () => h.feedback },
    classSessionMedia: { findMany: async () => [] },
  }),
}));
vi.mock("@/lib/lms/si-so-theo-buoi", () => ({ CHON_BUOI_TINH_SI_SO: {}, CHON_SI_SO_BUOI: {}, siSoCuaBuoi: () => new Set(["a"]) }));
vi.mock("@/lib/lms/session-lifecycle", () => ({ completeSession: h.complete }));

import { chotBuoi } from "@/lib/lms/chot-buoi";

const goi = (lyDoThieuAnh: string | null) =>
  chotBuoi({ sessionId: "s", actorUserId: "u", actorId: "u", actorName: "U", phamVi: "quan-tri", lyDoThieuAnh });

beforeEach(() => {
  h.sieu = true;
  h.feedback = [{ studentId: "a" }];
  h.complete.mockReset().mockResolvedValue({ ok: true });
});

describe("[CTA] chốt buổi thiếu ảnh — cổng ở máy chủ", () => {
  it("[CTA-01] quản trị tối cao + lý do ⇒ chốt, lý do đi tới nhật ký", async () => {
    expect((await goi(" buổi cũ không chụp ")).ok).toBe(true);
    expect(h.complete).toHaveBeenCalledWith(expect.objectContaining({ lyDoThieuAnh: "buổi cũ không chụp", nguonChot: "TAY", assignMode: "DEFER" }));
  });
  it("[CTA-02] không lý do / lý do quá ngắn ⇒ vẫn từ chối vì thiếu ảnh", async () => {
    for (const l of [null, "", "  ab  "]) expect((await goi(l)).error).toContain("ảnh/video");
    expect(h.complete).not.toHaveBeenCalled();
  });
  it("[CTA-03] không phải quản trị tối cao (kể cả cấp Hội sở) ⇒ từ chối dù có lý do", async () => {
    h.sieu = false;
    expect((await goi("buổi cũ không chụp")).ok).toBe(false);
    expect(h.complete).not.toHaveBeenCalled();
  });
  it("[CTA-04] thiếu cả nhận xét ⇒ quản trị cũng bị từ chối", async () => {
    h.feedback = [];
    expect((await goi("buổi cũ không chụp")).error).toContain("nhận xét");
    expect(h.complete).not.toHaveBeenCalled();
  });
  it("[CTA-W1] nhật ký chốt buổi có ghi lý do; trang chỉ mở nút theo isSuperAdmin", () => {
    const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
    expect(doc("lib/lms/session-lifecycle.ts")).toContain("{ lyDoThieuAnh: opts.lyDoThieuAnh }");
    expect(doc("app/(admin)/admin/attendance/page.tsx")).toContain("boQuaAnhDuoc={actor.isSuperAdmin}");
  });
});
