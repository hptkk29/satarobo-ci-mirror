import { describe, expect, it, vi } from "vitest";
import { dongBoNhanXetVeBuoiGoc } from "./dong-bo-nhan-xet-buoi-goc";

const mk = (muc: unknown) => {
  const upsert = vi.fn();
  const tx = {
    makeupCaseStudent: { findUnique: vi.fn().mockResolvedValue(muc) },
    studentSessionFeedback: { upsert },
  };
  return { tx: tx as never, upsert };
};
const muc = (o: Record<string, unknown> = {}) => ({
  teacherEvaluation: "Con rất thông minh",
  evaluationRubric: { a: 4 },
  evaluatedById: "gv1",
  originalSessionId: "s-goc",
  makeupNeed: { studentId: "hv1", missedSessionId: "s-khac" },
  ...o,
});

describe("[DBX] nhận xét học bù → phiếu buổi gốc", () => {
  it("[DBX-01] ghi vào ĐÚNG (buổi gốc, học viên)", async () => {
    const { tx, upsert } = mk(muc());
    expect(await dongBoNhanXetVeBuoiGoc(tx, "m1")).toBe(true);
    const a = upsert.mock.calls[0]![0];
    expect(a.where.classSessionId_studentId).toEqual({ classSessionId: "s-goc", studentId: "hv1" });
    expect(a.create.comment).toBe("Con rất thông minh");
    expect(a.update.comment).toBe("Con rất thông minh");
    expect(a.create.createdById).toBe("gv1");
  });
  it("[DBX-02] thiếu originalSessionId thì dùng buổi vắng của nhu cầu", async () => {
    const { tx, upsert } = mk(muc({ originalSessionId: null }));
    await dongBoNhanXetVeBuoiGoc(tx, "m1");
    expect(upsert.mock.calls[0]![0].where.classSessionId_studentId.classSessionId).toBe("s-khac");
  });
  it("[DBX-03] phiếu rỗng / chưa có người ghi thì KHÔNG ghi gì", async () => {
    const a = mk(muc({ teacherEvaluation: " ", evaluationRubric: null }));
    expect(await dongBoNhanXetVeBuoiGoc(a.tx, "m1")).toBe(false);
    expect(a.upsert).not.toHaveBeenCalled();
    const b = mk(muc({ evaluatedById: null }));
    expect(await dongBoNhanXetVeBuoiGoc(b.tx, "m1")).toBe(false);
    expect(b.upsert).not.toHaveBeenCalled();
  });
});
