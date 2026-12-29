// @vitest-environment jsdom
// [SK-BCV] Hai mức của báo cáo: 🔴 cảnh báo an toàn luôn thấy ngay, không chỉ nằm trong phần mở rộng.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HO_SO_LAN, NGAY_MAU } from "@/lib/suc-khoe/bao-cao/ho-so-mau";
import { taoBaoCao, type HoSoBaoCao } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";
import { BaoCaoView } from "./bao-cao-view";

afterEach(cleanup);
/** Chữ của mức 1 = cả báo cáo trừ phần mở rộng. */
function muc1(doi: Partial<HoSoBaoCao>): string {
  render(<BaoCaoView ten="Lan" bc={taoBaoCao({ ...HO_SO_LAN, ...doi }, NGAY_MAU)!} />);
  const b = screen.getByTestId("bao-cao-suc-khoe").cloneNode(true) as HTMLElement;
  b.querySelectorAll("details").forEach((d) => d.remove());
  return b.textContent!;
}
const tl = HO_SO_LAN.tl;

describe("[SK-BCV]", () => {
  it("số đo khác nhiều so với cùng tuổi: nói đủ, kèm việc đưa bác sĩ xem", () => {
    const chu = muc1({ do: { ngay: NGAY_MAU, cao: 105, nang: 15 } });
    for (const x of ["Mang số đo này cho bác sĩ nhi xem", "Một lần đo chưa nói lên điều gì", "Mang các lần đo tới trạm y tế hoặc bác sĩ nhi"]) expect(chu).toContain(x);
  });
  it("dị ứng: thấy ngay việc lọc không bảo đảm hết, đọc nhãn, tránh lẫn; lưu ý gỡ xương đi cùng món", () => {
    const chu = muc1({ tl: { ...tl, diUng: ["trung"] } });
    for (const x of ["không thể bảo đảm loại hết", "đọc nhãn gia vị", "tránh lẫn khi nấu", "Gỡ hết xương"]) expect(chu).toContain(x);
  });
  it("«dị ứng khác» hoặc cần hỏi bác sĩ: không có gợi ý, câu hỏi bác sĩ nằm ở mức 1", () => {
    expect(muc1({ tl: { ...tl, diUng: ["khac"] } })).toMatch(/bác sĩ/i);
    cleanup();
    const chu = muc1({ canHoiBacSi: true });
    expect(chu).toMatch(/bác sĩ/i);
    expect(chu).not.toContain("Nhảy hiện đại");
  });
  it("hạn chế vận động và hen: cảnh báo ở mức 1", () => {
    expect(muc1({ tl: { ...tl, hanChe: ["khop"] } })).toContain("Hỏi bác sĩ mức vận động phù hợp trước khi bắt đầu");
    cleanup();
    expect(muc1({ tl: { ...tl, hanChe: ["hen"] } })).toMatch(/khó thở/);
  });
  it("mức 1 đủ ngắn để lướt (dưới 230 chữ), phần căn cứ và nguồn nằm ở mức 2", () => {
    const chu = muc1({});
    expect(chu.split(/\s+/).length).toBeLessThan(230);
    expect(chu).not.toContain("Dựa trên:");
    expect(screen.getByTestId("bao-cao-chi-tiet").textContent).toContain("AASM 2016");
  });
});
