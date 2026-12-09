import { beforeEach, describe, expect, it, vi } from "vitest";

// [NHK] Cron nhắc sắp hết khoá — sale chỉ nhận học viên MÌNH, quản lý cơ sở có chuông riêng (03/12/2026).
// Hàm đếm `getNearingEndEnrollments` đã có test riêng; ở đây khoá luật NGƯỜI NHẬN + TẦNG gấp.

const notifyStaff = vi.fn(async (_p: unknown) => 1);
const quanLyCoSo = vi.fn(async (centerId: string) => (centerId === "cs1" ? ["ql1"] : []));
const getNearing = vi.fn();
const findMany = vi.fn();

vi.mock("@/lib/cron/auth", () => ({ verifyCronAuth: () => true }));
vi.mock("@/lib/notifications/notify", () => ({ notifyStaff: (p: unknown) => notifyStaff(p) }));
vi.mock("@/lib/notifications/nguoi-nhan-phia-sale", () => ({ quanLyCoSo: (c: string) => quanLyCoSo(c) }));
vi.mock("@/lib/students/renewal", async (orig) => ({
  ...(await orig<typeof import("@/lib/students/renewal")>()),
  getNearingEndEnrollments: (...a: unknown[]) => getNearing(...a),
}));
vi.mock("@/lib/db", () => ({ db: { enrollment: { findMany: (...a: unknown[]) => findMany(...a) } } }));

const item = (id: string, remaining: number, centerId: string | null) => ({
  enrollmentId: id, studentId: `s-${id}`, studentName: `HV ${id}`, classId: "c", className: "Lớp A",
  courseName: "K", centerName: "CS", centerId, total: 48, attended: 48 - remaining, remaining, expectedEndDate: null,
});

const goi = async () => {
  const { GET } = await import("./route");
  const res = await GET(new Request("http://x/api/cron/nhac-sap-het-khoa") as never);
  return (await res.json()) as { stats: Record<string, number> };
};
const lanGui = () => notifyStaff.mock.calls.map((c) => c[0] as { userIds: string[]; dedupeKey: string; title: string; body: string });

describe("[NHK] cron nhắc sắp hết khoá", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findMany.mockResolvedValue([
      { id: "e1", saleId: "saleA", sale: { name: "Sale A" } },
      { id: "e2", saleId: "saleB", sale: { name: "Sale B" } },
      { id: "e3", saleId: null, sale: null },
    ]);
  });

  it("[NHK-01] mỗi sale CHỈ nhận học viên của mình; ghi danh không sale được đếm, quản lý vẫn nhận", async () => {
    getNearing.mockResolvedValue([item("e1", 2, "cs1"), item("e2", 2, "cs1"), item("e3", 2, "cs1")]);
    const { stats } = await goi();
    const sale = lanGui().filter((g) => g.dedupeKey.startsWith("renewal:sap-het:"));
    expect(sale.map((g) => [g.dedupeKey, g.userIds])).toEqual([
      ["renewal:sap-het:e1:sap", ["saleA"]],
      ["renewal:sap-het:e2:sap", ["saleB"]],
    ]);
    expect(stats).toMatchObject({ daNhacSale: 2, khongCoSale: 1, daNhacQuanLy: 3 });
  });

  it("[NHK-02] quản lý cơ sở có chuông RIÊNG (khoá khác sale), thấy tên sale phụ trách hoặc «chưa có»", async () => {
    getNearing.mockResolvedValue([item("e1", 2, "cs1"), item("e3", 2, "cs1")]);
    await goi();
    const ql = lanGui().filter((g) => g.dedupeKey.startsWith("renewal:sap-het-ql:"));
    expect(ql).toHaveLength(2);
    expect(ql.every((g) => g.userIds.length === 1 && g.userIds[0] === "ql1")).toBe(true);
    expect(ql[0]!.body).toContain("Sale A");
    expect(ql[1]!.body).toContain("chưa có");
  });

  it("[NHK-03] cơ sở không có quản lý ⇒ KHÔNG gửi cho ai khác, và đếm khongCoQuanLy", async () => {
    getNearing.mockResolvedValue([item("e1", 2, "cs2")]);
    const { stats } = await goi();
    expect(lanGui().some((g) => g.dedupeKey.startsWith("renewal:sap-het-ql:"))).toBe(false);
    expect(stats.khongCoQuanLy).toBe(1);
  });

  it("[NHK-04] còn 1 buổi ⇒ tầng GẤP (khoá `:gap`, tiêu đề «Gấp»); còn 2 buổi ⇒ `:sap`", async () => {
    getNearing.mockResolvedValue([item("e1", 1, "cs1"), item("e2", 2, "cs1")]);
    await goi();
    const sale = lanGui().filter((g) => g.dedupeKey.startsWith("renewal:sap-het:"));
    expect(sale[0]!.dedupeKey).toBe("renewal:sap-het:e1:gap");
    expect(sale[0]!.title.startsWith("Gấp:")).toBe(true);
    expect(sale[1]!.dedupeKey).toBe("renewal:sap-het:e2:sap");
  });

  it("[NHK-05] ngưỡng lấy từ cấu hình (không truyền threshold cứng vào hàm đếm)", async () => {
    getNearing.mockResolvedValue([]);
    await goi();
    expect(getNearing).toHaveBeenCalledWith();
  });
});
