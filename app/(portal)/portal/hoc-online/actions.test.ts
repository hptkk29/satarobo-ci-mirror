// @vitest-environment node
/**
 * [HOCON-ACT-*] W8-2 Server Action ghi tiến độ bài đọc: cờ + phiên đi TRƯỚC; đầu vào Zod strict (không `studentId`, không `percent`); sai phụ huynh ⇒ 404;
 * hết hạn / bài chưa mở ⇒ báo đúng lý do, không giả vờ đã ghi.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  vao: vi.fn(),
  chan: vi.fn(),
  phien: vi.fn(),
  ghiTienDo: vi.fn(),
  revalidate: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: M.notFound }));
vi.mock("next/cache", () => ({ revalidatePath: M.revalidate }));
vi.mock("@/lib/portal/hoc-online", () => ({ vaoHocOnline: M.vao, chanKhiOnlineTat: M.chan }));
vi.mock("@/lib/portal/session", () => ({ requireActiveStudent: M.phien }));

import { danhDauDaDocAction } from "./actions";

beforeEach(() => {
  vi.clearAllMocks();
  M.chan.mockReturnValue(undefined);
  M.phien.mockResolvedValue({ studentId: "s1" });
  M.vao.mockResolvedValue({ ghiTienDo: M.ghiTienDo });
  M.ghiTienDo.mockResolvedValue({ ok: true, trangThai: "COMPLETED", percent: 100, vuaHoanThanhBai: true, tienDo: { phanTram: 50 }, vuaHoanThanhKhoa: false });
});

describe("[HOCON-ACT-01] cổng đầu hàm", () => {
  it("cờ tắt / phiên sai (vaoHocOnline ném) ⇒ KHÔNG chạm lõi", async () => {
    M.vao.mockRejectedValue(new Error("NEXT_NOT_FOUND"));
    await expect(danhDauDaDocAction({ courseId: "c1", lessonStableId: "l1" })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(M.ghiTienDo).not.toHaveBeenCalled();
  });
  it("cờ tắt ⇒ 404 TRƯỚC khi đọc phiên; phiên không hợp lệ ⇒ không chạm lõi", async () => {
    M.chan.mockImplementation(() => {
      throw new Error("NEXT_NOT_FOUND");
    });
    await expect(danhDauDaDocAction({ courseId: "c1", lessonStableId: "l1" })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(M.phien).not.toHaveBeenCalled();
    M.chan.mockReturnValue(undefined);
    M.phien.mockRejectedValue(new Error("REDIRECT"));
    await expect(danhDauDaDocAction({ courseId: "c1", lessonStableId: "l1" })).rejects.toThrow("REDIRECT");
    expect(M.vao).not.toHaveBeenCalled();
    expect(M.ghiTienDo).not.toHaveBeenCalled();
  });
  it("vaoHocOnline được gọi TRƯỚC khi đọc đầu vào", async () => {
    await danhDauDaDocAction("không phải object");
    expect(M.vao).toHaveBeenCalledTimes(1);
  });
});

describe("[HOCON-ACT-02] đầu vào strict", () => {
  for (const [ten, input] of [
    ["thừa `studentId` (không nhận danh tính từ client)", { courseId: "c1", lessonStableId: "l1", studentId: "s-khac" }],
    ["thừa `percent` (không cho tự khai % video)", { courseId: "c1", lessonStableId: "l1", percent: 100 }],
    ["thừa `parentUserId`", { courseId: "c1", lessonStableId: "l1", parentUserId: "p-khac" }],
    ["thiếu lessonStableId", { courseId: "c1" }],
    ["id rỗng", { courseId: "  ", lessonStableId: "l1" }],
    ["null", null],
  ] as const) {
    it(`từ chối: ${ten}`, async () => {
      const r = await danhDauDaDocAction(input);
      expect(r).toMatchObject({ ok: false, loai: "khong-hop-le" });
      expect(M.ghiTienDo).not.toHaveBeenCalled();
    });
  }
});

describe("[HOCON-ACT-03] kết quả", () => {
  it("thành công ⇒ gọi lõi với đúng {courseId, lessonStableId, daDoc:true} và làm mới trang", async () => {
    const r = await danhDauDaDocAction({ courseId: " c1 ", lessonStableId: "l1" });
    expect(M.ghiTienDo).toHaveBeenCalledWith({ courseId: "c1", lessonStableId: "l1", daDoc: true });
    expect(r).toEqual({ ok: true, phanTramKhoa: 50, vuaHoanThanhKhoa: false });
    expect(M.revalidate).toHaveBeenCalledWith("/portal/hoc-online", "layout");
  });
  it("SAI_PHU_HUYNH / bài ẩn ⇒ notFound", async () => {
    for (const ma of ["SAI_PHU_HUYNH", "BAI_DA_AN", "BAI_KHONG_TON_TAI"]) {
      M.ghiTienDo.mockResolvedValueOnce({ ok: false, ma });
      await expect(danhDauDaDocAction({ courseId: "c1", lessonStableId: "l1" })).rejects.toThrow("NEXT_NOT_FOUND");
    }
    expect(M.revalidate).not.toHaveBeenCalled();
  });
  it("HẾT HẠN / bài chưa mở ⇒ báo đúng lý do, KHÔNG làm mới như đã ghi", async () => {
    M.ghiTienDo.mockResolvedValueOnce({ ok: false, ma: "HET_HAN" });
    expect(await danhDauDaDocAction({ courseId: "c1", lessonStableId: "l1" })).toMatchObject({ ok: false, loai: "chan", thongBao: expect.stringContaining("hết hạn") });
    M.ghiTienDo.mockResolvedValueOnce({ ok: false, ma: "BAI_CHUA_MO" });
    expect(await danhDauDaDocAction({ courseId: "c1", lessonStableId: "l1" })).toMatchObject({ ok: false, loai: "chan", thongBao: expect.stringContaining("chưa mở") });
    M.ghiTienDo.mockResolvedValueOnce({ ok: false, ma: "CAI_DAT_KHONG_HOP_LE" });
    expect(await danhDauDaDocAction({ courseId: "c1", lessonStableId: "l1" })).toMatchObject({ ok: false, loai: "loi-he-thong" });
    expect(M.revalidate).not.toHaveBeenCalled();
  });
});
