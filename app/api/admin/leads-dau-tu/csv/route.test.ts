// CSV «Leads đầu tư»: chưa đăng nhập 401 · không có quyền 403 · không đọc DB khi bị từ chối.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({ phien: vi.fn(), quyen: vi.fn(), sdb: vi.fn() }));
vi.mock("@/lib/auth/live-session", () => ({ requireLiveSession: m.phien }));
vi.mock("@/lib/auth/check-permission", () => ({ checkPermission: m.quyen }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: vi.fn() }));
vi.mock("@/lib/db-scope", () => ({ scopedDb: m.sdb }));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: vi.fn() }));
vi.mock("@/lib/dau-tu/nhuong-quyen", () => ({ docLeadNhuongQuyen: vi.fn() }));

import { GET } from "./route";

const req = () => new NextRequest("http://localhost/api/admin/leads-dau-tu/csv?tab=funding");
beforeEach(() => vi.clearAllMocks());

describe("GET /api/admin/leads-dau-tu/csv", () => {
  it("401 khi chưa đăng nhập", async () => {
    m.phien.mockResolvedValue(null);
    expect((await GET(req())).status).toBe(401);
    expect(m.sdb).not.toHaveBeenCalled();
  });
  it("403 khi không có quyền investor-leads:view", async () => {
    m.phien.mockResolvedValue({ user: { id: "u1" } });
    m.quyen.mockResolvedValue(false);
    expect((await GET(req())).status).toBe(403);
    expect(m.quyen).toHaveBeenCalledWith("investor-leads:view");
    expect(m.sdb).not.toHaveBeenCalled();
  });
});
