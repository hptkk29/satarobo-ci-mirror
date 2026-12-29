// @vitest-environment jsdom
/**
 * [SK-FG-*] Trang đầu theo Figma (227:211864): lời nhắc quà không lọt qua cổng OD-06, không thêm cửa vào phiếu quà trước kết quả,
 * thẻ minh hoạ không được nói khác động cơ.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { datAnLoiMoi } from "../an-loi-moi";
import { CungCapTaiKhoan } from "@/components/public/goc-gia-dinh/tai-khoan-context";
import { HO_SO_LAN, HO_SO_MINH, NGAY_MAU } from "@/lib/suc-khoe/bao-cao/ho-so-mau";
import { taoBaoCao } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";
import type { TaiKhoanTrang } from "@/lib/goc-gia-dinh/tai-khoan-trang";
import { TrangCongCu } from "./trang-cong-cu";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => <div data-testid="qua" /> }));
// Owner 05/12: lời giới thiệu bộ quà đang TẠM ẨN (mặc định). Các ca «đối chứng dương» bật lại để chứng minh khối + cổng OD-06 còn nguyên khi gỡ ẩn.
const anQua = vi.hoisted(() => ({ an: true }));
vi.mock("@/lib/goc-gia-dinh/an-loi-hua-qua", () => ({ get AN_LOI_HUA_QUA() { return anQua.an; } }));

beforeAll(() => (datHomNay as (s: string | null) => void)("2026-11-29"));
afterAll(() => (datHomNay as (s: string | null) => void)(null));
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  anQua.an = true;
});

const BO = boQuaDangBat("suc-khoe")!;
const moiQua = () => Array.from(document.querySelectorAll(".skv-moi-qua"));

const KHACH: TaiKhoanTrang = { kieu: "khach", google: { kieu: "gui" }, email: true };
const cauMoi = () => document.querySelector(".skv-con-toi");

describe("[SK-FG-01] lời nhắc quà ở trang đầu đi qua cổng OD-06", () => {
  it("Owner 05/12: có bộ quà, không cảnh báo, lời giới thiệu quà tạm ẩn ⇒ không còn khối bộ quà/ghi chú thước đo/tên món; câu khai báo SĐT vẫn còn", () => {
    render(<TrangCongCu boQua={BO} coWho />);
    // Ba chỗ: lời mời sớm trong báo cáo, lời mời cuối, và câu khai báo SĐT của khối công cụ.
    expect(moiQua().map((e) => e.textContent).at(-1)).toBe(" Chỉ khi nhận quà mới cần số điện thoại.");
    expect(moiQua()).toHaveLength(3);
    expect(document.querySelector(".skv-camket")!.textContent).toContain("Chỉ khi nhận quà mới cần số điện thoại.");
    expect(document.body.textContent).not.toContain(BO.ten);
    expect(document.querySelector("#skv-h-qua")).toBeNull();
    expect(document.body.textContent).not.toMatch(/Thước đo chiều cao in được|tủ lạnh|Quà là tuỳ chọn/i);
  });

  it("đối chứng dương (gỡ ẩn 05/12): có bộ quà, không cảnh báo ⇒ có khối quà và ghi chú ảnh, tên món lấy từ bộ quà", () => {
    anQua.an = false;
    render(<TrangCongCu boQua={BO} coWho />);
    // Bốn chỗ: hai lời mời vào Cổng, câu «Chỉ khi nhận quà…» (QA N-3), khối bộ quà.
    expect(moiQua().length).toBe(4);
    expect(document.querySelector(".skv-camket")!.textContent).toContain("Chỉ khi nhận quà mới cần số điện thoại.");
    expect(document.body.textContent).toContain(BO.ten);
    for (const m of BO.mon.filter((x) => x.bat)) expect(document.body.textContent).toContain(m.ten);
  });

  it("máy còn mốc «ẩn lời mời» ⇒ không còn chỗ nào nhắc bộ quà", () => {
    datAnLoiMoi();
    render(<TrangCongCu boQua={BO} coWho />);
    expect(document.querySelector("[data-canh-bao-y-te]")).not.toBeNull();
    expect(moiQua()).toEqual([]);
    expect(document.body.textContent).not.toContain(BO.ten);
    // QA N-3 (mức chặt): không còn CHỮ «quà» nào — gồm cả câu «Chỉ khi nhận quà mới cần số điện thoại».
    expect(document.body.textContent).not.toMatch(/quà/i);
    expect(document.querySelector(".skv-camket")!.textContent).toBe("Các công cụ nhỏ này không cần đăng nhập, tên hay số điện thoại. Câu trả lời và số đo không gửi đi đâu.");
  });

  /** Mọi nút chữ nhắc «quà» nằm NGOÀI phần tử mang lớp `skv-moi-qua` (lớp mà cả hai danh sách ẩn đều khớp). */
  const quaNgoaiCong = (goc: Node): string[] => {
    const w = document.createTreeWalker(goc, NodeFilter.SHOW_TEXT);
    const ra: string[] = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) if (/quà/i.test(n.textContent ?? "") && !n.parentElement!.closest(".skv-moi-qua")) ra.push(n.textContent!);
    return ra;
  };

  it("lượt vẽ máy chủ lẫn sau khi JS chạy (không mốc): MỌI chữ nhắc quà nằm dưới `.skv-moi-qua` ⇒ lớp ẩn sớm che được hết", () => {
    anQua.an = false; // gỡ ẩn 05/12 để kiểm cổng OD-06
    const may = document.createElement("div");
    may.innerHTML = renderToString(<TrangCongCu boQua={BO} coWho />);
    render(<TrangCongCu boQua={BO} coWho />);
    for (const goc of [may, document.body]) {
      expect(goc.textContent).toContain("Chỉ khi nhận quà mới cần số điện thoại.");
      expect(quaNgoaiCong(goc)).toEqual([]);
    }
  });

  it("không có bộ quà đang mời ⇒ không nhắc quà", () => {
    render(<TrangCongCu boQua={null} coWho />);
    expect(moiQua().every((e) => e.matches(".skv-con-toi, .skv-moi-som"))).toBe(true);
    expect(cauMoi()!.textContent).not.toMatch(/quà/i);
  });

  it("lớp ẩn sớm và lớp React cùng ẩn `.skv-moi-qua` (khung hình trước khi JS chạy)", () => {
    const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/suc-khoe-v2.css"), "utf8").split(/\r?\n/);
    for (const dau of ["html[data-ggd-an-loi-moi] .page ", ".page:has([data-canh-bao-y-te]) "]) {
      const dong = css.filter((d) => d.startsWith(dau));
      expect(dong, dau).toHaveLength(1);
      expect(dong[0]).toContain(`${dau}.skv-moi-qua{display:none!important}`);
    }
  });
});

