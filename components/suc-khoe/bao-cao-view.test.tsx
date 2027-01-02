// @vitest-environment jsdom
// [SK-BCV] Hai mức của báo cáo: 🔴 cảnh báo an toàn luôn thấy ngay, không chỉ nằm trong phần mở rộng.
import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { HO_SO_MAU_1, HO_SO_MAU_2, NGAY_MAU } from "@/lib/suc-khoe/bao-cao/ho-so-mau";
import { MON_VAN_DONG } from "@/lib/suc-khoe/bao-cao/thu-vien";
import { luongTap, taoBaoCao, type HoSoBaoCao } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";
import { BaoCaoView } from "./bao-cao-view";

afterEach(cleanup);
/** Chữ của mức 1 = cả báo cáo trừ phần mở rộng. */
function muc1(doi: Partial<HoSoBaoCao>): string {
  render(<BaoCaoView ten="Bé" bc={taoBaoCao({ ...HO_SO_MAU_1, ten: "Bé", ...doi }, NGAY_MAU)!} />);
  const b = screen.getByTestId("bao-cao-suc-khoe").cloneNode(true) as HTMLElement;
  b.querySelectorAll("details").forEach((d) => d.remove());
  return b.textContent!;
}
const tl = HO_SO_MAU_1.tl;

