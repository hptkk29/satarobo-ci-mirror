// @vitest-environment node
/**
 * [HOCON-KQ-*] W8-3 kết quả + lịch sử (D23). Lõi quyết «được thấy gì»; trang chỉ chuyển đúng thứ lõi trả.
 * Hết hạn ⇒ vẫn xem lịch sử; bài khoá xem lại (`chiDiem`) ⇒ chỉ điểm; một bài lỗi không sập cả trang; sai phụ huynh ⇒ 404.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  mucLuc: vi.fn(),
  khoaCuaCon: vi.fn(),
  ketQuaCacLuot: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: M.notFound }));
vi.mock("@/lib/portal/hoc-online", () => ({
  vaoHocOnline: async () => ({ tenCon: "Bé An", mucLuc: M.mucLuc, khoaCuaCon: M.khoaCuaCon, ketQuaCacLuot: M.ketQuaCacLuot }),
}));

import KetQuaKhoaPage from "./page";

const TD = { tongBaiBatBuoc: 2, daXongBatBuoc: 1, phanTram: 50, duBaiBatBuoc: false, coThiCuoi: false, thiCuoiDat: false, hoanThanh: false };
const b = (stableId: string, kind: string) => ({ stableId, title: `Bài ${stableId}`, kind, chapterTitle: "Chương 1", required: true, durationSec: null, trangThai: "COMPLETED", percent: 100, mo: { mo: true } });
const ok = (bai: ReturnType<typeof b>[], hetHan = false) => ({ ok: true, hetHan, tienDo: TD, bai });
const luot = (o: Record<string, unknown> = {}) => ({ soLuot: 1, trangThai: "GRADED", nopLuc: new Date("2026-12-01T10:00:00Z"), ketQua: { scorePercent: 85, passed: true, daChamXong: true }, ...o });
const ve = async (courseId = "c1") => renderToStaticMarkup(await KetQuaKhoaPage({ params: Promise.resolve({ courseId }) }));

beforeEach(() => {
  vi.clearAllMocks();
  M.khoaCuaCon.mockResolvedValue([{ courseId: "c1", name: "Robot cơ bản" }]);
  M.mucLuc.mockResolvedValue(ok([b("r1", "READ"), b("q1", "QUIZ")]));
  M.ketQuaCacLuot.mockResolvedValue({ ok: true, luot: [luot()] });
});

describe("[HOCON-KQ-01] kết quả", () => {
  it("chỉ hỏi lõi cho bài ĐÁNH GIÁ (không READ/VIDEO); hiện điểm + đạt + nhãn lượt", async () => {
    M.mucLuc.mockResolvedValue(ok([b("r1", "READ"), b("v1", "VIDEO"), b("q1", "QUIZ"), b("a1", "ASSIGNMENT"), b("f1", "FINAL_EXAM")]));
    const html = await ve();
    expect(M.ketQuaCacLuot.mock.calls.map((c) => c[1])).toEqual(["q1", "a1", "f1"]);
    expect(M.ketQuaCacLuot.mock.calls.every((c) => c[0] === "c1")).toBe(true);
    expect(html).toContain("85%");
    expect(html).toContain("Đạt");
    expect(html).toContain("Lượt 1");
    expect(html).toContain("nộp 01/12/2026");
  });

  it("bài KHOÁ xem lại (`chiDiem`: lõi không trả chi tiết) ⇒ chỉ điểm, KHÔNG đúng/sai, KHÔNG đáp án", async () => {
    const html = await ve();
    expect(html).toContain("85%");
    expect(html).not.toContain("Đúng ");
    expect(html).not.toMatch(/dapAnDung|giaiThich|Đáp án/);
  });

  it("lõi cho xem đúng/sai ⇒ hiện «Đúng x/y câu» và vẫn KHÔNG vẽ đáp án đúng/giải thích", async () => {
    M.ketQuaCacLuot.mockResolvedValue({ ok: true, luot: [luot({ ketQua: { scorePercent: 67, passed: false, daChamXong: true, chiTiet: [{ id: "c1", dung: true, diem: 1, toiDa: 1, dapAnDung: { loai: "x" }, giaiThich: "BÍ MẬT" }, { id: "c2", dung: false, diem: 0, toiDa: 1 }, { id: "c3", dung: true, diem: 1, toiDa: 1 }] } })] });
    const html = await ve();
    expect(html).toContain("Đúng 2/3 câu");
    expect(html).toContain("Chưa đạt");
    expect(html).not.toContain("BÍ MẬT");
  });

  it("chưa làm / chờ chấm tay / hết giờ ⇒ nhãn thật, không điểm giả", async () => {
    M.mucLuc.mockResolvedValue(ok([b("q1", "QUIZ"), b("q2", "QUIZ"), b("q3", "QUIZ")]));
    M.ketQuaCacLuot
      .mockResolvedValueOnce({ ok: true, luot: [] })
      .mockResolvedValueOnce({ ok: true, luot: [luot({ trangThai: "SUBMITTED", ketQua: { scorePercent: 30, passed: null, daChamXong: false } })] })
      .mockResolvedValueOnce({ ok: true, luot: [luot({ trangThai: "EXPIRED", ketQua: null })] });
    const html = await ve();
    expect(html).toContain("Con chưa làm bài này.");
    expect(html).toContain("Chờ giáo viên chấm");
    expect(html).toContain("Hết giờ — không tính điểm");
    expect(html).not.toContain("30%");
  });

  it("khoá chưa có bài kiểm tra ⇒ nói thật", async () => {
    M.mucLuc.mockResolvedValue(ok([b("r1", "READ")]));
    expect(await ve()).toContain('data-testid="ket-qua-trong"');
    expect(M.ketQuaCacLuot).not.toHaveBeenCalled();
  });
});

describe("[HOCON-KQ-02] hết hạn / lỗi / cổng", () => {
  it("khoá HẾT HẠN ⇒ banner nói rõ vẫn xem lịch sử, và lịch sử VẪN hiện", async () => {
    M.mucLuc.mockResolvedValue(ok([b("q1", "QUIZ")], true));
    const html = await ve();
    expect(html).toContain('data-testid="ket-qua-het-han"');
    expect(html).toContain("85%");
  });
  it("một bài lỗi (lõi ném) ⇒ chỉ bài đó báo sự cố, các bài khác vẫn hiện", async () => {
    M.mucLuc.mockResolvedValue(ok([b("q1", "QUIZ"), b("q2", "QUIZ")]));
    M.ketQuaCacLuot.mockRejectedValueOnce(new Error("db down")).mockResolvedValueOnce({ ok: true, luot: [luot()] });
    const html = await ve();
    expect(html).toContain('data-testid="ket-qua-khong-xem"');
    expect(html).toContain("sự cố");
    expect(html).toContain("85%");
  });
  for (const ma of ["SAI_PHU_HUYNH", "KHONG_CO_QUYEN", "KHOA_CHUA_PHAT_HANH"]) {
    it(`${ma} ⇒ 404`, async () => {
      M.mucLuc.mockResolvedValue({ ok: false, ma });
      await expect(ve()).rejects.toThrow("NEXT_NOT_FOUND");
      expect(M.ketQuaCacLuot).not.toHaveBeenCalled();
    });
  }
  it("THU HỒI ⇒ màn chặn, không hỏi kết quả", async () => {
    M.mucLuc.mockResolvedValue({ ok: false, ma: "DA_THU_HOI" });
    const html = await ve();
    expect(html).toContain('data-testid="ket-qua-chan"');
    expect(M.ketQuaCacLuot).not.toHaveBeenCalled();
  });
  it("danh sách khoá null ⇒ 404; mã khoá rỗng ⇒ 404 trước khi gọi lõi", async () => {
    M.khoaCuaCon.mockResolvedValue(null);
    await expect(ve()).rejects.toThrow("NEXT_NOT_FOUND");
    M.mucLuc.mockClear();
    await expect(ve(" ")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(M.mucLuc).not.toHaveBeenCalled();
  });
});
