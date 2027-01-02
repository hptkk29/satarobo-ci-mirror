// @vitest-environment jsdom
/**
 * [SK-FG-*] Trang đầu theo Figma (227:211864): lời nhắc quà không lọt qua cổng OD-06, không thêm cửa vào phiếu quà trước kết quả,
 * thẻ minh hoạ không được nói khác động cơ.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import * as Dong from "@/lib/suc-khoe/dong-co-goc";
import { datHomNay, layHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { nsTuThang, type TheKetQua } from "@/lib/suc-khoe/cong-cu/adapter";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { datAnLoiMoi } from "../../an-loi-moi";
import { CHU_MUC_MAU, MAU_CA_NHA, MAU_KET_QUA } from "./mau-ket-qua";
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

describe("[SK-FG-01] lời nhắc quà ở trang đầu đi qua cổng OD-06", () => {
  it("Owner 05/12: có bộ quà, không cảnh báo, lời giới thiệu quà tạm ẩn ⇒ không còn khối bộ quà/ghi chú thước đo/tên món; câu khai báo SĐT vẫn còn", () => {
    render(<TrangCongCu boQua={BO} coWho />);
    expect(moiQua().map((e) => e.textContent)).toEqual([" Chỉ khi nhận quà mới cần số điện thoại."]);
    expect(document.querySelector(".skvc-camket")!.textContent).toContain("Chỉ khi nhận quà mới cần số điện thoại.");
    expect(document.body.textContent).not.toContain(BO.ten);
    expect(document.querySelector("#skvc-h-qua")).toBeNull();
    expect(document.body.textContent).not.toMatch(/bộ quà|Thước đo chiều cao in được|tủ lạnh|Quà là tuỳ chọn/i);
  });

  it("đối chứng dương (gỡ ẩn 05/12): có bộ quà, không cảnh báo ⇒ có khối quà và ghi chú ảnh, tên món lấy từ bộ quà", () => {
    anQua.an = false;
    render(<TrangCongCu boQua={BO} coWho />);
    // Ba chỗ: câu «Chỉ khi nhận quà…» ở đầu trang (thêm theo QA N-3), ghi chú cạnh ảnh, khối bộ quà.
    expect(moiQua().length).toBe(3);
    expect(document.querySelector(".skvc-camket")!.textContent).toContain("Chỉ khi nhận quà mới cần số điện thoại.");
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
    expect(document.querySelector(".skvc-camket")!.textContent).toBe("Xem kết quả không cần đăng nhập, tên hay số điện thoại.");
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
    expect(moiQua()).toEqual([]);
    expect(document.body.textContent).not.toMatch(/quà/i);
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

describe("[SK-FG-02] thẻ minh hoạ nói đúng lời động cơ", () => {
  it("chạy lại động cơ với ca mẫu ⇒ cùng mức, dòng số liệu, khuyến nghị, nguồn và khoảng", () => {
    const { ketQua } = Dong as unknown as { ketQua: (ng: unknown, a: unknown) => { the: TheKetQua[]; coDo: boolean; c: { kh: [number, number]; gio: number } } };
    const r = ketQua({ ns: nsTuThang(MAU_KET_QUA.vao.thang, layHomNay() as string), gt: "", mt: false }, { ...MAU_KET_QUA.vao.tl });
    const the = r.the.find((t) => t.lv === "ngu")!;
    expect(the.muc).toBe(MAU_KET_QUA.maMuc);
    expect(the.soLieu).toBe(MAU_KET_QUA.soLieu);
    expect(the.dong[0]).toEqual([MAU_KET_QUA.dong, MAU_KET_QUA.nguon]);
    expect(r.c.kh).toEqual([...MAU_KET_QUA.thang.khuyen]);
    expect(r.c.gio).toBe(MAU_KET_QUA.thang.cuaCon);
    expect(r.coDo).toBe(false);
  });

  it("chữ mức trùng bảng mức của màn kết quả", () => {
    const ma = readFileSync(resolve(process.cwd(), "components/public/suc-khoe/v2/cong-cu-view.tsx"), "utf8");
    expect(ma).toContain(`${MAU_KET_QUA.maMuc}: "${MAU_KET_QUA.muc}"`);
  });

  it("trình đọc màn hình nghe là SỐ LIỆU MINH HỌA, không phải số của con (kiểm toán 12.5)", () => {
    render(<TrangCongCu boQua={null} coWho />);
    const nhan = Array.from(document.querySelectorAll(".skvc-mau[aria-label], .skvc-mau [aria-label]"), (e) => e.getAttribute("aria-label")!);
    expect(nhan.length).toBeGreaterThanOrEqual(2);
    expect(nhan.filter((x) => /của con/i.test(x))).toEqual([]);
    const { cuaCon, khuyen } = MAU_KET_QUA.thang;
    expect(document.querySelector('.skvc-mau [role="img"]')!.getAttribute("aria-label")).toBe(`Số liệu minh họa: ${cuaCon} giờ mỗi ngày, khoảng khuyến nghị ${khuyen[0]} đến ${khuyen[1]} giờ`);
  });

  it("thẻ mang nhãn số liệu minh họa", () => {
    render(<TrangCongCu boQua={null} coWho />);
    expect(document.querySelector(".skvc-mau")!.textContent).toContain("Số liệu minh họa");
  });
});

describe("[SK-FG-04] trang đầu không bày ảnh người thật chưa được xác nhận quyền", () => {
  it("[Owner 19/12] đầu trang không còn sticker Robot: khung ảnh là thẻ «Bảng của cả nhà», không có <img>", () => {
    render(<TrangCongCu boQua={BO} coWho />);
    const khung = document.querySelector(".skvc-anh")!;
    expect(khung.querySelector("img")).toBeNull();
    expect(khung.querySelector(".skvc-bcn")!.textContent).toContain("Số liệu minh họa");
    expect(khung.querySelectorAll(".skvc-bcn-ds li")).toHaveLength(MAU_CA_NHA.length);
  });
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

describe("[SK-FG-05] thẻ «Bảng của cả nhà» đầu trang nói đúng lời động cơ", () => {
  it("mỗi dòng: chạy lại động cơ với ca mẫu ⇒ cùng mức và dòng số liệu", () => {
    const { ketQua } = Dong as unknown as { ketQua: (ng: unknown, a: unknown) => { the: TheKetQua[]; coDo: boolean } };
    for (const d of MAU_CA_NHA) {
      const r = ketQua({ ns: nsTuThang(d.vao.thang, layHomNay() as string), gt: d.gt, mt: false }, { ...d.vao.tl });
      const the = r.the.find((t) => t.lv === d.lv)!;
      expect(the, d.ten).toBeDefined();
      expect(the.muc, d.ten).toBe(d.maMuc);
      expect(the.soLieu, d.ten).toBe(d.soLieu);
      expect(r.coDo, d.ten).toBe(false);
    }
  });

  it("chữ mức trùng bảng mức của màn kết quả", () => {
    const ma = readFileSync(resolve(process.cwd(), "components/public/suc-khoe/v2/cong-cu-view.tsx"), "utf8");
    for (const [k, v] of Object.entries(CHU_MUC_MAU)) expect(ma).toContain(`${k}: "${v}"`);
  });

  it("tuổi trên thẻ khớp tháng tuổi của ca mẫu", () => {
    for (const d of MAU_CA_NHA) expect(d.ai).toContain(`${Math.floor(d.vao.thang / 12)} tuổi`);
  });
});
