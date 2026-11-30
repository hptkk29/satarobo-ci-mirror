// @vitest-environment jsdom
/**
 * [SK-CD-*] AN TOÀN — có cờ đỏ của động cơ thì KHÔNG quà, KHÔNG lời mời học nào cạnh cảnh báo; gợi ý thường thu gọn sau cảnh báo.
 * Áp cho mọi đường ra kết quả: 6 công cụ nhỏ và «Sổ sức khỏe gia đình» (luồng cũ chạy dưới cờ V2).
 * Mỗi ca cờ đỏ có đối chứng dương cùng đáp án, chỉ khác đúng câu cờ đỏ. Câu hỏi và cờ lấy từ động cơ, không gõ lại luật y tế ở đây.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import * as Dong from "@/lib/suc-khoe/dong-co-goc";
import { cauHoiCongCu, MA_CONG_CU, type MaCongCu, type TraLoi } from "@/lib/suc-khoe/cong-cu/adapter";
import { duocMoiSauKetQua, whoKhuyenBacSi } from "@/lib/suc-khoe/cong-cu/duoc-moi";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { CongThongTinProvider } from "@/components/public/cong-thong-tin/hop-de-lai-thong-tin";
import type { Nguoi } from "../kieu";
import { ghiSoLuu, KHOA_LUU } from "../luu-tru";
import { KHOA_PHIEN_DO } from "../phien-do";
import { SucKhoeTrang } from "../suc-khoe-trang";
import { useSucKhoeVm } from "../vm";
import { CongCuView } from "./cong-cu-view";
import { SoGiaDinh } from "./so-gia-dinh";
import { BAI_TRONG, type BaiLam } from "./luu-cong-cu";
import { docTuoi } from "./tuoi";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: (p: { nguCanh: string }) => <div data-testid="qua">{p.nguCanh}</div> }));

const HOM_NAY = "2026-11-29";
const BO: BoQua = { nguon: "suc-khoe", ten: "b", moTa: "m", phienBan: "1", mon: [] };
const DONG = Dong as unknown as { datHomNay: (s: string | null) => void; LOI: readonly { id: string; d: string }[] };

beforeAll(() => DONG.datHomNay(HOM_NAY));
afterAll(() => DONG.datHomNay(null));
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// ───────────── 6 công cụ nhỏ ─────────────
type Nguoi6 = Partial<BaiLam>;
const BE_8: Nguoi6 = { tuoi: "8" };
const BE_3: Nguoi6 = { tuoi: "3" };
const NGUOI_LON: Nguoi6 = { tuoi: "40" };
const ME_BAU: Nguoi6 = { tuoi: "30", mt: true };
const BMI_LON: Nguoi6 = { doiTuong: "lon", tuoi: "40" };
const BMI_TRE: Nguoi6 = { doiTuong: "tre", thangSinh: "3", namSinh: "2018", gt: "nu" };
const CAO_TRE: Nguoi6 = { thangSinh: "3", namSinh: "2018", gt: "nam" };

const CA: readonly [MaCongCu, string, string, Nguoi6][] = [
  ["giac-ngu", "bé 8 tuổi", "do_tre1", BE_8],
  ["giac-ngu", "bé 8 tuổi", "do_tre2", BE_8],
  ["man-hinh", "bé 3 tuổi", "do_u5a", BE_3],
  ["van-dong", "bé 3 tuổi", "do_u5b", BE_3],
  ["van-dong", "người lớn", "do1", NGUOI_LON],
  ["dinh-duong", "người lớn", "do2", NGUOI_LON],
  ["dinh-duong", "đang mang thai", "do_mt", ME_BAU],
  ["bmi", "người lớn", "do1", BMI_LON],
  ["bmi", "trẻ", "do_tre1", BMI_TRE],
  ["chieu-cao", "trẻ", "do_tre2", CAO_TRE],
];

/** Trả lời đủ mọi câu động cơ đang hỏi (câu đào sâu hiện thêm thì trả lời tiếp), mọi cờ đỏ = «Không». */
function baiDayDu(ma: MaCongCu, nguoi: Nguoi6): BaiLam {
  const bai: BaiLam = { ...BAI_TRONG, ...nguoi, tl: {} };
  const tuoi = docTuoi(ma, bai, true, HOM_NAY);
  if (!tuoi.ok) throw new Error(`tuổi không hợp lệ cho ${ma}`);
  const tl: TraLoi = {};
  for (let vong = 0; vong < 8; vong++) {
    for (const c of cauHoiCongCu(ma, tuoi.ng, tl).flatMap((n) => n.cau)) {
      if (tl[c.id] !== undefined) continue;
      if (c.t === "so") tl[c.id] = c.id === "cao" ? (tuoi.thang < 216 ? 128 : 165) : c.id === "can" ? (tuoi.thang < 216 ? 26 : 60) : (c.min ?? 1);
      else tl[c.id] = c.o![0]![1];
      if (c.id.startsWith("do")) tl[c.id] = 0;
    }
  }
  return { ...bai, tl };
}

