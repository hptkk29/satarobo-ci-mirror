// [HBTQ-W] — lưới ghim dây nối "chỉ Quản trị tối cao được huỷ buổi đã dùng" (28/11/2026). Hành vi DB: tests/nen/mo-lai-buoi.spec.ts [HBTQ-0*].
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

describe("[HBTQ-W] huỷ buổi toàn quyền", () => {
  it("[HBTQ-W1] action màn lớp lấy quyền từ actor.isSuperAdmin — không true cứng", () => {
    const t = doc("app/(admin)/admin/classes/[id]/_curriculum-actions.ts");
    expect(t.match(/toanQuyen:/g)).toHaveLength(1);
    expect(t).toMatch(/toanQuyen: g\.gate\.actor\.isSuperAdmin,/);
  });
  it("[HBTQ-W2] đường duyệt đơn nghỉ dạy KHÔNG BAO GIỜ toàn quyền", () => {
    const t = doc("lib/cham-cong/don/lop-hoc.ts");
    expect(t.match(/toanQuyen:/g)).toHaveLength(1);
    expect(t).toMatch(/toanQuyen: false,\n\s+tx,/);
  });
  it("[HBTQ-W3] huỷ toàn quyền đồng bộ lại sổ cái quyền học TRONG giao dịch, cho đúng học viên có điểm danh ở buổi", () => {
    const t = doc("lib/classes/adjust.ts");
    expect(t).toContain("await docSoCaiDiemDanh({ centerId: session.centerId");
    expect(t).toContain("await dongBoSoCaiNeuBat(tx, { soCai, dau: diemDanh.map((a) => ({ studentId: a.studentId, sessionId })) });");
  });
  it("[HBTQ-W4] hai trang lớp truyền quyền thật; bảng xác nhận cảnh báo không mở lại được", () => {
    for (const p of ["app/(admin)/admin/classes/[id]/page.tsx", "app/(admin)/admin/classes/[id]/edit/page.tsx"]) {
      expect(doc(p), p).toContain("laQuanTriToiCao={actor.isSuperAdmin}");
    }
    expect(doc("app/(admin)/admin/classes/[id]/_components/class-sessions-manage.tsx")).toContain("KHÔNG mở lại được");
  });
});
