// @vitest-environment node
/**
 * [HOCON-ACT-*] Server Action ghi tiến độ bài đọc (W8-2) và bài VIDEO (13/12): cờ + phiên đi TRƯỚC; đầu vào Zod strict (không `studentId`; bài đọc không `percent`; video bắt buộc phiên xem); sai phụ huynh ⇒ 404;
 * hết hạn / bài chưa mở ⇒ báo đúng lý do, không giả vờ đã ghi.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  vao: vi.fn(),
  chan: vi.fn(),
  phien: vi.fn(),
  ghiTienDo: vi.fn(),
  ghiTienDoVideo: vi.fn(),
  revalidate: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: M.notFound }));
vi.mock("next/cache", () => ({ revalidatePath: M.revalidate }));
vi.mock("@/lib/portal/hoc-online", () => ({ vaoHocOnline: M.vao, chanKhiOnlineTat: M.chan }));
vi.mock("@/lib/portal/session", () => ({ requireActiveStudent: M.phien }));

import { danhDauDaDocAction, ghiTienDoVideoAction } from "./actions";

beforeEach(() => {
  vi.clearAllMocks();
  M.chan.mockReturnValue(undefined);
  M.phien.mockResolvedValue({ studentId: "s1" });
  M.vao.mockResolvedValue({ ghiTienDo: M.ghiTienDo, ghiTienDoVideo: M.ghiTienDoVideo });
  M.ghiTienDoVideo.mockResolvedValue({ ok: true, trangThai: "IN_PROGRESS", percent: 40, vuaHoanThanhBai: false, tienDo: { phanTram: 10 }, vuaHoanThanhKhoa: false });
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

describe("[HOCON-ACT-04] tiến độ VIDEO — trình duyệt báo, máy chủ kẹp", () => {
  const PH = "phien-xem-ky-gia.abcdefghijklmnopqrstuvwxyz";
  const dung = { courseId: "c1", lessonStableId: "l1", percent: 40, phienXem: PH };
  it("cờ tắt ⇒ 404 TRƯỚC phiên; phiên sai ⇒ không chạm lõi", async () => {
    M.chan.mockImplementation(() => {
      throw new Error("NEXT_NOT_FOUND");
    });
    await expect(ghiTienDoVideoAction(dung)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(M.phien).not.toHaveBeenCalled();
    M.chan.mockReturnValue(undefined);
    M.phien.mockRejectedValue(new Error("REDIRECT"));
    await expect(ghiTienDoVideoAction(dung)).rejects.toThrow("REDIRECT");
    expect(M.ghiTienDoVideo).not.toHaveBeenCalled();
  });
  for (const [ten, input] of [
    ["thừa `studentId`", { ...dung, studentId: "s-khac" }],
    ["thiếu phiên xem (không nhận % trần)", { courseId: "c1", lessonStableId: "l1", percent: 40 }],
    ["% vượt 100", { ...dung, percent: 101 }],
    ["% âm", { ...dung, percent: -1 }],
    ["% lẻ", { ...dung, percent: 40.5 }],
    ["thừa `daDoc`", { ...dung, daDoc: true }],
  ] as const) {
    it(`từ chối: ${ten}`, async () => {
      expect(await ghiTienDoVideoAction(input)).toMatchObject({ ok: false, loai: "khong-hop-le" });
      expect(M.ghiTienDoVideo).not.toHaveBeenCalled();
    });
  }
  it("hợp lệ ⇒ chuyển nguyên {courseId, lessonStableId, percent, phienXem} cho lõi; chưa xong ⇒ không làm mới trang", async () => {
    const r = await ghiTienDoVideoAction(dung);
    expect(M.ghiTienDoVideo).toHaveBeenCalledWith(dung);
    expect(r).toEqual({ ok: true, daXong: false, vuaHoanThanhBai: false, phanTramDaGhi: 40 });
    expect(M.revalidate).not.toHaveBeenCalled();
  });
  it("vừa hoàn thành bài ⇒ báo xong nhưng KHÔNG revalidate giữa lúc xem (khoá «không xem lại» sẽ gỡ trình phát)", async () => {
    M.ghiTienDoVideo.mockResolvedValueOnce({ ok: true, trangThai: "COMPLETED", percent: 92, vuaHoanThanhBai: true, tienDo: { phanTram: 20 }, vuaHoanThanhKhoa: false });
    expect(await ghiTienDoVideoAction(dung)).toEqual({ ok: true, daXong: true, vuaHoanThanhBai: true, phanTramDaGhi: 92 });
    expect(M.revalidate).not.toHaveBeenCalled();
  });
  it("phiên xem không hợp lệ ⇒ «phiên cũ», không notFound", async () => {
    M.ghiTienDoVideo.mockResolvedValueOnce({ ok: false, ma: "PHIEN_XEM_KHONG_HOP_LE" });
    expect(await ghiTienDoVideoAction(dung)).toMatchObject({ ok: false, loai: "phien-cu" });
  });
  it("sai phụ huynh ⇒ notFound; hết hạn ⇒ báo chặn", async () => {
    M.ghiTienDoVideo.mockResolvedValueOnce({ ok: false, ma: "SAI_PHU_HUYNH" });
    await expect(ghiTienDoVideoAction(dung)).rejects.toThrow("NEXT_NOT_FOUND");
    M.ghiTienDoVideo.mockResolvedValueOnce({ ok: false, ma: "HET_HAN" });
    expect(await ghiTienDoVideoAction(dung)).toMatchObject({ ok: false, loai: "chan" });
  });
});
