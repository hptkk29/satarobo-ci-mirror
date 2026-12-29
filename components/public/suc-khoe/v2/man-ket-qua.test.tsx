// @vitest-environment jsdom
/**
 * [SK-MAN-*] Kết quả là MỘT MÀN RIÊNG trong `/suc-khoe` (Figma 227:215695 / 219336 / 219692): quay lại sửa được, nút Back chạy, URL không
 * đổi và lịch sử không mang dữ liệu; cổng OD-06 đúng NGAY từ bước nhập; màn khẩn cấp chiếm cả trang và không có lời mời nào.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { KHOA_AN_LOI_MOI } from "../an-loi-moi";
import { NOI_DUNG } from "./noi-dung";
import { TrangCongCu } from "./trang-cong-cu";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => <div data-testid="qua" /> }));

const BO = boQuaDangBat("suc-khoe")!;
const DAU = "sataKetQuaSucKhoe";

beforeAll(() => (datHomNay as (s: string | null) => void)("2026-11-30"));
afterAll(() => (datHomNay as (s: string | null) => void)(null));
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState({ goc: 1 }, "", "/suc-khoe");
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const mo = (ma: keyof typeof NOI_DUNG) => fireEvent.click(screen.getByRole("button", { name: new RegExp(NOI_DUNG[ma].cauHoi.replace("?", "\\?")) }));
const tuoi = (v: string) => fireEvent.change(screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }), { target: { value: v } });
const traLoi = (chon: Record<string, number> = {}) => {
  for (let v = 0; v < 6; v++)
    for (const cau of document.querySelectorAll<HTMLElement>("[data-cau]")) {
      const o = within(cau).queryAllByRole("radio") as HTMLInputElement[];
      if (o.length && !o.some((x) => x.checked)) fireEvent.click(o[chon[cau.dataset.cau!] ?? 0]!);
    }
};
const xem = () => fireEvent.click(screen.getByRole("button", { name: "Xem kết quả" }));
const phieu = () => document.querySelector<HTMLElement>(".sk2-hoi")!;
const kq = () => document.querySelector<HTMLElement>(".sk2-kq");
const man = () => document.querySelector(".skv-cc")!.getAttribute("data-man");
const dauCanhBao = () => document.querySelector("[data-canh-bao-y-te]");
const lamGiacNgu = (chon: Record<string, number> = {}) => {
  render(<TrangCongCu boQua={BO} coWho />);
  mo("giac-ngu");
  tuoi("8");
  traLoi(chon);
};

describe("[SK-MAN-01] kết quả thường là màn riêng", () => {
  it("phiếu, đầu trang và cột ghi chú của phiếu biến mất; đúng một H1 là tên kết quả; đường dẫn thêm «Kết quả»", () => {
    lamGiacNgu();
    // Đối chứng trước khi xem: ba khối này CÓ trên trang.
    for (const l of [".skv-cc-dau", ".skv-cc-ben"]) expect(document.querySelector(l), l).not.toBeNull();
    expect(phieu().hidden).toBe(false);
    xem();
    expect(man()).toBe("ket-qua");
    expect(phieu().hidden).toBe(true);
    for (const l of [".skv-cc-dau", ".skv-cc-ben"]) expect(document.querySelector(l), l).toBeNull();
    expect(Array.from(document.querySelectorAll("h1"), (h) => h.textContent)).toEqual(["Kết quả: giấc ngủ"]);
    expect(document.querySelector(".skv-duong [aria-current]")!.textContent).toBe("Kết quả");
    expect(kq()!.querySelector(".sk2-kq-hieu h2")!.textContent).toBe("Hiểu kết quả");
    // «Hiểu kết quả» chỉ gồm chữ của động cơ + giới hạn công cụ.
    expect(kq()!.querySelectorAll(".sk2-kq-hieu .sk2-dong li").length).toBeGreaterThan(0);
    expect(kq()!.querySelector(".sk2-kq-hieu")!.textContent).toContain(NOI_DUNG["giac-ngu"].gioiHan);
    expect(screen.getByTestId("qua")).toBeTruthy();
  });

  it("giữ bài / xoá bài vẫn trong tầm tay ở màn kết quả, đúng MỘT bộ, không nằm ngoài khối bị ẩn khi in", () => {
    lamGiacNgu();
    xem();
    expect(screen.getAllByRole("checkbox", { name: /Giữ câu trả lời trên máy này/ })).toHaveLength(1);
    const xoa = screen.getByRole("button", { name: "Xoá kết quả này" });
    expect(xoa.closest(".sk2-in")).not.toBeNull();
    expect(screen.getByRole("checkbox", { name: /Giữ câu trả lời/ }).closest(".sk2-in")).not.toBeNull();
    fireEvent.click(xoa);
    expect(kq()).toBeNull();
    expect((screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }) as HTMLInputElement).value).toBe("");
  });
});

describe("[SK-MAN-02] quay lại và nút Back", () => {
  it("lịch sử chỉ thêm DẤU tên công cụ (không đáp án, không số đo), URL giữ nguyên", () => {
    const day = vi.spyOn(window.history, "pushState");
    lamGiacNgu();
    xem();
    expect(day).toHaveBeenCalledTimes(1);
    expect(day.mock.calls[0]![0]).toEqual({ [DAU]: "giac-ngu" });
    expect(day.mock.calls[0]![2]).toBeUndefined();
    expect(window.location.pathname + window.location.search + window.location.hash).toBe("/suc-khoe");
  });

  it("«Sửa câu trả lời» ⇒ về phiếu, đáp án còn nguyên, trả lại mục lịch sử đã đẩy", async () => {
    const lui = vi.spyOn(window.history, "back");
    lamGiacNgu();
    xem();
    fireEvent.click(screen.getByRole("button", { name: "Sửa câu trả lời" }));
    expect(lui).toHaveBeenCalledTimes(1);
    expect(kq()).toBeNull();
    expect(phieu().hidden).toBe(false);
    expect(man()).toBe("hoi");
    expect(document.querySelector(".skv-cc-dau")).not.toBeNull();
    expect((screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }) as HTMLInputElement).value).toBe("8");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Xem kết quả" }));
    await waitFor(() => expect((window.history.state as Record<string, unknown>)[DAU]).toBeUndefined());
  });

  it("nút Back của trình duyệt ⇒ về phiếu; Forward ⇒ lại màn kết quả", async () => {
    lamGiacNgu();
    xem();
    act(() => window.history.back());
    await waitFor(() => expect(kq()).toBeNull());
    expect(phieu().hidden).toBe(false);
    act(() => window.history.forward());
    await waitFor(() => expect(kq()).not.toBeNull());
    expect(phieu().hidden).toBe(true);
  });

  it.each(["Thử công cụ khác", "Tất cả công cụ"])("«%s» rời màn kết quả ⇒ về danh sách và không để lại mục lịch sử thừa", (nhan) => {
    const lui = vi.spyOn(window.history, "back");
    lamGiacNgu();
    xem();
    fireEvent.click(screen.getByRole("button", { name: nhan }));
    expect(lui).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Báo cáo sức khỏe riêng cho từng người trong nhà");
  });

  it("đối chứng: đổi công cụ khi còn ở PHIẾU ⇒ không đụng lịch sử", () => {
    const lui = vi.spyOn(window.history, "back");
    lamGiacNgu();
    fireEvent.click(screen.getByRole("button", { name: "Tất cả công cụ" }));
    expect(lui).not.toHaveBeenCalled();
  });
});

describe("[SK-MAN-03] OD-06 đúng NGAY từ bước nhập, không chờ sang màn kết quả", () => {
  it("vừa đánh dấu cờ đỏ ở phiếu ⇒ có dấu cảnh báo + mốc 24 giờ, chưa cần bấm gì; quay lại từ màn khẩn cấp vẫn còn", () => {
    render(<TrangCongCu boQua={BO} coWho />);
    mo("giac-ngu");
    tuoi("8");
    expect(dauCanhBao()).toBeNull();
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).toBeNull();
    fireEvent.click(within(document.querySelector<HTMLElement>('[data-cau="do_tre1"]')!).getByRole("radio", { name: "Có" }));
    expect(man()).toBe("hoi");
    expect(dauCanhBao()).not.toBeNull();
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).not.toBeNull();
    traLoi({ do_tre1: 1 });
    xem();
    fireEvent.click(screen.getByRole("button", { name: "Sửa câu trả lời" }));
    expect(dauCanhBao()).not.toBeNull();
    expect(screen.queryByTestId("qua")).toBeNull();
  });
});

describe("[SK-MAN-04] màn khẩn cấp chiếm cả trang", () => {
  it("không đường dẫn, không thanh công cụ, không đầu trang / cột ghi chú, không lời mời; không còn phần gọi 115; còn quay lại", () => {
    lamGiacNgu({ do_tre1: 1 });
    // Đối chứng: ở phiếu các khối này CÓ.
    for (const l of [".skv-duong", ".skv-tab"]) expect(document.querySelector(l), l).not.toBeNull();
    xem();
    expect(man()).toBe("khan-cap");
    for (const l of [".skv-duong", ".skv-tab", ".skv-cc-dau", ".skv-cc-ben", ".sk2-kq-hieu", ".sk2-kq-lam"]) expect(document.querySelector(l), l).toBeNull();
    expect(screen.queryByTestId("qua")).toBeNull();
    expect(dauCanhBao()).not.toBeNull();
    expect(document.querySelector('a[href^="/lien-he?free-trial"], a[href^="/goc-gia-dinh/qua"], .skv-moi-qua')).toBeNull();
    expect(kq()!.querySelector('.sk2-do a[href^="tel:"]'), "Owner 23/12/2026: bỏ phần gọi 115").toBeNull();
    expect(screen.queryByRole("button", { name: /In hoặc lưu|PDF/i }), "HF4-D1: không còn nút in / PDF").toBeNull();
    expect(screen.getByRole("button", { name: "Sửa câu trả lời" })).toBeTruthy();
    expect(kq()!.querySelector<HTMLDetailsElement>("details.sk2-sau-kham")!.open).toBe(false);
  });

  it("không thêm lời hướng dẫn y tế mới: chữ trong khối cảnh báo đúng bằng chữ cũ (không còn nút gọi)", () => {
    lamGiacNgu({ do_tre1: 1 });
    xem();
    expect(kq()!.querySelector(".sk2-do")!.textContent!.replace(/\s+/g, " ").trim()).toBe(
      "Có dấu hiệu cần liên hệ y tế ngayHãy đến cơ sở y tế gần nhất. Các gợi ý bên dưới chỉ đọc sau khi đã được khám.",
    );
  });
});

describe("[SK-MAN-05] chiều cao: chỉ số đo; không đặt số của bé cạnh mốc WHO ngoài phần gập (OD-03)", () => {
  const lamCao = (cao: string) => {
    render(<TrangCongCu boQua={BO} coWho />);
    mo("chieu-cao");
    fireEvent.change(screen.getByRole("combobox", { name: "Tháng sinh của con" }), { target: { value: "11" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Năm sinh của con" }), { target: { value: "2018" } });
    fireEvent.click(screen.getByRole("radio", { name: "Con trai" }));
    fireEvent.change(screen.getByRole("textbox", { name: /Chiều cao/ }), { target: { value: cao } });
    traLoi();
    xem();
  };
  /** Cả khối kết quả TRỪ các phần gập — đúng thứ phụ huynh thấy khi chưa bấm gì. */
  const manChinh = () => {
    const ban = kq()!.cloneNode(true) as HTMLElement;
    ban.querySelectorAll("details, .sk2-nguon, .sk2-moqua").forEach((e) => e.remove());
    return ban;
  };

  it.each(["128", "100", "150"])("bé %s cm: không khối mức, không hình/thang nào, số cm duy nhất là số đã nhập, không chữ diễn giải mốc", (cao) => {
    lamCao(cao);
    expect(kq()!.querySelector(".sk2-muc")).toBeNull();
    const chinh = manChinh();
    expect(chinh.querySelector(".sk2-hinh, .sk2-than, .sk2-vach, .sk2-kim, .sk2-dai, svg + svg"), "không thang, không mốc, không kim").toBeNull();
    expect(chinh.querySelector(".sk2-who-so")!.textContent).toBe(`${cao} cm`);
    expect(chinh.querySelector(".sk2-nguoi")!.textContent).toBe("Con trai · 96 tháng tuổi");
    expect(chinh.textContent!.match(/\d+(,\d+)?\s*cm/g)).toEqual([`${cao} cm`]);
    expect(chinh.textContent).not.toMatch(/thông thường|bình thường|thấp hơn nhiều|cao hơn nhiều|mức giữa|ba mốc|vạch đậm|SD|điểm z/i);
  });

  it("đối chứng: phần gập vẫn giữ nguyên điểm z, mốc SD và thang của khung WHO cũ", () => {
    lamCao("128");
    const gap = kq()!.querySelector("details.sk2-who-ct")!;
    expect(gap.textContent).toContain("điểm z");
    expect(gap.textContent).toContain("mốc −2 SD");
    expect(gap.querySelectorAll(".sk2-hinh")).toHaveLength(1);
  });

  it("ngoài khoảng quy đổi: lời đi khám đứng TRƯỚC số đo, không mời quà", () => {
    lamCao("100");
    const canh = kq()!.querySelector(".sk2-who-canh")!;
    expect(canh.compareDocumentPosition(kq()!.querySelector(".sk2-who > .sk2-who-so")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByTestId("qua")).toBeNull();
    expect(dauCanhBao()).not.toBeNull();
  });
});

