// @vitest-environment jsdom
/**
 * [SK-DT-*] Chữ phải đúng ĐỐI TƯỢNG đang xem (lát 12, W2-BMI): người từ 18 tuổi không đọc câu viết cho «con»; người lớn không được diễn giải
 * bằng thang trẻ em / WHO. Cùng ô cảnh báo cờ đỏ phải được đưa vào tầm nhìn ngay khi hiện (W2-… 390x844).
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { TrangCongCu } from "./trang-cong-cu";
import { goiYTheoDoiTuong, NOI_DUNG } from "./noi-dung";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";

const dtQua = vi.hoisted(() => ({ ds: [] as (string | null)[] }));
vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({
  KhoiNhanQua: (p: { doiTuong?: string }) => (dtQua.ds.push(p.doiTuong ?? null), (<div data-testid="qua" />)),
}));

vi.mock("@/lib/goc-gia-dinh/su-kien", () => ({ ghiSuKien: vi.fn() }));
vi.mock("../suc-khoe-trang", () => ({ SucKhoeTrang: () => null }));

beforeAll(() => (datHomNay as (s: string | null) => void)("2026-11-30"));
afterAll(() => (datHomNay as (s: string | null) => void)(null));
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/suc-khoe");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const moCongCu = (ten: RegExp) => fireEvent.click(screen.getByRole("button", { name: ten }));
const traLoiHet = () => {
  for (let v = 0; v < 6; v++)
    for (const cau of document.querySelectorAll<HTMLElement>("[data-cau]")) {
      const o = within(cau).queryAllByRole("radio") as HTMLInputElement[];
      if (o.length && !o.some((x) => x.checked)) fireEvent.click(o[0]!);
    }
};
const xem = () => fireEvent.click(screen.getByRole("button", { name: "Xem kết quả" }));
/** Từ «con» / «bé» / «trẻ» đứng riêng (không bắt «condition», «con số»…). */
const NOI_VE_TRE = /(^|[^\p{L}])(con|bé|trẻ|em bé)([^\p{L}]|$)/iu;

describe("[SK-DT-01] BMI người lớn không đọc chữ viết cho con", () => {
  function bmiNguoiLon(tuoi: string, can: string, cao: string) {
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Cân nặng và BMI/);
    fireEvent.click(screen.getByRole("radio", { name: "Người lớn (từ 18 tuổi)" }));
    fireEvent.change(screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }), { target: { value: tuoi } });
    fireEvent.change(screen.getByRole("textbox", { name: /Cân nặng/ }), { target: { value: can } });
    fireEvent.change(screen.getByRole("textbox", { name: /Chiều cao/ }), { target: { value: cao } });
    traLoiHet();
    xem();
    return document.querySelector(".sk2-kq")!;
  }

  it("35 tuổi, BMI bình thường: «Việc làm được ngay» + «Cả nhà cùng làm» + cả màn kết quả không nhắc con / bé / trẻ", () => {
    const kq = bmiNguoiLon("35", "62", "165");
    expect(kq.textContent).toContain("Việc làm được ngay");
    expect(kq.textContent, kq.textContent!).not.toMatch(NOI_VE_TRE);
    // không dùng thang tăng trưởng trẻ em (điểm z, BMI theo tuổi); nguồn «WHO Expert Consultation 2004 · IDI-WPRO» là ngưỡng người lớn châu Á của động cơ
    expect(kq.textContent).not.toMatch(/điểm z|thang z|BMI theo tuổi|bảng chuẩn|bSDb|(BMI thô)/);
  });

  it("35 tuổi, BMI cao (mức gặp chuyên gia): vẫn không nhắc con / bé / trẻ", () => {
    const kq = bmiNguoiLon("35", "95", "160");
    expect(kq.textContent, kq.textContent!).not.toMatch(NOI_VE_TRE);
  });

  it("đối chứng: BMI của bé (dưới 18 tuổi) vẫn giữ câu nói với con", () => {
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Cân nặng và BMI/);
    fireEvent.click(screen.getByRole("radio", { name: "Con (dưới 18 tuổi)" }));
    fireEvent.change(screen.getByRole("combobox", { name: /Tháng sinh/ }), { target: { value: "3" } });
    fireEvent.change(screen.getByRole("combobox", { name: /Năm sinh/ }), { target: { value: "2018" } });
    fireEvent.click(screen.getByRole("radio", { name: "Con gái" }));
    fireEvent.change(screen.getByRole("textbox", { name: /Cân nặng/ }), { target: { value: "25" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Chiều cao/ }), { target: { value: "128" } });
    traLoiHet();
    xem();
    expect(document.querySelector(".sk2-kq")!.textContent).toContain("Nói với con về việc ăn uống");
  });

  it("mọi công cụ có bản người lớn thì bản đó không nhắc con / bé / trẻ", () => {
    for (const [ma, nd] of Object.entries(NOI_DUNG)) {
      if (!nd.nguoiLon) continue;
      const g = goiYTheoDoiTuong(nd, true);
      expect([ma, [...g.viecLam, g.caNha].filter((c) => NOI_VE_TRE.test(c))]).toEqual([ma, []]);
      expect(goiYTheoDoiTuong(nd, false)).toBe(nd);
    }
  });

  it("dinh dưỡng, 40 tuổi: không nhắc con", () => {
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Nếp ăn ở nhà/);
    fireEvent.change(screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }), { target: { value: "40" } });
    traLoiHet();
    xem();
    const kq = document.querySelector(".sk2-kq")!;
    const vl = [...kq.querySelectorAll(".sk2-viec li")].map((x) => x.textContent!);
    expect(vl.filter((c) => NOI_VE_TRE.test(c))).toEqual([]);
  });
});

