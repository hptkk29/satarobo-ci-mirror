// @vitest-environment node
/**
 * [HOCON-CN-*] W8-3 chứng nhận của con: chỉ danh sách lõi trả (đã lọc theo con đang chọn); còn hiệu lực ⇒ tải PDF theo MÃ; thu hồi ⇒ không có đường tải; sai phụ huynh ⇒ 404.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  chungNhan: vi.fn(),
  coChung: { on: true },
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: M.notFound }));
vi.mock("@/lib/flags", () => ({ isElearningEnabled: () => M.coChung.on }));
vi.mock("@/lib/portal/hoc-online", () => ({ vaoHocOnline: async () => ({ tenCon: "Bé An", chungNhan: M.chungNhan }) }));

import ChungNhanOnlinePage from "./page";

const cn = (o: Record<string, unknown> = {}) => ({ code: "SRONAB12CD34", maHienThi: "SR-ON-AB12CD34", status: "ISSUED", courseName: "Robot cơ bản", courseCode: "ROBO-01", versionNumber: 1, finalScore: 90, issuedAt: new Date("2026-12-02T10:00:00Z"), ...o });
const ve = async () => renderToStaticMarkup(await ChungNhanOnlinePage());

beforeEach(() => {
  vi.clearAllMocks();
  M.coChung.on = true;
});

describe("[HOCON-CN-01] chứng nhận", () => {
  it("chưa có ⇒ khối «chưa có» THẬT", async () => {
    M.chungNhan.mockResolvedValue([]);
    const html = await ve();
    expect(html).toContain('data-testid="chung-nhan-trong"');
    expect(html).not.toContain('data-testid="chung-nhan"');
  });
  it("còn hiệu lực ⇒ nút tải PDF theo mã (route sẵn có), hiện mã hiển thị + điểm", async () => {
    M.chungNhan.mockResolvedValue([cn()]);
    const html = await ve();
    expect(html).toContain('href="/api/elearning/online/chung-nhan/SRONAB12CD34/pdf"');
    expect(html).toContain("SR-ON-AB12CD34");
    expect(html).toContain("điểm 90");
    expect(html).not.toMatch(/studentId/);
  });
  it("cờ CHUNG `ELEARNING_ENABLED` tắt (route PDF sẽ 404) ⇒ KHÔNG nút tải, nói thật lý do", async () => {
    M.coChung.on = false;
    M.chungNhan.mockResolvedValue([cn()]);
    const html = await ve();
    expect(html).not.toContain("/pdf");
    expect(html).toContain('data-testid="chung-nhan-pdf-tam-tat"');
  });
  it("THU HỒI ⇒ có nhãn, KHÔNG có nút tải", async () => {
    M.chungNhan.mockResolvedValue([cn({ status: "REVOKED" })]);
    const html = await ve();
    expect(html).toContain('data-testid="chung-nhan-thu-hoi"');
    expect(html).not.toContain("/pdf");
  });
  it("hai chứng nhận (một còn, một thu hồi) ⇒ chỉ bản còn có nút tải", async () => {
    M.chungNhan.mockResolvedValue([cn(), cn({ code: "SRONZZ99YY88", maHienThi: "SR-ON-ZZ99YY88", status: "REVOKED", courseName: "Khoá cũ" })]);
    const html = await ve();
    expect((html.match(/data-testid="chung-nhan-tai"/g) ?? []).length).toBe(1);
    expect(html).not.toContain("SRONZZ99YY88/pdf");
  });
  it("lõi trả null (sai phụ huynh) ⇒ 404", async () => {
    M.chungNhan.mockResolvedValue(null);
    await expect(ChungNhanOnlinePage()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
