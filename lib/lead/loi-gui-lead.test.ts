/**
 * [LGL-*] Câu lỗi khi gửi phiếu `/api/leads` (QA TEST 06/12: form từng hiện nguyên «Failed to fetch»).
 * Phân loại theo NGUỒN lỗi (fetch từ chối / thân không phải JSON / máy chủ trả `error`), không theo chữ lỗi.
 */
import { describe, expect, it } from "vitest";
import { kiemPhanHoiLead, LoiMayChuLead, THONG_DIEP_LOI_HE_THONG, THONG_DIEP_LOI_KET_NOI, thongDiepLoiGuiLead } from "./loi-gui-lead";

const phanHoi = (status: number, than: string) => new Response(than, { status, headers: { "Content-Type": "application/json" } });

describe("[LGL] thông điệp lỗi gửi phiếu", () => {
  it("[LGL-01] fetch bị từ chối với chữ của BẤT KỲ trình duyệt nào ⇒ câu kết nối; không chứa chữ gốc", () => {
    for (const chu of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource.", "The network connection was lost."]) {
      const cau = thongDiepLoiGuiLead(new TypeError(chu));
      expect(cau).toBe(THONG_DIEP_LOI_KET_NOI);
      expect(cau).not.toContain(chu);
    }
    expect(thongDiepLoiGuiLead(new DOMException("aborted", "AbortError"))).toBe(THONG_DIEP_LOI_KET_NOI);
    expect(thongDiepLoiGuiLead("chuỗi lạ")).toBe(THONG_DIEP_LOI_KET_NOI);
  });

  it("[LGL-02] { ok: true } ⇒ không ném", async () => {
    await expect(kiemPhanHoiLead(phanHoi(200, JSON.stringify({ ok: true })))).resolves.toBeUndefined();
  });

  it("[LGL-03] máy chủ trả `error` đã biết ⇒ câu riêng; `error` lạ / thiếu ⇒ câu chung (không in chữ nội bộ)", async () => {
    const bat = async (status: number, than: unknown) => {
      try {
        await kiemPhanHoiLead(phanHoi(status, JSON.stringify(than)));
      } catch (e) {
        expect(e).toBeInstanceOf(LoiMayChuLead);
        return thongDiepLoiGuiLead(e);
      }
      throw new Error("phải ném");
    };
    expect(await bat(400, { ok: false, error: "Dữ liệu không hợp lệ" })).toMatch(/kiểm tra lại các ô/);
    expect(await bat(429, { ok: false, error: "Quá nhiều request, vui lòng thử lại sau 1 phút" })).toMatch(/đợi khoảng 1 phút/);
    expect(await bat(500, { ok: false, error: "Lỗi hệ thống" })).toBe(THONG_DIEP_LOI_HE_THONG);
    expect(await bat(500, { ok: false, error: "prisma P2002 unique constraint" })).toBe(THONG_DIEP_LOI_HE_THONG);
    expect(await bat(200, { ok: false })).toBe(THONG_DIEP_LOI_HE_THONG);
    expect(await bat(503, null)).toBe(THONG_DIEP_LOI_HE_THONG);
  });

  it("[LGL-04] thân KHÔNG phải JSON (trang 502 HTML của cổng) ⇒ LoiMayChuLead ⇒ câu chung, không phải câu mất mạng", async () => {
    const res = new Response("<html><body>502 Bad Gateway</body></html>", { status: 502, headers: { "Content-Type": "text/html" } });
    const loi = await kiemPhanHoiLead(res).catch((e: unknown) => e);
    expect(loi).toBeInstanceOf(LoiMayChuLead);
    expect(thongDiepLoiGuiLead(loi)).toBe(THONG_DIEP_LOI_HE_THONG);
  });

  it("[LGL-05] câu hiển thị không chứa chữ kỹ thuật / tiếng Anh", () => {
    for (const cau of [THONG_DIEP_LOI_KET_NOI, THONG_DIEP_LOI_HE_THONG]) expect(cau).not.toMatch(/fetch|request|error|Lỗi hệ thống/i);
  });
});