describe("[SK-DT-03] khối nhận quà nhận đúng đối tượng", () => {
  const lam = (adult: boolean) => {
    dtQua.ds.length = 0;
    render(<TrangCongCu boQua={boQuaDangBat("suc-khoe")} coWho />);
    moCongCu(/Con ngủ vậy đã đủ chưa/);
    fireEvent.change(screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }), { target: { value: adult ? "35" : "8" } });
    traLoiHet();
    xem();
    return dtQua.ds.at(-1);
  };
  it("người lớn ⇒ doiTuong=nguoi-lon; bé ⇒ không truyền (chữ cũ)", () => {
    expect(lam(true)).toBe("nguoi-lon");
    cleanup();
    window.sessionStorage.clear();
    expect(lam(false)).toBeNull();
  });
});

describe("[SK-DT-02] ô cảnh báo cờ đỏ trong phiếu được đưa vào tầm nhìn", () => {
  it("chọn «Có» ở câu dấu hiệu ⇒ cuộn tới ô cảnh báo (nearest), đúng một lần; chọn tiếp không cuộn lại", () => {
    const cuon = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = cuon;
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Con ngủ vậy đã đủ chưa/);
    cuon.mockClear();
    fireEvent.change(screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }), { target: { value: "8" } });
    expect(document.querySelector(".sk2-do")).toBeNull();
    const cauDo = document.querySelector<HTMLElement>("[data-cau=do_tre1]")!;
    const co = within(cauDo).getAllByRole("radio")[1] as HTMLInputElement; // «Có»
    fireEvent.click(co);
    const o = document.querySelector<HTMLElement>(".sk2-do")!;
    expect(o).not.toBeNull();
    const goiToi = cuon.mock.contexts.map((c, i) => [c, cuon.mock.calls[i]![0]]);
    expect(goiToi).toContainEqual([o, { block: "nearest" }]);
    expect(cuon.mock.contexts.filter((c) => c === o)).toHaveLength(1);
    fireEvent.click(within(cauDo).getAllByRole("radio")[1]!);
    expect(cuon.mock.contexts.filter((c) => c === o)).toHaveLength(1);
  });
});

describe("[SK-DT-02] câu hỏi tuổi và lời hỏi theo giọng ba/mẹ – con", () => {
  it("giấc ngủ: «Con hiện tại bao nhiêu tuổi rồi?»; câu hỏi của động cơ gọi «con» khi bé nhỏ, «bạn» khi từ 18 tuổi", () => {
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Con ngủ vậy đã đủ chưa/);
    const o = screen.getByRole("textbox", { name: "Con hiện tại bao nhiêu tuổi rồi?" });
    fireEvent.change(o, { target: { value: "9" } });
    expect(document.body.textContent).toContain("Trung bình mỗi đêm con ngủ được bao nhiêu giờ?");
    fireEvent.change(o, { target: { value: "35" } });
    expect(document.body.textContent).toContain("Trung bình mỗi đêm bạn ngủ được bao nhiêu giờ?");
    expect(document.body.textContent).not.toContain("Người được xem");
  });

  it("BMI người lớn: hỏi «Bạn bao nhiêu tuổi?», không gọi người lớn là «con»", () => {
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Cân nặng và BMI/);
    fireEvent.click(screen.getByRole("radio", { name: "Người lớn (từ 18 tuổi)" }));
    expect(screen.getByRole("textbox", { name: "Bạn bao nhiêu tuổi?" })).not.toBeNull();
    expect(screen.queryByText("Con hiện tại bao nhiêu tuổi rồi?")).toBeNull();
  });
});
