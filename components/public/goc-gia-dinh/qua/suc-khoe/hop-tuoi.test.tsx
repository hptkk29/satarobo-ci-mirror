// @vitest-environment jsdom
/**
 * [GGD-SK-HT-*] W2-13: thẻ hoạt động hợp tuổi — chỉ khi máy BIẾT CHẮC tuổi bé vừa khai; chỉ đọc ở trình duyệt, không ghi thêm gì.
 * W2-17: khung thước cuộn ngang có dấu hiệu vuốt (luật chỉ áp trên màn hình hẹp, bản in không đổi).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { BAI_TRONG, ghiVaoMay, type BaiLam, type SoCongCu } from "@/components/public/suc-khoe/v2/luu-cong-cu";
import { THE_HOAT_DONG } from "@/lib/goc-gia-dinh/qua/suc-khoe-hoat-dong";
import * as Dong from "@/lib/suc-khoe/dong-co-goc";
import { khoangTuoiThe, tuoiBeVuaKhai } from "./hop-tuoi";
import { BoTheHoatDong, ThuocDo } from "./mon";

const HOM_NAY = "2026-11-30";
const DONG = Dong as unknown as { datHomNay: (s: string | null) => void };
beforeAll(() => DONG.datHomNay(HOM_NAY));
afterAll(() => DONG.datHomNay(null));
beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const bai = (o: Partial<BaiLam>): BaiLam => ({ ...BAI_TRONG, ...o });
const tuoi = (so: SoCongCu) => tuoiBeVuaKhai(so, HOM_NAY);
const theCoDau = () => [...document.querySelectorAll(".skq-the")].filter((t) => t.querySelector("[data-hop-tuoi]")).map((t) => t.querySelector("h3")!.textContent);

describe("[GGD-SK-HT-01] tuổi bé vừa khai", () => {
  it("một bé (nhập tuổi, nhập tháng, hoặc tháng/năm sinh) ⇒ năm tuổi tròn", () => {
    expect(tuoi({ "giac-ngu": bai({ tuoi: "8" }) })).toBe(8);
    expect(tuoi({ "man-hinh": bai({ tuoi: "40", donVi: "thang" }) })).toBe(3);
    expect(tuoi({ "chieu-cao": bai({ thangSinh: "3", namSinh: "2018" }) })).toBe(8);
    // Hai công cụ cùng một bé + một công cụ của người lớn ⇒ vẫn rõ là bé 8 tuổi.
    expect(tuoi({ "giac-ngu": bai({ tuoi: "8" }), "chieu-cao": bai({ thangSinh: "3", namSinh: "2018" }), "dinh-duong": bai({ tuoi: "36" }) })).toBe(8);
  });
  it("không chắc ⇒ null: chưa khai, chỉ người lớn, hai bé khác tuổi, tuổi sai khoảng", () => {
    expect(tuoi({})).toBeNull();
    expect(tuoi({ "dinh-duong": bai({ tuoi: "36" }) })).toBeNull();
    expect(tuoi({ "giac-ngu": bai({ tuoi: "8" }), "van-dong": bai({ tuoi: "4" }) })).toBeNull();
    expect(tuoi({ "giac-ngu": bai({ tuoi: "999" }) })).toBeNull();
  });
  it("mọi thẻ đều có khoảng tuổi đọc được (thẻ mới viết sai mẫu thì đỏ)", () => {
    expect(THE_HOAT_DONG.length).toBeGreaterThan(10);
    for (const t of THE_HOAT_DONG) {
      const k = khoangTuoiThe(t.tuoi);
      expect(k, `${t.ten}: ${t.tuoi}`).not.toBeNull();
      expect(k![0]).toBeLessThan(k![1]);
    }
  });
});

describe("[GGD-SK-HT-02] bộ thẻ", () => {
  it("đối chứng: máy không biết tuổi ⇒ không thẻ nào có dấu, không ghi chú", () => {
    render(<BoTheHoatDong />);
    expect(theCoDau()).toEqual([]);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("bé 3 tuổi vừa khai trong tab ⇒ đúng các thẻ có khoảng chứa 3; không gọi mạng, không ghi gì xuống máy", () => {
    ghiVaoMay({ "giac-ngu": bai({ tuoi: "3" }) });
    const truoc = window.localStorage.length;
    render(<BoTheHoatDong />);
    const mong = THE_HOAT_DONG.filter((t) => khoangTuoiThe(t.tuoi)![0] <= 3 && khoangTuoiThe(t.tuoi)![1] >= 3).map((t) => t.ten);
    expect(mong.length).toBeGreaterThan(0);
    expect(mong.length).toBeLessThan(THE_HOAT_DONG.length);
    expect(theCoDau()).toEqual(mong);
    expect(screen.getByRole("status").textContent).toContain("tuổi 3");
    expect(window.localStorage.length).toBe(truoc);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("CSS: dấu và viền chỉ có trên màn hình; Public không còn khối in (HF6: in nằm ở kho quà Cổng PH)", () => {
    const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/suc-khoe-qua.css"), "utf8").replace(/\r/g, "");
    expect(css).not.toContain("@media print");
    expect(css).toContain("@media screen{:where(.page) .skq-the:has([data-hop-tuoi]){outline:3px solid #4e237d;outline-offset:-3px}}");
  });
});

describe("[GGD-SK-HT-03] W2-17: thước ở màn hẹp", () => {
  it("khung thước cuộn được bằng bàn phím và có tên", () => {
    render(<ThuocDo />);
    const khung = screen.getAllByRole("group", { name: /Tờ thước \d, cuộn ngang để xem hết/ });
    expect(khung.length).toBe(document.querySelectorAll(".skq-cuon").length);
    for (const k of khung) expect(k.getAttribute("tabindex")).toBe("0");
  });
  it("lời nhắc vuốt ngang chỉ trên màn hình hẹp; Public không in, bản in của kho quà Cổng PH tắt hẳn", () => {
    const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/suc-khoe-qua.css"), "utf8").replace(/\r/g, "");
    expect(css.slice(css.indexOf("@media screen and (max-width:760px){"))).toContain("Vuốt ngang để xem hết tờ thước");
    const cong = readFileSync(resolve(process.cwd(), "components/portal/qua-suc-khoe/suc-khoe-qua-cong.css"), "utf8").replace(/\r/g, "");
    expect(cong.slice(cong.indexOf("@media screen and (max-width:760px){"), cong.indexOf("@media print{"))).toContain("Vuốt ngang để xem hết tờ thước");
    expect(cong.slice(cong.indexOf("@media print{"))).toContain(".skq-cong .skq-trang-thuoc::before{content:none}");
  });
});
