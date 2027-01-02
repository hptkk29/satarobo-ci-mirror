// @vitest-environment node
/** [GGD-CONG] Trang chủ Cổng ghi `portal_entry` cho phụ huynh, kể cả người CHƯA có con (bị `requireActiveStudent` chuyển đi); người không phải phụ huynh thì không. */
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ ctx: vi.fn(), hen: vi.fn() }));
vi.mock("@/lib/portal/session", () => ({ getPortalContext: m.ctx, requireActiveStudent: async () => { throw new Error("NEXT_REDIRECT"); } }));
vi.mock("@/lib/goc-gia-dinh/server/su-kien-may-chu", () => ({ henGhiSuKien: m.hen }));
for (const [p, x] of [["learning", "getStudentClasses"], ["tong-quan", "getTongQuan"]] as const) vi.doMock(`@/lib/portal/${p}`, () => ({ [x]: vi.fn() }));
vi.mock("@/lib/portal/dashboard", () => ({ getParentDashboard: vi.fn(), getStudentDashboard: vi.fn() }));
vi.mock("@/components/portal/tong-quan-page", () => ({ TongQuanPage: () => null }));
vi.mock("@/lib/portal/khuyen-mai-ph", () => ({ docKhuyenMaiChoPhuHuynh: vi.fn(), docMaCoSo: vi.fn() }));
vi.mock("@/lib/chat/dm", () => ({ listSalesForParent: vi.fn() }));

beforeEach(() => void m.hen.mockReset());
it.each([
  ["phụ huynh chưa có con", { children: [], activeStudent: null }, 1],
  ["không phải phiên phụ huynh", null, 0],
  ["đang ở chế độ học sinh", { children: [{}], activeStudent: {}, cheDo: "hoc-sinh" }, 0],
])("%s", async (_t, ctx, lan) => {
  m.ctx.mockResolvedValue(ctx);
  const Page = (await import("./page")).default;
  await expect(Page()).rejects.toThrow("NEXT_REDIRECT");
  expect(m.hen.mock.calls).toEqual(Array(lan).fill(["portal_entry", "chung"]));
});
