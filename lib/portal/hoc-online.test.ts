// @vitest-environment node
/**
 * [HOCON-DB-*] Lớp nối «Học online» của cổng phụ huynh — chạy HÀM LÕI THẬT (`docKhoaOnlineCuaHocVien`, `ghiTienDoBai`) trên một `db` giả có dữ liệu của HAI con.
 * Khẳng định: (1) cờ tắt ⇒ 404 TRƯỚC khi đọc phiên/DB; (2) `parentUserId`/`studentId` chỉ từ phiên — cả khi nơi gọi cố nhét `studentId` khác; (3) con khác không bao giờ lọt vào kết quả;
 * (4) khoá hết hạn vẫn vào danh sách nhưng nhãn đúng; (5) client portal là `portalDb` (không `@/lib/db`).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => {
  const sessionIds = { parentUserId: "p-phien", studentId: "s-phien" };
  return {
    sessionIds,
    notFound: vi.fn(() => {
      throw new Error("NEXT_NOT_FOUND");
    }),
    batCo: { on: true },
    requireActiveStudent: vi.fn(async () => ({
      ctx: {
        parentUserId: sessionIds.parentUserId,
        children: [{ id: "s-phien" }, { id: "s-em" }],
        activeStudent: { id: sessionIds.studentId, name: "Bé An" },
      },
      studentId: sessionIds.studentId,
    })),
    portalDb: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
  };
});

vi.mock("next/navigation", () => ({ notFound: M.notFound }));
vi.mock("@/lib/flags", () => ({ isElearningOnlineEnabled: () => M.batCo.on }));
vi.mock("@/lib/portal/session", () => ({ requireActiveStudent: M.requireActiveStudent }));
vi.mock("@/lib/portal/db", () => ({ portalDb: M.portalDb }));
vi.mock("@/lib/db", () => ({ db: {} }));

import { dungKhoaView } from "./hoc-online-thuan";
import { vaoHocOnline } from "./hoc-online";

const NOW_PLUS = (ngay: number) => new Date(Date.now() + ngay * 86_400_000);
const course = (code: string) => ({ code, name: `Khoá ${code}`, slug: code, coverImageKey: `online/cover/${code}`, renewalEnabled: true, publishedVersionId: null });

beforeEach(() => {
  vi.clearAllMocks();
  M.batCo.on = true;
  // Con thuộc phụ huynh: CHỈ (id = s-phien | s-em) ∧ parentUserId = p-phien.
  M.findFirst.mockImplementation(async ({ where }: { where: { id: string; parentUserId: string } }) =>
    where.parentUserId === "p-phien" && ["s-phien", "s-em"].includes(where.id) ? { id: where.id } : null,
  );
  // Quyền học: s-phien có 1 khoá HẾT HẠN; s-em có khoá còn hạn (khác con đang chọn ⇒ KHÔNG được lọt vào danh sách của s-phien); s-nguoi-la của phụ huynh khác.
  M.findMany.mockImplementation(async ({ where }: { where: { studentId: string } }) => {
    const kho: Record<string, unknown[]> = {
      "s-phien": [{ id: "q1", courseId: "c-het", expiresAt: NOW_PLUS(-3), status: "ACTIVE", course: course("HET") }],
      "s-em": [{ id: "q2", courseId: "c-em", expiresAt: NOW_PLUS(200), status: "ACTIVE", course: course("EM") }],
      "s-nguoi-la": [{ id: "q3", courseId: "c-la", expiresAt: null, status: "ACTIVE", course: course("LA") }],
    };
    return kho[where.studentId] ?? [];
  });
  M.portalDb.mockReturnValue({ student: { findFirst: M.findFirst }, onlEntitlement: { findMany: M.findMany } });
});

describe("[HOCON-DB-01] cờ ELEARNING_ONLINE_ENABLED", () => {
  it("TẮT ⇒ notFound TRƯỚC khi đọc phiên và trước khi tạo client DB", async () => {
    M.batCo.on = false;
    await expect(vaoHocOnline()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(M.requireActiveStudent).not.toHaveBeenCalled();
    expect(M.portalDb).not.toHaveBeenCalled();
  });
});

describe("[HOCON-DB-02] danh tính chỉ từ phiên", () => {
  it("client là portalDb với parentUserId + id MỌI con của phụ huynh", async () => {
    await vaoHocOnline();
    expect(M.portalDb).toHaveBeenCalledWith({ parentUserId: "p-phien", childIds: ["s-phien", "s-em"] });
  });

  it("danh sách khoá của con đang chọn: kiểm sở hữu bằng (id, parentUserId) của PHIÊN rồi chỉ đọc quyền học của con đó", async () => {
    const hv = await vaoHocOnline();
    const ds = await hv.khoaCuaCon();
    expect(M.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "s-phien", parentUserId: "p-phien", deletedAt: null } }));
    expect(M.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ studentId: "s-phien" }) }));
    expect(ds?.map((k) => k.courseId)).toEqual(["c-het"]); // KHÔNG có c-em (con khác của cùng phụ huynh) và KHÔNG có c-la
  });

  it("không có tham số nào cho phép nơi gọi đổi con: `studentId` nhét thêm lúc chạy bị phiên đè", async () => {
    const hv = await vaoHocOnline();
    // Giả lập action bị gọi thẳng với dữ liệu thô có `studentId` của người lạ.
    // Qua cổng sở hữu rồi lõi chạm bảng quyền học mà `db` giả không có ⇒ có thể ném: chỉ quan tâm cổng sở hữu đã hỏi AI.
    await hv.ghiTienDo({ courseId: "c-het", lessonStableId: "l1", daDoc: true, studentId: "s-nguoi-la", parentUserId: "p-ke-khac" } as never).catch(() => undefined);
    expect(M.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "s-phien", parentUserId: "p-phien", deletedAt: null } }));
    expect(M.findFirst).not.toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: "s-nguoi-la" }) }));
    expect(M.findFirst).not.toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ parentUserId: "p-ke-khac" }) }));
  });

  it("con không thuộc phụ huynh (mất liên kết giữa chừng) ⇒ lõi trả null/SAI_PHU_HUYNH — trang gọi notFound, không lộ dữ liệu", async () => {
    M.findFirst.mockResolvedValue(null);
    const hv = await vaoHocOnline();
    expect(await hv.khoaCuaCon()).toBeNull();
    expect(M.findMany).not.toHaveBeenCalled();
    expect(await hv.ghiTienDo({ courseId: "c-het", lessonStableId: "l1", daDoc: true })).toEqual({ ok: false, ma: "SAI_PHU_HUYNH" });
    expect(await hv.mucLuc("c-het")).toEqual({ ok: false, ma: "SAI_PHU_HUYNH" });
    expect(await hv.noiDungBai("c-het", "l1")).toEqual({ ok: false, ma: "SAI_PHU_HUYNH" });
    expect(await hv.chungNhan()).toBeNull();
  });
});

describe("[HOCON-DB-04] chứng nhận chỉ của con đang chọn", () => {
  it("lõi đọc `OnlCertificate` theo studentId của PHIÊN; chứng nhận của anh/chị em hay người lạ không lọt vào", async () => {
    const cert = (code: string) => ({ code, status: "ISSUED", courseName: "Khoá", courseCode: "K", versionNumber: 1, finalScore: 80, issuedAt: new Date("2026-12-01T00:00:00Z") });
    const kho: Record<string, unknown[]> = { "s-phien": [cert("SRONCUACON")], "s-em": [cert("SRONCUAEM")], "s-nguoi-la": [cert("SRONLA")] };
    const findCert = vi.fn(async ({ where }: { where: { studentId: string } }) => kho[where.studentId] ?? []);
    M.portalDb.mockReturnValue({ student: { findFirst: M.findFirst }, onlCertificate: { findMany: findCert } });
    const ds = await (await vaoHocOnline()).chungNhan();
    expect(ds?.map((c) => c.code)).toEqual(["SRONCUACON"]);
    expect(findCert).toHaveBeenCalledWith(expect.objectContaining({ where: { studentId: "s-phien" } }));
  });
});

describe("[HOCON-DB-03] khoá hết hạn", () => {
  it("vẫn có trong danh sách, trạng thái HET_HAN, nhãn nói chỉ xem tiến độ/kết quả, nút «Xem tiến độ»", async () => {
    const hv = await vaoHocOnline();
    const ds = (await hv.khoaCuaCon()) ?? [];
    expect(ds).toHaveLength(1);
    expect(ds[0]!.trangThai).toBe("HET_HAN");
    const v = dungKhoaView(ds[0]!);
    expect(v.hetHan).toBe(true);
    expect(v.han.muc).toBe("het");
    expect(v.han.nhan).toContain("chỉ xem tiến độ và kết quả");
    expect(JSON.stringify(v)).not.toContain("online/cover/"); // khoá R2 ảnh bìa không sang tầng vẽ
  });
});
