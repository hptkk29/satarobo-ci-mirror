// @vitest-environment node
/**
 * [HOCON-MUCLUC-*] W8-2 mục lục khoá: bài mở được = liên kết; bài khoá (tuần tự) = dòng không bấm kèm lý do; hết hạn ⇒ chỉ tiến độ;
 * «Tiếp tục» trỏ đúng bài đang học; khoá không phải của con ⇒ 404; thu hồi ⇒ màn chặn.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  mucLuc: vi.fn(),
  khoaCuaCon: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: M.notFound }));
vi.mock("@/lib/portal/hoc-online", () => ({
  vaoHocOnline: async () => ({ tenCon: "Bé An", mucLuc: M.mucLuc, khoaCuaCon: M.khoaCuaCon }),
}));

import MucLucKhoaPage from "./page";

const TD = { tongBaiBatBuoc: 4, daXongBatBuoc: 1, phanTram: 25, duBaiBatBuoc: false, coThiCuoi: false, thiCuoiDat: false, hoanThanh: false };
const b = (o: Record<string, unknown>) => ({ stableId: "l1", title: "Bài 1", kind: "READ", chapterTitle: "Chương 1", required: true, durationSec: 120, trangThai: "NOT_STARTED", percent: 0, mo: { mo: true }, ...o });
const ok = (bai: ReturnType<typeof b>[], o: Record<string, unknown> = {}) => ({ ok: true, hetHan: false, tienDo: TD, bai, ...o });
const ve = async (courseId = "c1") => renderToStaticMarkup(await MucLucKhoaPage({ params: Promise.resolve({ courseId }) }));

beforeEach(() => {
  vi.clearAllMocks();
  M.khoaCuaCon.mockResolvedValue([{ courseId: "c1", name: "Robot cơ bản" }]);
  M.mucLuc.mockResolvedValue(ok([b({})]));
});

describe("[HOCON-MUCLUC-01] mục lục", () => {
  it("gom theo chương; tên khoá, tiến độ x/y; chỉ hỏi lõi bằng courseId (không studentId)", async () => {
    M.mucLuc.mockResolvedValue(ok([b({}), b({ stableId: "l2", title: "Bài 2", chapterTitle: "Chương 2" })]));
    const html = await ve();
    expect(html).toContain("Robot cơ bản");
    expect(html).toContain("Chương 1");
    expect(html).toContain("Chương 2");
    expect(html).toContain("1/4 bài bắt buộc");
    expect(M.mucLuc).toHaveBeenCalledWith("c1");
    expect(html).not.toMatch(/studentId/);
  });

  it("bài KHOÁ (tuần tự) ⇒ không là liên kết, có lý do thật; bài mở ⇒ liên kết", async () => {
    M.mucLuc.mockResolvedValue(ok([b({}), b({ stableId: "l2", title: "Bài 2", mo: { mo: false, lyDo: "BAI_TRUOC_CHUA_XONG" } })]));
    const html = await ve();
    expect((html.match(/data-testid="muc-luc-bai-mo"/g) ?? []).length).toBe(1);
    expect((html.match(/data-testid="muc-luc-bai-khoa"/g) ?? []).length).toBe(1);
    expect(html).toContain("Hoàn thành bài trước để mở bài này");
    expect(html).toContain('href="/portal/hoc-online/c1/bai/l1"');
    expect(html).not.toContain('href="/portal/hoc-online/c1/bai/l2"'); // bài khoá không có đường vào
  });

  it("«Tiếp tục» trỏ đúng bài ĐANG HỌC dở; chưa học gì ⇒ «Bắt đầu học» tới bài mở đầu tiên", async () => {
    M.mucLuc.mockResolvedValue(ok([b({ trangThai: "COMPLETED" }), b({ stableId: "l2", title: "Bài 2", trangThai: "NOT_STARTED" }), b({ stableId: "l3", title: "Bài 3", trangThai: "IN_PROGRESS", percent: 40 })]));
    const dangHoc = await ve();
    expect(dangHoc).toContain("Tiếp tục bài đang học");
    expect(dangHoc.match(/<a[^>]*data-testid="muc-luc-tiep-tuc"[^>]*>/)?.[0] ?? "").toContain("/bai/l3");
    M.mucLuc.mockResolvedValue(ok([b({}), b({ stableId: "l2", title: "Bài 2" })]));
    const moi = await ve();
    expect(moi).toContain("Bắt đầu học");
    expect(moi.match(/<a[^>]*data-testid="muc-luc-tiep-tuc"[^>]*>/)?.[0] ?? "").toContain("/bai/l1");
  });

  it("khoá HẾT HẠN ⇒ banner, KHÔNG liên kết bài nào, KHÔNG «Tiếp tục», vẫn thấy tiến độ + đường tới kết quả", async () => {
    M.mucLuc.mockResolvedValue(ok([b({ trangThai: "COMPLETED", mo: { mo: false, lyDo: "HET_HAN" } }), b({ stableId: "l2", title: "Bài 2", mo: { mo: false, lyDo: "HET_HAN" } })], { hetHan: true }));
    const html = await ve();
    expect(html).toContain('data-testid="muc-luc-het-han"');
    expect(html).not.toContain('data-testid="muc-luc-bai-mo"');
    expect(html).not.toContain('data-testid="muc-luc-tiep-tuc"');
    expect(html).not.toContain("Khoá đã hết hạn</span>"); // không lặp lý do trên từng dòng
    expect(html).toContain("1/4 bài bắt buộc");
    expect(html).toContain("/portal/hoc-online/c1/ket-qua");
  });

  it("khoá chưa có bài ⇒ nói thật", async () => {
    M.mucLuc.mockResolvedValue(ok([]));
    expect(await ve()).toContain('data-testid="muc-luc-trong"');
  });
});

describe("[HOCON-MUCLUC-02] cổng", () => {
  for (const ma of ["SAI_PHU_HUYNH", "KHONG_CO_QUYEN", "KHOA_CHUA_PHAT_HANH"]) {
    it(`${ma} ⇒ 404 (không để thăm dò mã khoá qua URL)`, async () => {
      M.mucLuc.mockResolvedValue({ ok: false, ma });
      await expect(ve()).rejects.toThrow("NEXT_NOT_FOUND");
    });
  }
  it("THU HỒI ⇒ màn chặn có lý do, không mục lục", async () => {
    M.mucLuc.mockResolvedValue({ ok: false, ma: "DA_THU_HOI" });
    const html = await ve();
    expect(html).toContain('data-testid="muc-luc-chan"');
    expect(html).toContain("thu hồi");
  });
  it("danh sách khoá null (sai phụ huynh) ⇒ 404; mã khoá rỗng ⇒ 404 trước khi gọi lõi", async () => {
    M.khoaCuaCon.mockResolvedValue(null);
    await expect(ve()).rejects.toThrow("NEXT_NOT_FOUND");
    M.mucLuc.mockClear();
    await expect(ve("")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(M.mucLuc).not.toHaveBeenCalled();
  });
});
