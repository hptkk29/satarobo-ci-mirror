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
// Phần máy chủ (async) của khối bộ quà không dựng được trong lượt render phía trình duyệt; khối được thử riêng ở [GGD-DISC-LD-04].
const kq = vi.hoisted(() => ({ khoiQua: vi.fn(() => null) }));
vi.mock("./landing-qua-may-chu", () => ({ KhoiQuaLandingDiscMayChu: kq.khoiQua }));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  kq.khoiQua.mockClear();
});

const dung = () => {
  vi.stubEnv("DISC_ENABLED", "true");
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
  vi.stubEnv("DISC_MOI_ENABLED", "true");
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

describe("[GGD-DISC-LD-05] cờ DISC MỚI tắt ⇒ trang cũ (V1), không dính giao diện mới — bất kể cờ V2 (W15)", () => {
  it.each([["V2 tắt (S1)", ""], ["V2 bật (S3)", "true"]])("%s: không lớp .dv2 / token V2 / khối bộ quà; đối chứng dương: bật cờ DISC MỚI thì có", (_t, v2) => {
    vi.stubEnv("DISC_ENABLED", "true");
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", v2);
    vi.stubEnv("DISC_MOI_ENABLED", "");
    const tat = render(DiscLandingPage());
    expect(tat.container.querySelector(".dv2,.dv2-ld,.ggd2,[data-testid='disc-v2-bat-dau']")).toBeNull();
    expect(tat.container.textContent).toContain("Bắt đầu khám phá");
    expect(kq.khoiQua).not.toHaveBeenCalled();
    cleanup();
    const bat = dung();
    expect(bat.container.querySelector(".dv2-ld.ggd2")).not.toBeNull();
  });
  it("[W15-S2] DISC MỚI bật + V2 TẮT ⇒ thân mới nhưng KHÔNG khối bộ quà (quà là nghiệp vụ V2); S4 cả hai bật ⇒ có khối quà", () => {
    vi.stubEnv("DISC_ENABLED", "true");
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "");
    vi.stubEnv("DISC_MOI_ENABLED", "true");
    const s2 = render(DiscLandingPage());
    expect(s2.container.querySelector(".dv2-ld.ggd2")).not.toBeNull();
    expect(kq.khoiQua).not.toHaveBeenCalled();
    cleanup();
    dung();
    expect(kq.khoiQua).toHaveBeenCalled();
  });
});

describe("[GGD-DISC-LD-06] thứ tự khối theo Figma", () => {
  it("bốn Robot → ba bước → hỏi đáp → «Làm xong, ba mẹ có gì trong tay» đứng CUỐI (kèm màn kết quả mẫu)", () => {
    const { container } = dung();
    const tieuDe = Array.from(container.querySelectorAll("section > div h2")).map((h) => h.textContent!);
    const viTri = (chu: RegExp) => tieuDe.findIndex((t) => chu.test(t));
    const thuTu = [/Bốn Robot/, /Ba bước/, /Về DISC và bài làm/, /Làm xong, ba mẹ có gì trong tay/].map(viTri);
    expect(thuTu.every((i) => i >= 0)).toBe(true);
    expect([...thuTu].sort((a, b) => a - b)).toEqual(thuTu);
    const cuoi = Array.from(container.querySelector(".dv2-ld")!.children).filter((e) => e.tagName === "SECTION").at(-1)!;
    expect(cuoi.textContent).toContain("Làm xong, ba mẹ có gì trong tay");
    expect(cuoi.querySelector('[data-testid="disc-v2-mau"]')).not.toBeNull();
  });
});