describe("[SK-BCV]", () => {
  it("số đo khác nhiều so với cùng tuổi: nói đủ, kèm việc đưa bác sĩ xem", () => {
    const chu = muc1({ do: { ngay: NGAY_MAU, cao: 105, nang: 15 } });
    for (const x of ["Mang số đo này cho bác sĩ nhi xem", "Một lần đo chưa nói lên điều gì", "Mang các lần đo tới trạm y tế hoặc bác sĩ nhi"]) expect(chu).toContain(x);
  });
  it("dị ứng: thấy ngay việc lọc không bảo đảm hết, đọc nhãn, tránh lẫn; lưu ý gỡ xương đi cùng món", () => {
    const chu = muc1({ tl: { ...tl, diUng: ["trung"] } });
    for (const x of ["không thể bảo đảm loại hết", "đọc nhãn gia vị", "tránh lẫn khi nấu", "Gỡ hết xương"]) expect(chu).toContain(x);
  });
  it("«dị ứng khác»: vẫn có món, câu «chưa lọc được» và hỏi bác sĩ ở mức 1; cần hỏi bác sĩ thì không gợi ý", () => {
    const khac = muc1({ tl: { ...tl, diUng: ["khac"] } });
    for (const x of ["Cơm trứng rán", "chưa lọc được", "hỏi bác sĩ trước khi cho ăn"]) expect(khac).toContain(x);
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
  it("chỉ số, điểm tốt nào cũng kèm việc nên làm; ở Cổng việc của tuần này đứng trước chỉ số và «Đang tốt» luôn thấy", () => {
    render(<BaoCaoView ten={HO_SO_MAU_2.ten} bc={taoBaoCao(HO_SO_MAU_2, NGAY_MAU)!} cong />);
    const vung = screen.getAllByRole("region").map((r) => r.getAttribute("aria-label"));
    expect(vung.slice(0, 6)).toEqual(["Tuần này nên quan tâm", "Đang tốt", "Cả nhà cùng làm", "Chỉ số so với tuổi", "Môn hợp với Hồ sơ mẫu 2", "Gợi ý món cho một ngày"]);
    expect(screen.getByRole("region", { name: "Đang tốt" }).textContent).toContain("Nên làm:");
    const bc = taoBaoCao(HO_SO_MAU_2, NGAY_MAU)!;
    expect(screen.getByTestId("bao-cao-chi-tiet").querySelectorAll(".bcsk-dl dd strong")).toHaveLength(bc.chiSo.length);
  });
  it("[SK-BCV-09] báo cáo chỉ có chữ và số liệu: không emoji, không ảnh, không icon (kể cả phần mở rộng, trẻ em lẫn người lớn, công khai lẫn Cổng)", () => {
    const nguoiLon: HoSoBaoCao = { ...HO_SO_MAU_1, ten: "Mẹ", ns: "1990-04-01", do: { ngay: NGAY_MAU, cao: 158, nang: 54 }, canHoiBacSi: false };
    for (const hs of [HO_SO_MAU_1, HO_SO_MAU_2, nguoiLon])
      for (const cong of [false, true]) {
        render(<BaoCaoView ten={hs.ten} bc={taoBaoCao(hs, NGAY_MAU)!} cong={cong} minhHoa={!cong} />);
        const b = screen.getByTestId("bao-cao-suc-khoe");
        expect(b.outerHTML).not.toMatch(/\p{Extended_Pictographic}/u);
        expect(b.querySelectorAll("img,picture,canvas,video,[style*='background-image']")).toHaveLength(0);
        // Hình duy nhất: mũi tên đóng mở của phần mở rộng.
        expect([...b.querySelectorAll("svg")].filter((s) => !s.closest("summary"))).toEqual([]);
        cleanup();
      }
    expect(readFileSync("components/suc-khoe/bao-cao.css", "utf8")).not.toMatch(/url\(/);
  });
  it("[SK-BCV-10] môn: tên, lý do, số phút/số buổi và chỗ chơi; món xếp theo Sáng, Trưa, Tối, Bữa phụ; việc cả nhà nêu làm gì, với ai, lúc nào", () => {
    const bc = taoBaoCao(HO_SO_MAU_1, NGAY_MAU)!;
    render(<BaoCaoView ten="Bé" bc={bc} />);
    const dong = (ten: string) => [...screen.getByRole("region", { name: ten }).querySelectorAll("li")];
    dong("Môn hợp với Bé").forEach((li, i) => {
      expect(li.querySelector("b")!.textContent).toBe(bc.theThao.muc[i]!.ten);
      expect(li.querySelector(".bcsk-tt")!.textContent).toMatch(/Trong nhà|Ngoài trời|Hồ bơi/);
    });
    expect([...screen.getByRole("region", { name: "Gợi ý món cho một ngày" }).querySelectorAll("dt")].map((x) => x.textContent)).toEqual(["Sáng", "Trưa", "Tối", "Bữa phụ"]);
    const nha = dong("Cả nhà cùng làm");
    expect(nha.length).toBeGreaterThan(0);
    nha.forEach((li, i) => {
      expect(li.textContent).toContain(bc.giaDinh.muc[i]!.cach);
      expect(li.querySelector(".bcsk-tt")!.textContent).toMatch(/^Với .+(Buổi tối|Cuối tuần)$/);
    });
  });
  it("[SK-BCV-11] số phút, số buổi không tự khai: đọc từ câu «bắt đầu» của chính môn đó; ít vận động thì theo lời dặn 10–15 phút", () => {
    const cau = MON_VAN_DONG.flatMap((m) => [m.batDau, ...(m.lon?.batDau ? [m.lon.batDau] : [])]);
    const chu = { "1": "một", "2": "hai", "3": "ba" } as Record<string, string>;
    for (const c of cau)
      for (const t of luongTap(c, false)) {
        const so = /^(\d+) buổi mỗi tuần$/.exec(t)?.[1];
        expect(so ? new RegExp(`(${so}|${chu[so]}) buổi`, "i").test(c) : c.includes(t), `${t} | ${c}`).toBe(true);
      }
    expect(luongTap("Hẹn 3–4 bạn cùng xóm, sân nhỏ, hai buổi 40 phút mỗi tuần.", false)).toEqual(["40 phút", "2 buổi mỗi tuần"]);
    expect(luongTap("Hẹn 3–4 bạn cùng xóm, sân nhỏ, hai buổi 40 phút mỗi tuần.", true)).toEqual(["Bắt đầu 10–15 phút", "2 buổi mỗi tuần"]);
    expect(luongTap("Chia hai đội, chạy tiếp sức 5 lượt ngắn, nghỉ giữa các lượt.", true)).toEqual([]);
  });
  it("không còn hình emoji; hết món thì nói rõ ngay tại bữa đó", () => {
    expect(muc1({})).not.toMatch(/\p{Extended_Pictographic}/u);
    cleanup();
    expect(muc1({ tl: { ...tl, khongAn: ["muoi", "nuoc-mam"] } })).toContain("Không còn món nào");
  });
  it("mức 1 đủ ngắn để lướt (dưới 230 chữ), phần căn cứ và nguồn nằm ở mức 2", () => {
    const chu = muc1({});
    expect(chu.split(/\s+/).length).toBeLessThan(230);
    expect(chu).not.toContain("Dựa trên:");
    expect(screen.getByTestId("bao-cao-chi-tiet").textContent).toContain("AASM 2016");
  });
});