describe("[SK-MAN-06] cuộn tới đúng chỗ SAU KHI trang đã bày lại màn mới", () => {
  /** Ghi lại mỗi lần cuộn: cuộn tới khối nào, và LÚC ĐÓ phần phía trên của phiếu (thanh công cụ, đầu trang) còn trên trang không. */
  const theoDoiCuon = () => {
    const lan: { toi: string; conThanh: boolean; conDau: boolean }[] = [];
    // Cho khung hình chạy NGAY: bản chỉ hoãn bằng `requestAnimationFrame` đã thử trên next dev và vẫn cuộn trước khi trang cha vẽ lại.
    // Ca này đòi đúng THỨ TỰ VẼ, không chấp nhận trông vào thời điểm.
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((viec) => (viec(0), 0));
    window.HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      lan.push({ toi: this.className, conThanh: !!document.querySelector(".skv-tab"), conDau: !!document.querySelector(".skv-cc-dau") });
    };
    return lan;
  };

  it("màn khẩn cấp: lúc cuộn tới kết quả, thanh công cụ và đầu trang ĐÃ gỡ (cuộn sớm ⇒ cảnh báo và «Gọi 115» trôi khỏi khung nhìn)", async () => {
    const lan = theoDoiCuon();
    lamGiacNgu({ do_tre1: 1 });
    xem();
    expect(man()).toBe("khan-cap");
    await waitFor(() => expect(lan.filter((l) => l.toi === "sk2-kq")).toHaveLength(1));
    expect(lan.filter((l) => l.toi === "sk2-kq")).toEqual([{ toi: "sk2-kq", conThanh: false, conDau: false }]);
  });

  it("quay lại phiếu: lúc cuộn về nút «Xem kết quả», phần phía trên ĐÃ được trả lại", async () => {
    const lan = theoDoiCuon();
    lamGiacNgu({ do_tre1: 1 });
    xem();
    await waitFor(() => expect(lan.some((l) => l.toi === "sk2-kq")).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Sửa câu trả lời" }));
    await waitFor(() => expect(lan.some((l) => l.toi.includes("sk2-xem"))).toBe(true));
    expect(lan.filter((l) => l.toi.includes("sk2-xem")).every((l) => l.conThanh && l.conDau)).toBe(true);
  });

  it("«Xoá kết quả này» ở màn kết quả ⇒ về phiếu, tiêu điểm ở tiêu đề phiếu (không rơi mất)", () => {
    theoDoiCuon();
    lamGiacNgu();
    xem();
    fireEvent.click(screen.getByRole("button", { name: "Xoá kết quả này" }));
    expect(man()).toBe("hoi");
    expect(document.activeElement).toBe(document.querySelector(".skv-cc-dau h1"));
  });
});