const veCongCu = (ma: MaCongCu, bai: BaiLam) => render(<CongCuView ma={ma} bai={bai} onDoi={() => {}} onLamLai={() => {}} coWho homNay={HOM_NAY} boQua={BO} daLuuDuoc />);
const xemKetQua = () => fireEvent.click(screen.getByRole("button", { name: "Xem kết quả" }));
const danhDau = () => document.querySelector("[data-canh-bao-y-te]");

describe("[SK-CD-00] bảng ca phủ đủ động cơ", () => {
  it("mọi câu cờ đỏ của động cơ đều có ca, mọi công cụ đều có ca", () => {
    const cuaDongCo = DONG.LOI.filter((x) => x.d === "do").map((x) => x.id).sort();
    expect(cuaDongCo.length).toBeGreaterThan(0);
    expect([...new Set(CA.map((c) => c[2]))].sort()).toEqual(cuaDongCo);
    expect([...new Set(CA.map((c) => c[0]))].sort()).toEqual([...MA_CONG_CU].sort());
  });
});

describe.each(CA)("[SK-CD-01] %s · %s · %s", (ma, _ai, co, nguoi) => {
  it("đối chứng dương: không cờ đỏ ⇒ có lời mời quà, gợi ý bày thẳng", () => {
    veCongCu(ma, baiDayDu(ma, nguoi));
    xemKetQua();
    expect(screen.getByTestId("qua").textContent).toBe("ket-qua");
    expect(danhDau()).toBeNull();
    expect(document.querySelector("details.sk2-sau-kham")).toBeNull();
    expect(document.body.textContent).toContain("Việc làm được ngay");
  });

  it("CÓ cờ đỏ ⇒ không quà; cảnh báo còn; gợi ý thu gọn sau cảnh báo; không nhãn mức", () => {
    const bai = baiDayDu(ma, nguoi);
    expect(bai.tl[co], `động cơ không hỏi câu ${co} cho ca này`).toBe(0);
    veCongCu(ma, { ...bai, tl: { ...bai.tl, [co]: 1 } });
    expect(danhDau(), "cờ đỏ phải được đánh dấu ngay khi trả lời, trước khi xem kết quả").not.toBeNull();
    xemKetQua();
    expect(screen.queryByTestId("qua")).toBeNull();
    expect(danhDau()).not.toBeNull();
    expect(document.body.textContent).toContain("Có dấu hiệu cần liên hệ y tế ngay");
    expect(document.querySelector('.sk2-kq a[href="tel:115"]')).not.toBeNull();
    const gap = document.querySelector<HTMLDetailsElement>("details.sk2-sau-kham")!;
    expect(gap.open).toBe(false);
    expect(gap.querySelector("summary")!.textContent).toContain("chỉ đọc sau khi đã được khám");
    for (const muc of document.querySelectorAll(".sk2-viec, .sk2-dong")) expect(gap.contains(muc)).toBe(true);
    expect(document.querySelector(".sk2-muc")).toBeNull();
    const canhBao = document.querySelector(".sk2-kq .sk2-do")!;
    expect(canhBao.compareDocumentPosition(gap) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("[SK-CD-06] xem kết quả không đẩy tiêu đề xuống dưới header dính", () => {
  it("tự cuộn tới ĐẦU khối kết quả (để `scroll-margin-top` có tác dụng) rồi mới đặt tiêu điểm", () => {
    const cuon = vi.fn(function (this: Element) {
      return this.className;
    });
    window.HTMLElement.prototype.scrollIntoView = cuon;
    veCongCu("giac-ngu", baiDayDu("giac-ngu", BE_8));
    xemKetQua();
    expect(cuon).toHaveBeenCalledWith({ block: "start" });
    expect(cuon.mock.results.map((r) => r.value)).toContain("sk2-kq");
    expect(document.activeElement?.className).toBe("sk2-kq");
  });
  it("CSS chừa chỗ cho header ở cả tiêu đề kết quả lẫn tiêu đề công cụ", () => {
    const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/suc-khoe-v2.css"), "utf8");
    const px = Number(css.match(/\.page \.sk2-kq,\.page \.sk2-dau h1\{scroll-margin-top:(\d+)px\}/)?.[1]);
    expect(px).toBeGreaterThanOrEqual(72);
  });
});

// ───────────── Mức «Nên gặp chuyên gia» (quyết định TẠM) ─────────────
/** Bài đủ câu (không cờ đỏ) rồi ghi đè vài đáp án; câu đào sâu hiện thêm cũng được trả lời. */
function baiVoi(ma: MaCongCu, nguoi: Nguoi6, doi: TraLoi): BaiLam {
  const bai = baiDayDu(ma, nguoi);
  const tuoi = docTuoi(ma, bai, true, HOM_NAY);
  if (!tuoi.ok) throw new Error("tuổi");
  const tl: TraLoi = { ...bai.tl, ...doi };
  for (let vong = 0; vong < 8; vong++) {
    for (const c of cauHoiCongCu(ma, tuoi.ng, tl).flatMap((n) => n.cau)) {
      if (tl[c.id] === undefined) tl[c.id] = c.t === "so" ? (c.min ?? 1) : c.o![0]![1];
    }
  }
  return { ...bai, tl: { ...tl, ...doi } };
}
const nhanMuc = () => document.querySelector(".sk2-muc")?.textContent ?? null;

describe("[SK-CD-04] mức «Nên gặp chuyên gia» hoặc khung WHO khuyên gặp bác sĩ ⇒ cũng không mời", () => {
  const moi = (ma: MaCongCu, bai: BaiLam) => {
    veCongCu(ma, bai);
    xemKetQua();
    return { qua: screen.queryByTestId("qua") !== null, danhDau: danhDau() !== null };
  };

  it("giấc ngủ: ngáy to thường xuyên ⇒ không quà; gợi ý vẫn bày thẳng, nhãn mức còn (không phải cờ đỏ)", () => {
    expect(moi("giac-ngu", baiVoi("giac-ngu", BE_8, { ngu_gio: 5, n_ngay: 2 }))).toEqual({ qua: false, danhDau: true });
    expect(nhanMuc()).toBe("Nên gặp chuyên gia");
    expect(document.querySelector("details.sk2-sau-kham")).toBeNull();
    expect(document.body.textContent).toContain("Việc làm được ngay");
  });

  it("đối chứng dương: cũng thiếu ngủ nhưng không ngáy ⇒ mức «Nên chú ý», VẪN mời", () => {
    expect(moi("giac-ngu", baiVoi("giac-ngu", BE_8, { ngu_gio: 5, n_ngay: 0 }))).toEqual({ qua: true, danhDau: false });
    expect(nhanMuc()).toBe("Nên chú ý");
  });

  it("BMI người lớn ở ngưỡng gặp chuyên gia ⇒ không quà; đối chứng cân nặng thường ⇒ mời", () => {
    expect(moi("bmi", baiVoi("bmi", BMI_LON, { cao: 160, can: 90 }))).toEqual({ qua: false, danhDau: true });
    expect(nhanMuc()).toBe("Nên gặp chuyên gia");
    cleanup();
    window.localStorage.clear(); // đối chứng = máy CHƯA từng có cảnh báo (mốc ẩn lời mời: `[SK-AN]`)
    expect(moi("bmi", baiVoi("bmi", BMI_LON, { cao: 165, can: 58 }))).toEqual({ qua: true, danhDau: false });
  });

  it.each([
    ["bmi", BMI_TRE, { cao: 128, can: 60 }, { cao: 128, can: 25 }],
    ["chieu-cao", CAO_TRE, { cao: 100 }, { cao: 128 }],
  ] as const)("%s trẻ: khung WHO khuyên gặp bác sĩ ⇒ không quà; số đo thường ⇒ mời", (ma, nguoi, lech, thuong) => {
    expect(moi(ma, baiVoi(ma, nguoi, { ...lech }))).toEqual({ qua: false, danhDau: true });
    expect(document.querySelector(".sk2-kq")!.textContent).toMatch(/bác sĩ hoặc chuyên gia dinh dưỡng|nên mang số đo đến bác sĩ/);
    cleanup();
    window.localStorage.clear(); // đối chứng = máy CHƯA từng có cảnh báo (mốc ẩn lời mời: `[SK-AN]`)
    expect(moi(ma, baiVoi(ma, nguoi, { ...thuong }))).toEqual({ qua: true, danhDau: false });
  });

  it("sổ gia đình: lượt có thẻ mức «gặp chuyên gia» ⇒ không quà", () => {
    veSo(so(LON_SO, { do1: 0, cao: 160, can: 90 }));
    expect(document.querySelector(".sk-kq-the.sk-kq-gap")).not.toBeNull();
    expect(screen.queryByTestId("qua")).toBeNull();
    expect(danhDau()).not.toBeNull();
  });

  it("sổ gia đình đối chứng dương: người lớn số đo thường ⇒ mời", () => {
    veSo(so(LON_SO, { do1: 0, cao: 165, can: 58 }));
    expect(document.querySelector(".sk-kq-the.sk-kq-gap")).toBeNull();
    expect(screen.getByTestId("qua")).toBeTruthy();
    expect(danhDau()).toBeNull();
  });
});

describe("[SK-CD-05] một vị từ, mọi dấu hiệu", () => {
  const SACH = { coDo: false, canHoTro: false, muc: ["on", "cy", "chua"], whoKhuyenBacSi: false };
  it("không dấu hiệu nào ⇒ mời; mỗi dấu hiệu đứng một mình ⇒ không mời", () => {
    expect(duocMoiSauKetQua(SACH)).toBe(true);
    for (const doi of [{ coDo: true }, { canHoTro: true }, { whoKhuyenBacSi: true }, { muc: ["on", "gap"] }]) {
      expect(duocMoiSauKetQua({ ...SACH, ...doi }), JSON.stringify(doi)).toBe(false);
    }
  });
  it("khung WHO: có nhãn hoặc ngoài ±3 SD mới tính là khuyên gặp bác sĩ", () => {
    expect(whoKhuyenBacSi(null)).toBe(false);
    expect(whoKhuyenBacSi({ nhan: null, phanVi: 40 })).toBe(false);
    expect(whoKhuyenBacSi({ nhan: { tiengViet: "thừa cân" }, phanVi: 90 })).toBe(true);
    expect(whoKhuyenBacSi({ nhan: null, phanVi: null })).toBe(true);
  });
});

// ───────────── OD-06: đường xem + in / lưu MIỄN PHÍ, không cổng, ở mức cảnh báo ─────────────
const nutIn = () => screen.queryByRole("button", { name: "In hoặc lưu PDF kết quả này" });
/** Bấm in và soi: mở hộp in ngay, không phiếu, không gọi mạng, không đụng cookie. */
function bamInKhongCong() {
  const inRa = vi.fn();
  vi.stubGlobal("print", inRa);
  vi.mocked(fetch).mockClear();
  const cookie = document.cookie;
  fireEvent.click(nutIn()!);
  expect(inRa).toHaveBeenCalledTimes(1);
  expect(fetch).not.toHaveBeenCalled();
  expect(document.cookie).toBe(cookie);
  expect(document.querySelector("input[type=tel]")).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
}

describe.each(CA)("[SK-IN-01] cờ đỏ · %s · %s · %s", (ma, _ai, co, nguoi) => {
  it("có nút in không cổng, nằm trong khối kết quả và SAU cảnh báo đi khám", () => {
    const bai = baiDayDu(ma, nguoi);
    veCongCu(ma, { ...bai, tl: { ...bai.tl, [co]: 1 } });
    expect(nutIn(), "chưa xem kết quả thì chưa có gì để in").toBeNull();
    xemKetQua();
    const canhBao = document.querySelector(".sk2-kq .sk2-do")!;
    expect(canhBao.textContent).toContain("115");
    expect(canhBao.compareDocumentPosition(nutIn()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(nutIn()!.closest(".sk2-kq")).not.toBeNull();
    bamInKhongCong();
    // In đúng thứ đang thấy: bấm in không tự mở phần gợi ý đang thu gọn.
    expect(document.querySelector<HTMLDetailsElement>("details.sk2-sau-kham")!.open).toBe(false);
  });
});

describe("[SK-IN-02] mức cảnh báo không cờ đỏ + đối chứng dương", () => {
  it.each([
    ["«Nên gặp chuyên gia» (giấc ngủ)", "giac-ngu", BE_8, { ngu_gio: 5, n_ngay: 2 }],
    ["khung WHO khuyên gặp bác sĩ (BMI trẻ)", "bmi", BMI_TRE, { cao: 128, can: 60 }],
  ] as const)("%s ⇒ in được không cổng, cùng hướng dẫn đang bày", (_ten, ma, nguoi, doi) => {
    veCongCu(ma, baiVoi(ma, nguoi, { ...doi }));
    xemKetQua();
    expect(document.querySelector(".sk2-kq")!.textContent).toContain("Việc làm được ngay");
    expect(screen.queryByTestId("qua")).toBeNull();
    bamInKhongCong();
  });

  it("đối chứng dương: kết quả thường ⇒ lời mời quà như cũ, KHÔNG thêm nút in", () => {
    veCongCu("giac-ngu", baiVoi("giac-ngu", BE_8, { ngu_gio: 5, n_ngay: 0 }));
    xemKetQua();
    expect(screen.getByTestId("qua").textContent).toBe("ket-qua");
    expect(nutIn()).toBeNull();
  });
});

describe("[SK-IN-03] sổ gia đình dưới cờ V2: nút PDF sẵn có vẫn không cổng ở mức cảnh báo", () => {
  it.each([
    ["cờ đỏ", BE_SO, { do_tre1: 1, ngu_gio: 9 }, ".sk-do"],
    ["khung «cần người lắng nghe»", LON_SO, { do1: 0, p1: 3, p2: 3 }, ".sk-hotro"],
  ] as const)("%s ⇒ bấm «Tải bản PDF» mở hộp in, cảnh báo nằm TRONG vùng in #sk-kq", (_ten, nguoi, tl, canhBao) => {
    vi.useFakeTimers();
    try {
      veSo(so(nguoi, { ...tl }));
      const inRa = vi.fn();
      vi.stubGlobal("print", inRa);
      vi.mocked(fetch).mockClear();
      fireEvent.click(screen.getByRole("button", { name: /Tải bản PDF của/ }));
      act(() => void vi.advanceTimersByTime(1000));
      expect(inRa).toHaveBeenCalledTimes(1);
      expect(fetch).not.toHaveBeenCalled();
      expect(document.querySelector("input[type=tel]")).toBeNull();
      expect(document.querySelector(`#sk-kq ${canhBao}`)).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("cờ đỏ: trong vùng in, cảnh báo đứng TRƯỚC lưới gợi ý", () => {
    veSo(so(BE_SO, { do_tre1: 1, ngu_gio: 9 }));
    const canhBao = document.querySelector("#sk-kq .sk-do")!;
    const luoi = document.querySelector("#sk-kq .sk-kq-luoi")!;
    expect(canhBao.compareDocumentPosition(luoi) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("[SK-IN-04] CSS in (hai luồng dùng chung một tệp)", () => {
  const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/suc-khoe-in.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  // Khối dự phòng cho trình duyệt không có :has() — tách ra để soi riêng.
  const duPhong = /@supports not selector\(:has\(\*\)\) \{([\s\S]*?)\n {2}\}/.exec(css)?.[1] ?? "";
  const ngoaiDuPhong = css.replace(/@supports not selector\(:has\(\*\)\) \{[\s\S]*?\n {2}\}/, "");
  const dong = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

  it("luật «ẩn cả trang» không phạm vi CHỈ còn trong khối dự phòng; ngoài khối đó chỉ áp khi có #sk-kq (không thì sáu công cụ in giấy trắng)", () => {
    expect(ngoaiDuPhong).not.toMatch(/(^|[}{])\s*body \* \{/);
    expect(ngoaiDuPhong).toContain("body:has(#sk-kq) * { visibility: hidden !important; }");
  });
  it("cờ TẮT in y như trước trên MỌI trình duyệt: bốn luật cũ còn nguyên văn (hai luật ẩn/hiện trong khối dự phòng, hai luật trình bày ngoài khối)", () => {
    expect(dong(duPhong)).toEqual([
      "body * { visibility: hidden !important; }",
      "#sk-kq, #sk-kq * { visibility: visible !important; }",
      ".sk2, .sk2 *, .ggd-vung-in, .ggd-vung-in * { visibility: visible !important; }",
    ]);
    expect(dong(ngoaiDuPhong)).toContain('#sk-kq { position: absolute !important; left: 0; top: 0; width: 100% !important; background: #fff !important; color: #111 !important; }');
    expect(dong(ngoaiDuPhong)).toContain("#sk-kq .sk-toast, #sk-kq button { display: none !important; }");
    // Dòng cứu V2 không được chạm thứ gì của trang cờ tắt.
    const trangCu = readFileSync(resolve(process.cwd(), "components/public/suc-khoe/suc-khoe-view.tsx"), "utf8");
    expect(trangCu).not.toMatch(/\bsk2\b|ggd-vung-in/);
  });
  it("sáu công cụ: chỉ in khối kết quả, bỏ nút in, mực tối kể cả khi trang đang ở giao diện tối", () => {
    expect(css).toContain("body:has(.sk2-kq) :not(:has(.sk2-kq)):not(.sk2-kq):not(.sk2-kq *) { display: none !important; }");
    expect(css).toContain(".sk2-kq .sk2-in, .sk2-kq .ggd-p { display: none !important; }");
    // Hình vẽ bằng màu nền: giấy mặc định không in nền ⇒ mất dải khuyến nghị và kim trong khi chú thích vẫn nhắc tới.
    expect(css).toContain(".page .sk2-kq .sk2-hinh { -webkit-print-color-adjust: exact; print-color-adjust: exact; --text: #111;");
    // Không bỏ đệm khung bọc thì kết quả dài ra thêm một trang TRẮNG.
    expect(css).toContain("body:has(.sk2-kq), body:has(.sk2-kq) :has(.sk2-kq) { margin: 0 !important; padding: 0 !important; min-height: 0 !important; }");
    expect(css).toContain("body:has(.sk2-kq) .sk2-kq { margin: 0 !important; padding: 0 !important; border: 0 !important; }");
    expect(css).toContain(".page .sk2-kq, .page .sk2-kq * { color: #111 !important; }");
  });
});

describe("[SK-IN-05] bản in «Sổ gia đình» khi V2 BẬT: không trang trắng, mực tối; cờ TẮT không dính luật nào", () => {
  const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/suc-khoe-in.css"), "utf8");
  it.each([
    "body:has(.sk2-so #sk-kq) :not(:has(#sk-kq)):not(#sk-kq):not(#sk-kq *) { display: none !important; }",
    "body:has(.sk2-so #sk-kq), body:has(.sk2-so #sk-kq) :has(#sk-kq) { margin: 0 !important; padding: 0 !important; min-height: 0 !important; }",
    "body:has(.sk2-so) #sk-kq { position: static !important; margin: 0 !important; padding: 0 !important; border: 0 !important; }",
    ".page .sk2-so #sk-kq * { color: #111 !important; -webkit-text-fill-color: #111 !important; }",
  ])("có luật: %s", (luat) => {
    expect(css).toContain(luat);
  });

  it("móc của các luật có thật: trang sổ V2 bọc `.sk2-so` quanh `#sk-kq`; dựng trang cờ TẮT thì không có `.sk2-so`", () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu(so(BE_SO, { do_tre1: 0, ngu_gio: 9 }), {}));
    const v2 = render(<SoGiaDinh boQua={BO} />);
    expect(v2.container.querySelector(".sk2-so #sk-kq")).not.toBeNull();
    cleanup();
    const tat = render(<SucKhoeTrang daMoKhoa v2={false} boQua={BO} />);
    expect(tat.container.querySelector("#sk-kq")).not.toBeNull();
    expect(tat.container.querySelector(".sk2-so, .sk2, .sk2-kq")).toBeNull();
  });
});

// ───────────── Sổ sức khỏe gia đình (luồng cũ dưới cờ V2) ─────────────
const BE_SO = { id: "n-be", ten: "Bé Thử", vt: "Con", ns: "2018-03-01", gt: "nu" as const, mt: false };
const LON_SO = { id: "n-lon", ten: "Mẹ Thử", vt: "Mẹ", ns: "1990-05-02", gt: "nu" as const, mt: false };
const so = (nguoi: typeof BE_SO | typeof LON_SO, tl: TraLoi): Nguoi[] => [{ ...nguoi, daThay: [], luot: [{ id: "l1", ngay: HOM_NAY, tl, xoay: [], xtl: {} }] }];
const veSo = (ds: Nguoi[]) => {
  window.localStorage.setItem(KHOA_LUU, ghiSoLuu(ds, {}));
  return render(<SucKhoeTrang daMoKhoa={false} v2 boQua={BO} />);
};

describe("[SK-CD-02] sổ gia đình dưới cờ V2", () => {
  it("đối chứng dương: lượt không cờ đỏ ⇒ có lời mời quà", () => {
    veSo(so(BE_SO, { do_tre1: 0, ngu_gio: 9 }));
    expect(screen.getByTestId("qua").textContent).toBe("ket-qua");
    expect(danhDau()).toBeNull();
  });

  it.each(["do_tre1", "do_tre2"])("lượt có cờ đỏ %s ⇒ không quà, có đánh dấu, cảnh báo còn", (co) => {
    veSo(so(BE_SO, { [co]: 1, ngu_gio: 9 }));
    expect(document.querySelector(".sk-kq .sk-do")).not.toBeNull();
    expect(screen.queryByTestId("qua")).toBeNull();
    expect(danhDau()).not.toBeNull();
  });

  it("khung «cần người lắng nghe» (hỗ trợ tâm lý, có số khẩn cấp) ⇒ cũng không quà", () => {
    veSo(so(LON_SO, { do1: 0, p1: 3, p2: 3 }));
    expect(document.querySelector(".sk-hotro")).not.toBeNull();
    expect(document.querySelector(".sk-kq .sk-do")).toBeNull();
    expect(screen.queryByTestId("qua")).toBeNull();
    expect(danhDau()).not.toBeNull();
  });

  it("bài ĐANG LÀM có cờ đỏ ⇒ cảnh báo bật ngay, còn nguyên cả khi đã sang phần khác", () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu(so(BE_SO, { do_tre1: 0, ngu_gio: 9 }), {}));
    const boc = ({ children }: { children: ReactNode }) => (
      <CongThongTinProvider nguon="suc-khoe" daMoKhoaBanDau cauHinh={{ tieuDe: "t", moTa: "m", nut: "n", okMoTa: "ok", okNut: "ok" }}>
        {children}
      </CongThongTinProvider>
    );
    const { result } = renderHook(() => useSucKhoeVm({ v2: true }), { wrapper: boc });
    expect(result.current.khongMoi).toBe(false);
    act(() => result.current.nguoi[0]!.batDau());
    let daTraLoiCo = false;
    for (let buoc = 0; buoc < 14 && !daTraLoiCo; buoc++) {
      const h = result.current.hoi;
      if (!h.co || h.laXoay) break;
      if (h.laDo) {
        act(() => h.cau[0]!.o.find((o) => o.t === "Có")!.pick());
        daTraLoiCo = true;
        break;
      }
      for (let lan = 0; lan < 40; lan++) {
        const hh = result.current.hoi;
        if (!hh.co) break;
        const c = [...hh.cau, ...hh.ds.flatMap((d) => d.cau)].find((x) => x.v === "");
        if (!c) break;
        act(() => (c.laSo ? c.nhap({ target: { value: c.id === "can" ? "26" : "128" } }) : c.o[0]!.pick()));
      }
      act(() => {
        const hh = result.current.hoi;
        if (hh.co) hh.tiep();
      });
    }
    expect(daTraLoiCo, "luồng cũ phải đi tới phần dấu hiệu cần lưu ý").toBe(true);
    expect(result.current.khongMoi).toBe(true);
    // Trả lời nốt các câu còn lại của phần này rồi đi tiếp.
    for (let lan = 0; lan < 5; lan++) {
      const hh = result.current.hoi;
      const c = hh.co ? hh.cau.find((x) => x.v === "") : undefined;
      if (!c) break;
      act(() => c.o[0]!.pick());
    }
    act(() => {
      const h = result.current.hoi;
      if (h.co) h.tiep();
    });
    const sau = result.current.hoi;
    expect(sau.co && !sau.laDo).toBe(true);
    expect(result.current.khongMoi).toBe(true);
  });

  it("cờ V2 TẮT: không thêm đánh dấu nào (giao diện cũ y như trước)", () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu(so(BE_SO, { do_tre1: 1, ngu_gio: 9 }), {}));
    render(<SucKhoeTrang daMoKhoa />);
    expect(document.querySelector(".sk-kq .sk-do")).not.toBeNull();
    expect(danhDau()).toBeNull();
  });
});

// ───────────── W2-05: cổng lời mời theo CẢ SỔ ─────────────
const ME_THUONG = { ...LON_SO, daThay: [], luot: [{ id: "l-me", ngay: HOM_NAY, tl: { do1: 0, cao: 165, can: 58 } as TraLoi, xoay: [], xtl: {} }] };
const nguoiCo = (n: typeof BE_SO | typeof LON_SO, id: string, tl: TraLoi): Nguoi => ({ ...n, id, daThay: [], luot: [{ id: "l-" + id, ngay: HOM_NAY, tl, xoay: [], xtl: {} }] });
const chipNguoi = (ten: string) => [...document.querySelectorAll<HTMLButtonElement>(".sk-chip-n")].find((b) => b.textContent === ten)!;
const hookSo = () => {
  const boc = ({ children }: { children: ReactNode }) => (
    <CongThongTinProvider nguon="suc-khoe" daMoKhoaBanDau cauHinh={{ tieuDe: "t", moTa: "m", nut: "n", okMoTa: "ok", okNut: "ok" }}>
      {children}
    </CongThongTinProvider>
  );
  return renderHook(() => useSucKhoeVm({ v2: true }), { wrapper: boc });
};

describe("[SK-CD-07] một người trong sổ đang cảnh báo ⇒ CẢ SỔ không mời, kể cả khi đang xem người khác", () => {
  it.each([
    ["cờ đỏ", nguoiCo(BE_SO, "n-be", { do_tre1: 1, ngu_gio: 9 })],
    ["«Nên gặp chuyên gia»", nguoiCo({ ...LON_SO, ten: "Bố Thử" }, "n-bo", { do1: 0, cao: 160, can: 90 })],
    ["khung «cần người lắng nghe»", nguoiCo({ ...LON_SO, ten: "Bố Thử" }, "n-bo", { do1: 0, p1: 3, p2: 3 })],
  ] as const)("%s: đang xem mẹ (bình thường) vẫn không quà, còn đánh dấu", (_ten, kia) => {
    veSo([ME_THUONG, kia]);
    // Mặc định đang xem mẹ (người đầu sổ); bấm sang người kia rồi quay lại — cổng không đổi theo người đang xem.
    for (const ten of [kia.ten, ME_THUONG.ten]) {
      fireEvent.click(chipNguoi(ten));
      expect(screen.queryByTestId("qua"), ten).toBeNull();
      expect(danhDau(), ten).not.toBeNull();
    }
    expect(document.querySelector(".sk-kq .sk-do"), "đang xem mẹ, không phải người cảnh báo").toBeNull();
  });

  it("đối chứng dương: sổ không ai cảnh báo ⇒ vẫn mời ở mọi người", () => {
    veSo([ME_THUONG, nguoiCo(BE_SO, "n-be", { do_tre1: 0, ngu_gio: 9 })]);
    for (const ten of [BE_SO.ten, ME_THUONG.ten]) {
      fireEvent.click(chipNguoi(ten));
      expect(screen.getByTestId("qua"), ten).toBeTruthy();
      expect(danhDau(), ten).toBeNull();
    }
  });

  it("chỉ lượt MỚI NHẤT tính: lượt cũ có cờ đỏ, lượt mới đã hết ⇒ mời", () => {
    const be = nguoiCo(BE_SO, "n-be", { do_tre1: 0, ngu_gio: 9 });
    be.luot.push({ id: "cu", ngay: "2026-10-01", tl: { do_tre1: 1, ngu_gio: 9 }, xoay: [], xtl: {} });
    veSo([ME_THUONG, be]);
    expect(screen.getByTestId("qua")).toBeTruthy();
    expect(danhDau()).toBeNull();
  });

  it("bài TẠM DỪNG của người khác đã trả lời cờ đỏ ⇒ vẫn không mời; đối chứng: cùng bài, trả lời «Không» ⇒ mời", () => {
    for (const [co, mongDoi] of [[1, true], [0, false]] as const) {
      window.localStorage.clear();
      window.localStorage.setItem(KHOA_LUU, ghiSoLuu([ME_THUONG, nguoiCo(BE_SO, "n-be", { do_tre1: 0, ngu_gio: 9 })], {}));
      window.sessionStorage.setItem(KHOA_PHIEN_DO, JSON.stringify({ "n-be": { mid: "n-be", buoc: 1, tl: { do_tre1: co }, xoay: null, xtl: {} } }));
      const { result, unmount } = hookSo();
      expect(result.current.khongMoi, `do_tre1=${co}`).toBe(mongDoi);
      unmount();
      window.sessionStorage.clear();
    }
  });

  it("bài ĐANG MỞ: đổi «Có» thành «Không» ⇒ cổng mở lại ngay (không bị bản lưu trễ một nhịp giữ đóng)", () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu([nguoiCo(BE_SO, "n-be", { do_tre1: 0, ngu_gio: 9 })], {}));
    const { result } = hookSo();
    act(() => result.current.nguoi[0]!.batDau());
    const dap = (chu: string) => {
      for (let buoc = 0; buoc < 14; buoc++) {
        const h = result.current.hoi;
        if (!h.co) break;
        if (h.laDo) return act(() => h.cau[0]!.o.find((o) => o.t === chu)!.pick());
        for (let lan = 0; lan < 40; lan++) {
          const hh = result.current.hoi;
          const c = hh.co ? [...hh.cau, ...hh.ds.flatMap((d) => d.cau)].find((x) => x.v === "") : undefined;
          if (!c) break;
          act(() => (c.laSo ? c.nhap({ target: { value: c.id === "can" ? "26" : "128" } }) : c.o[0]!.pick()));
        }
        act(() => {
          const hh = result.current.hoi;
          if (hh.co) hh.tiep();
        });
      }
      throw new Error("không tới được phần dấu hiệu cần lưu ý");
    };
    dap("Có");
    expect(result.current.khongMoi).toBe(true);
    dap("Không");
    expect(result.current.khongMoiTheoBai).toBe(false);
    // Cảnh báo đã HIỆN thì lời mời vẫn ẩn 24 giờ (quyết định W2-05, `[SK-AN]`), kể cả khi sửa lại câu trả lời.
    expect(result.current.khongMoi).toBe(true);
  });
});

// ───────────── Nút mời học trên khung trang ─────────────
describe("[SK-CD-03] CSS ẩn nút mời học khi đang có cảnh báo", () => {
  const goc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
  const dong = goc("app/(public)/pub-design/suc-khoe-v2.css")
    .split(/\r?\n/)
    .filter((d) => d.startsWith(".page:has([data-canh-bao-y-te])"));

  it("quy tắc khớp nút header, thanh đáy, cụm nút nổi, thanh quà đầu trang CHỈ khi có đánh dấu; link quà TRONG MENU không bị ẩn (OD-06)", () => {
    expect(dong).toHaveLength(1);
    expect(dong[0]).toMatch(/\{display:none!important\}$/);
    const chon = dong[0]!.slice(0, dong[0]!.indexOf("{"));
    const dung = (coCanhBao: boolean) => {
      document.body.innerHTML = `<div class="page"><header><a id="h" href="/lien-he?free-trial=true">Đặt buổi học thử</a></header><div class="fab" id="f"></div><div class="mbar" id="m"></div><a id="lh" href="/lien-he">Liên hệ</a><a id="g" href="tel:115">115</a><p id="lv" class="wrap ggd-lv" data-loi-vao-qua="">Mở quà đã nhận</p><div class="nav-goc-panel"><a id="mn" data-loi-vao-qua="" href="/goc-gia-dinh/qua/disc">Mở quà đã nhận · DISC</a></div><div class="mnav-nhom"><a id="mm" data-loi-vao-qua="" href="/goc-gia-dinh/qua/disc">Mở quà đã nhận · DISC</a></div>${coCanhBao ? '<span data-canh-bao-y-te=""></span>' : ""}</div>`;
      return ["h", "f", "m", "lh", "g", "lv", "mn", "mm"].filter((id) => document.getElementById(id)!.matches(chon));
    };
    expect(dung(true)).toEqual(["h", "f", "m", "lv"]);
    expect(dung(false)).toEqual([]);
    document.body.innerHTML = "";
  });

  it("lớp mà quy tắc nhắm là lớp thật của thanh quà đầu trang", () => {
    expect(goc("components/public/goc-gia-dinh/thanh-qua-da-nhan.tsx")).toContain('<p className="wrap ggd-lv" data-loi-vao-qua="">');
    expect(goc("components/public/goc-gia-dinh/loi-vao-qua-trong-menu.tsx")).not.toContain("ggd-lv");
  });

  it("nút mời học thật trên header và menu điện thoại vẫn mang đúng liên kết mà quy tắc nhắm", () => {
    for (const p of ["components/public/header.tsx", "components/sections/mobile-nav-drawer.tsx"]) {
      expect(goc(p), p).toContain('href="/lien-he?free-trial=true"');
    }
    expect(goc("app/(public)/suc-khoe/page.tsx")).toContain('import "@/app/(public)/pub-design/suc-khoe-v2.css";');
  });
});