describe("[SK-FG-02] trang mở bằng báo cáo mẫu tính từ CÙNG động cơ với Cổng phụ huynh", () => {
  it("Lan rồi Minh: mọi điều chú ý, môn, món, hoạt động đều là kết quả của `taoBaoCao`; có nhãn minh họa", () => {
    render(<TrangCongCu boQua={null} coWho />);
    for (const hs of [HO_SO_LAN, HO_SO_MINH]) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`Bé ${hs.ten}`) }));
      const bc = taoBaoCao(hs, NGAY_MAU)!;
      const the = screen.getByTestId("bao-cao-suc-khoe");
      expect(the.getAttribute("aria-label")).toBe(`Báo cáo sức khỏe của ${hs.ten}, số liệu minh họa`);
      expect(the.textContent).toContain("Số liệu minh họa");
      expect(bc.chuY.length * bc.theThao.muc.length * bc.bua.muc.length * bc.giaDinh.muc.length).toBeGreaterThan(0);
      for (const x of [...bc.chuY.map((d) => d.tieuDe), ...bc.theThao.muc.map((m) => m.ten), ...bc.giaDinh.muc.map((m) => m.ten), ...bc.bua.muc.flatMap((b) => b.mon.map((m) => m.ten))]) expect(the.textContent).toContain(x);
    }
  });
  it("lời mời đứng SAU báo cáo; khách thấy nút Google về đúng `/suc-khoe?vao=cong`; không hứa lưu lịch sử khi máy chủ chưa cho lưu", () => {
    const ve = (luu: boolean) =>
      render(
        <CungCapTaiKhoan giaTri={KHACH}>
          <TrangCongCu boQua={BO} coWho luuTaiKhoan={luu} />
        </CungCapTaiKhoan>,
      );
    const { unmount } = ve(false);
    expect(screen.getByTestId("bao-cao-suc-khoe").compareDocumentPosition(cauMoi()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Lời mời SỚM: sau khi đã thấy chỉ số, nhận xét, môn của bé; mốc «đã xem giá trị» đứng ngay trước nó.
    const som = document.querySelector(".skv-moi-som")!;
    expect(som.textContent).toContain("Đây là báo cáo của Lan. Còn con của ba mẹ thì sao?");
    expect(som.querySelector("form")!.textContent).toBe("Khám phá báo cáo của con với Google");
    const sau = (a: Element, b: Element) => expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const ten of ["Lan đang ở đâu", "Ba điều nên để ý", "Môn hợp với Lan"]) sau(screen.getByRole("region", { name: ten }), screen.getByTestId("moc-xem-gia-tri"));
    sau(screen.getByTestId("moc-xem-gia-tri"), som);
    sau(som, screen.getByRole("region", { name: "Gợi ý món cho một ngày" }));
    expect(som.closest("details")).toBeNull();
    const form = cauMoi()!.querySelector("form")!;
    expect(new URL(form.action).searchParams.get("callbackUrl")).toBe("/suc-khoe?vao=cong");
    expect(form.textContent).toBe("Khám phá báo cáo của con với Google");
    expect(cauMoi()!.textContent).not.toMatch(/lịch sử/i);
    unmount();
    ve(true);
    expect(cauMoi()!.textContent).toMatch(/Lịch sử số đo/);
  });
});

describe("[SK-FG-04] trang đầu không bày ảnh người thật chưa được xác nhận quyền", () => {
  it("ảnh nào còn lại (nếu có) cũng là sticker thương hiệu trong repo — không ảnh chụp", () => {
    render(<TrangCongCu boQua={BO} coWho />);
    const nguon = Array.from(document.querySelectorAll("img"), (i) => decodeURIComponent(i.getAttribute("src") ?? ""));
    // [Owner 19/12] Đầu trang không còn ảnh (ca ngay trên canh) ⇒ không đòi «ít nhất một ảnh» nữa.
    for (const s of nguon) expect(s).toContain("/portal/sticker/");
  });
});

describe("[SK-FG-03] trang đầu không mở cửa nhận quà trước khi có kết quả", () => {
  it("không liên kết nào vào trang quà, không phiếu, không ô nhập", () => {
    render(<TrangCongCu boQua={BO} coWho />);
    expect(document.querySelector('a[href^="/goc-gia-dinh/qua"]')).toBeNull();
    expect(document.querySelector('[data-testid="qua"]')).toBeNull();
    expect(document.querySelector("input")).toBeNull();
  });
});
