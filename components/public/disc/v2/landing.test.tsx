// @vitest-environment jsdom
/**
 * [GGD-DISC-LD-*] Trang giới thiệu DISC V2 dựng QUA `page.tsx` thật (số liệu đọc từ động cơ, không gõ tay):
 *   01 nói trước bài chia 2 phần, số câu + phút từng phần KHỚP tổng; tổng vẫn hiện (không giấu thời lượng);
 *   02 nói đúng nơi giữ bài (trong tab, đúng số giờ của hằng, đóng tab là mất) — không nói «trên máy»;
 *   03 màn kết quả mẫu ghi rõ «Minh hoạ», Robot chính thức, chữ lấy nguyên văn từ động cơ; nút Bắt đầu đứng TRƯỚC nó.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { HAN_BAN_NHAP_GIO } from "@/components/disc/ban-nhap";
import { boCauHoiTheoDoTuoi } from "@/components/public/disc/bo-cau-hoi";
import { engineThat } from "@/lib/disc/engine-that";
import { ketQuaMinhHoa, loiKhuyenChoNguoiLon, phutMotLuot, phutTheoPhan } from "@/lib/disc/ket-qua-cong-khai/cham";
import { ANH_ROBOT } from "./robot";
import DiscLandingPage from "@/app/(public)/disc/page";

vi.mock("next/navigation", () => ({ notFound: () => undefined }));
vi.mock("@/components/public/goc-gia-dinh/thanh-qua-da-nhan", () => ({ ThanhQuaDaNhan: () => null }));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const dung = () => {
  vi.stubEnv("DISC_ENABLED", "true");
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
  return render(DiscLandingPage());
};

const dong = boCauHoiTheoDoTuoi(engineThat, new Date().getUTCFullYear());
const soPH = dong[dong.length - 1]!.soCau;
const soCon = dong.slice(0, -1).map((d) => d.soCau);
const khoang = (ds: number[]) => (Math.min(...ds) === Math.max(...ds) ? String(ds[0]) : `${Math.min(...ds)}–${Math.max(...ds)}`);

describe("[GGD-DISC-LD-01] hai phần, số khớp động cơ", () => {
  it("phần ba/mẹ và phần con đúng số câu của bộ đề; tổng vẫn nói ra", () => {
    dung();
    const phan = within(screen.getByRole("list", { name: "Bài chia 2 phần" })).getAllByRole("listitem");
    expect(phan).toHaveLength(2);
    expect(phan[0]!.textContent).toContain(`${soPH} câu về chính mình`);
    expect(phan[1]!.textContent).toContain(`${khoang(soCon)} câu, tuỳ lớp`);
    expect(screen.getByTestId("disc-v2-thong-so").textContent).toContain(`Cả hai phần: ${khoang(soCon.map((n) => n + soPH))} câu`);
  });

  it("phút từng phần CỘNG LẠI đúng bằng tổng đang nói (không rút ngắn thời lượng)", () => {
    const ma = ["MN", "TH", "THCS"];
    const so = (s: string) => s.split("–").map(Number) as [number, number];
    const phan = phutTheoPhan(ma)!;
    const [a, b] = so(phan.baMe);
    const [c, d] = so(phan.con);
    expect(phutMotLuot(ma)).toBe(`${a + c}–${b + d}`);
    dung();
    const chu = document.body.textContent!;
    expect(chu).toContain(`khoảng ${phan.baMe} phút`);
    expect(chu).toContain(`khoảng ${phan.con} phút`);
    expect(chu).toContain(`khoảng ${phutMotLuot(ma)} phút`);
  });
});

describe("[GGD-DISC-LD-02] nói đúng nơi giữ bài", () => {
  it("trong tab, đúng số giờ của hằng, đóng tab là mất; không hứa «trên máy»", () => {
    dung();
    const cau = document.querySelector(".dv2-nghi")!.textContent!;
    expect(cau).toContain("giữ trong tab này");
    expect(cau).toContain(`trong ${HAN_BAN_NHAP_GIO} giờ kể từ lần bấm gần nhất`);
    expect(cau).toContain("Đóng tab là mất");
    expect(cau).not.toContain("trên máy");
  });
});

describe("[GGD-DISC-LD-03] màn kết quả mẫu", () => {
  it("ghi rõ minh hoạ (cả cho trình đọc màn hình), Robot chính thức, chữ nguyên văn của động cơ", () => {
    dung();
    const mau = screen.getByRole("region", { name: "Minh hoạ màn kết quả, không phải kết quả của con bạn" });
    expect(mau.textContent).toContain("Minh hoạ");
    expect(mau.textContent).toContain("Điểm số trên là ví dụ.");
    const m = ketQuaMinhHoa();
    const lk = loiKhuyenChoNguoiLon(m.noiBat.ma, "QS");
    expect(mau.textContent).toContain(lk.cauNenNoi[0]!);
    expect(mau.textContent).toContain(lk.motViecToiNay);
    expect(mau.textContent).toContain(`Xu hướng nổi bật: ${m.noiBat.ten}`);
    // Nhóm nổi bật phải là nhóm điểm cao nhất của chính biểu đồ đang vẽ.
    expect(Math.max(...Object.values(m.diem))).toBe(m.diem[m.noiBat.ma]);
    expect(decodeURIComponent(mau.querySelector("img")!.getAttribute("src")!)).toContain(`/pub/${ANH_ROBOT[m.noiBat.ma]}.webp`);
    expect(screen.getByTestId("disc-v2-bat-dau").compareDocumentPosition(mau) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
