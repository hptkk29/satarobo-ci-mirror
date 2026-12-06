// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://test.satarobo.vn/disc/xem"}
/**
 * [DISC-XEM-RT-*] Trang hồ sơ vẽ bằng `KetQuaV2` THẬT (không mock) với hồ sơ dựng lại từ điểm đã lưu: có nội dung diễn giải thật, bám đúng lớp gốc mà luật CSS
 * của V2 cần (`LOP_GGD2` + `dv2-hanh` + `dv2-khung`), nút in nằm NGOÀI khối `.dv2-kq-bao` (luật in ẩn mọi thứ ngoài khối đó ⇒ bản in chỉ có hồ sơ, không trang trắng).
 */
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { dungKetQuaCongKhaiTuBai } from "@/lib/disc/tai-bao-cao-ho-so";
import { HoSoCaNhan } from "./ho-so-ca-nhan";

afterEach(cleanup);

const diem = (D: number, I: number, S: number, C: number) => ({ D, I, S, C });
const nguoi = (role: "PARENT" | "STUDENT", d: ReturnType<typeof diem>, grade: string | null) => ({
  role,
  fullName: null as string | null,
  birthYear: null as number | null,
  grade,
  observedByAdult: false,
  result: { diem: d, maBoDe: role === "PARENT" ? "PH" : "QS", phienBanBoDe: "g1" },
});
const dungChoMN = (gioiHan: boolean) => dungKetQuaCongKhaiTuBai({ createdAt: new Date("2026-12-02T03:00:00Z"), subjects: [nguoi("PARENT", diem(70, 40, 30, 20), null), { ...nguoi("STUDENT", diem(0, 0, 0, 0), "MN"), result: gioiHan ? { loai: "GIOI_HAN", tang: "PHAN_HOA_THAP", lyDo: "TRA_LOI_PHANG", maBoDe: "MN", phienBanBoDe: "g1" } : { diem: diem(30, 80, 50, 40), maBoDe: "MN", phienBanBoDe: "g1" } }] })!;
const ketQua = () => dungKetQuaCongKhaiTuBai({ createdAt: new Date("2026-12-02T03:00:00Z"), subjects: [nguoi("PARENT", diem(70, 40, 30, 20), null), nguoi("STUDENT", diem(30, 80, 50, 40), "5")] })!;

describe("[DISC-XEM-RT] vẽ hồ sơ thật", () => {
  it("có hồ sơ của con với chữ diễn giải thật (không trang trắng) và phần ba/mẹ trong cùng trang", () => {
    const kq = ketQua();
    expect(kq).not.toBeNull();
    render(<HoSoCaNhan ketQua={kq} />);
    const bao = screen.getByTestId("disc-v2-ket-qua");
    expect(bao.textContent!.length).toBeGreaterThan(500);
    expect(screen.getByTestId("disc-v2-phan-con").textContent).toContain(kq.hocSinh.ok ? kq.hocSinh.noiBat[0]!.nhanVat : "KHÔNG-CÓ");
    expect(screen.getByTestId("disc-v2-phan-ba-me").textContent).toContain(kq.phuHuynh.ok ? kq.phuHuynh.noiBat[0]!.ten : "KHÔNG-CÓ");
  });
  it("lớp gốc đủ cho luật CSS của V2: LOP_GGD2 + dv2-hanh bọc dv2-khung bọc khối kết quả", () => {
    render(<HoSoCaNhan ketQua={ketQua()} />);
    const goc = screen.getByTestId("disc-ho-so-goc");
    expect(goc.className).toContain(LOP_GGD2);
    expect(goc.className).toContain("dv2-hanh");
    expect(goc.querySelector(".dv2-khung .dv2-kq-bao")).not.toBeNull();
  });
  it("[P0 02/12] KHÔNG còn nút In/PDF/xuất báo cáo, không gọi hộp thoại in; chữ quà thống nhất + CTA «Khám phá bộ quà tặng» vào Cổng PH (TEST: /login?callbackUrl=/portal/qua-tang — HF5 §3)", () => {
    const in_ = vi.spyOn(window, "print").mockImplementation(() => undefined);
    render(<HoSoCaNhan ketQua={ketQua()} />);
    expect(screen.queryByTestId("disc-ho-so-in")).toBeNull();
    for (const b of screen.queryAllByRole("button")) {
      expect(b.textContent ?? "").not.toMatch(/In hoặc lưu|PDF|PNG|Tải|Xuất/i);
      fireEvent.click(b);
    }
    expect(in_).not.toHaveBeenCalled();
    const qua = screen.getByTestId("khoi-kham-pha-qua");
    expect(qua.textContent).toContain("Niềm vui chưa dừng lại ở đây!");
    expect(qua.textContent).toContain("Rất nhiều món quà khác đang đợi gia đình mình tại Sata Robo.");
    expect(screen.getByRole("link", { name: /Khám phá bộ quà tặng/ }).getAttribute("href")).toBe("https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang");
  });
  it("[P0 02/12] disc-v2.css không còn luật in riêng cho khối kết quả", () => {
    const css = readFileSync("app/(public)/pub-design/disc-v2.css", "utf8");
    expect(css).not.toMatch(/body:has\(\.dv2-kq-bao\)/);
  });
  it("hồ sơ không mang tên, năm sinh hay SĐT (bài mới không có; không in «null»/«undefined»)", () => {
    render(<HoSoCaNhan ketQua={ketQua()} />);
    const nd = screen.getByTestId("disc-ho-so-goc").textContent!;
    expect(nd).not.toMatch(/undefined|NaN|Năm sinh|\b0\d{9}\b/);
  });
  it("trang nạp đủ CSS: disc-v2.css (luật in/khung) và disc.css được import ở page.tsx", () => {
    const nguon = readFileSync("app/(public)/disc/xem/page.tsx", "utf8");
    expect(nguon).toContain("pub-design/disc-v2.css");
    expect(nguon).toContain("pub-design/disc.css");
  });
});

describe("[DISC-XEM-RT-GH] báo cáo GIỚI HẠN vẽ đúng trên trang hồ sơ", () => {
  it("phía con giới hạn: có tiêu đề + lý do + gợi ý từ MÁY CHỦ, KHÔNG có nút «Sửa câu trả lời» (trang này không giữ câu trả lời nào để sửa), KHÔNG nút nào chết", () => {
    const kq = dungChoMN(true);
    render(<HoSoCaNhan ketQua={kq} />);
    const con = screen.getByTestId("disc-v2-phan-con");
    const gh = (kq.hocSinh as { gioiHan?: { tieuDe: string; lyDo: string } }).gioiHan!;
    expect(con.textContent).toContain(gh.tieuDe);
    expect(con.textContent).not.toMatch(/Sửa câu trả lời/);
    expect(con.querySelectorAll("button").length).toBe(0);
    expect(screen.queryByTestId("disc-ho-so-in")).toBeNull();
  });
  it("phía ba/mẹ vẫn vẽ bình thường khi chỉ phía con giới hạn; không có phần «ba mẹ và con chỗ khác nhịp»", () => {
    render(<HoSoCaNhan ketQua={dungChoMN(true)} />);
    expect(screen.getByTestId("disc-v2-phan-ba-me").textContent).toContain("Kết quả của ba/mẹ");
    expect(screen.queryByTestId("disc-v2-ghep-doi")).toBeNull();
  });
  it("đối chứng: bài đủ điểm vẫn vẽ biểu đồ", () => {
    render(<HoSoCaNhan ketQua={dungChoMN(false)} />);
    expect(screen.getByTestId("disc-v2-phan-con").textContent).toMatch(/Thang 0–100/);
  });
});
