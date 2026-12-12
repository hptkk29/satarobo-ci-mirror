// @vitest-environment node
/**
 * [HOCON-PAGE-*] W8-1 «Khoá online của con»: danh sách + nhãn hạn + trạng thái trống thật. Không DB: `vaoHocOnline` được thay bằng bản giả
 * (lớp nối đã có test riêng ở lib/portal/hoc-online.test.ts, chạy hàm lõi thật).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { KhoaCuaHocVien } from "@/lib/elearning-online/hoc-tap";

const M = vi.hoisted(() => ({
  khoaCuaCon: vi.fn(),
  soCon: { n: 1 },
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: M.notFound }));
vi.mock("@/lib/portal/hoc-online", () => ({
  vaoHocOnline: async () => ({ tenCon: "Bé An", soCon: M.soCon.n, khoaCuaCon: M.khoaCuaCon }),
}));

import HocOnlinePage from "./page";

const khoa = (o: Partial<KhoaCuaHocVien> = {}): KhoaCuaHocVien => ({
  courseId: "c1",
  code: "ROBO-01",
  name: "Robot cơ bản",
  slug: "robot-co-ban",
  coverImageKey: "online/cover/khoa-r2-bi-mat.png",
  trangThai: "CON_HAN",
  hetHan: new Date("2026-12-31T10:00:00Z"),
  conLaiNgay: 28,
  tienDo: { tongBaiBatBuoc: 10, daXongBatBuoc: 4, phanTram: 40, duBaiBatBuoc: false, coThiCuoi: false, thiCuoiDat: false, hoanThanh: false },
  choPhepGiaHan: true,
  ...o,
});
const ve = async () => renderToStaticMarkup(await HocOnlinePage());

beforeEach(() => {
  vi.clearAllMocks();
  M.soCon.n = 1;
});

describe("[HOCON-PAGE-01] W8-1 danh sách khoá", () => {
  it("chưa có khoá ⇒ khối «chưa có» THẬT (không khoá mẫu), vẫn có đường tới chứng nhận", async () => {
    M.khoaCuaCon.mockResolvedValue([]);
    const html = await ve();
    expect(html).toContain("Con chưa có khoá học online nào");
    expect(html).toContain('data-testid="hoc-online-trong"');
    expect(html).not.toContain('data-testid="hoc-online-khoa"');
    expect(html).toContain("/portal/hoc-online/chung-nhan");
  });

  it("còn hạn ⇒ nhãn còn hạn, nút «Vào học», tiến độ x/y, không dùng studentId trên URL", async () => {
    M.khoaCuaCon.mockResolvedValue([khoa()]);
    const html = await ve();
    expect(html).toContain("Robot cơ bản");
    expect(html).toContain("Còn hạn đến 31/12/2026");
    expect(html).toContain("Vào học");
    expect(html).toContain("4/10 bài bắt buộc");
    expect(html).toContain('href="/portal/hoc-online/c1"');
    expect(html).toContain('href="/portal/hoc-online/c1/ket-qua"');
    expect(html).not.toMatch(/studentId|s-phien/);
  });

  it("HẾT HẠN ⇒ nhãn «Đã hết hạn … chỉ xem tiến độ và kết quả», nút «Xem tiến độ» (không «Vào học»), gợi ý gia hạn qua trung tâm", async () => {
    M.khoaCuaCon.mockResolvedValue([khoa({ trangThai: "HET_HAN", conLaiNgay: 0, hetHan: new Date("2026-11-30T10:00:00Z") })]);
    const html = await ve();
    expect(html).toContain("Đã hết hạn ngày 30/11/2026");
    expect(html).toContain("chỉ xem tiến độ và kết quả");
    expect(html).toContain("Xem tiến độ");
    expect(html).not.toContain("Vào học");
    expect(html).toContain("liên hệ trung tâm để gia hạn");
  });

  it("sắp hết hạn ⇒ nhãn số ngày còn lại; hoàn thành ⇒ «Đã hoàn thành»; chưa phát hành ⇒ không thanh tiến độ giả", async () => {
    M.khoaCuaCon.mockResolvedValue([
      khoa({ courseId: "a", trangThai: "SAP_HET_HAN", conLaiNgay: 5 }),
      khoa({ courseId: "b", tienDo: { tongBaiBatBuoc: 3, daXongBatBuoc: 3, phanTram: 100, duBaiBatBuoc: true, coThiCuoi: false, thiCuoiDat: false, hoanThanh: true } }),
      khoa({ courseId: "c", tienDo: null }),
    ]);
    const html = await ve();
    expect(html).toContain("Còn 5 ngày (đến 31/12/2026)");
    expect(html).toContain("Đã hoàn thành");
    expect(html).toContain("Khoá chưa phát hành nội dung.");
    expect((html.match(/role="progressbar"/g) ?? []).length).toBe(2);
  });

  it("khoá CHƯA PHÁT HÀNH (mục lục sẽ 404) ⇒ KHÔNG có nút «Vào học»/«Kết quả» trỏ vào chỗ chết; khoá đã phát hành vẫn có", async () => {
    M.khoaCuaCon.mockResolvedValue([khoa({ courseId: "chua-ph", tienDo: null })]);
    const chua = await ve();
    expect(chua).not.toContain("/portal/hoc-online/chua-ph");
    expect(chua).not.toContain("Vào học");
    M.khoaCuaCon.mockResolvedValue([khoa({ courseId: "da-ph" })]);
    const da = await ve();
    expect(da).toContain('href="/portal/hoc-online/da-ph"');
    expect(da).toContain('href="/portal/hoc-online/da-ph/ket-qua"');
  });

  it("KHÔNG đưa khoá R2 của ảnh bìa ra HTML", async () => {
    M.khoaCuaCon.mockResolvedValue([khoa()]);
    const html = await ve();
    expect(html).not.toContain("khoa-r2-bi-mat");
    expect(html).not.toContain("online/cover");
  });

  it("nhiều con ⇒ nhắc đổi con ở menu; một con ⇒ không nhắc", async () => {
    M.khoaCuaCon.mockResolvedValue([]);
    expect(await ve()).not.toContain("đổi con");
    M.soCon.n = 2;
    expect(await ve()).toContain("đổi con");
  });

  it("lõi trả null (sai phụ huynh) ⇒ notFound, không vẽ gì", async () => {
    M.khoaCuaCon.mockResolvedValue(null);
    await expect(HocOnlinePage()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
