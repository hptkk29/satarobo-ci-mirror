// @vitest-environment jsdom
/**
 * [SK-QL-*] Rời trang rồi Back TRONG CÙNG TAB (vd từ trang nhận quà) ⇒ về đúng màn kết quả CHỈ khi tab vừa tương tác trong 15 phút (quyết định Điều phối
 * 01/12 theo Owner «tránh tự hiện kết quả cũ trên tab / máy dùng chung»). Quá hạn, tab mới, đường vào KHÔNG phải Back (bấm menu) ⇒ không tự bày kết quả
 * (quá hạn còn bỏ luôn bài của công cụ đó). «Xoá kết quả này» ⇒ Back không sống lại. Dấu chỉ ở `sessionStorage`: tên công cụ + mốc thời gian, không câu
 * trả lời, không URL. Cổng OD-06 đúng ngay lượt vẽ đầu. Đồng hồ giả (chỉ `Date`): test không đọc giờ thật.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { KHOA_AN_LOI_MOI } from "../an-loi-moi";
import { ghiSoLuu, KHOA_LUU } from "../luu-tru";
import type { Nguoi } from "../kieu";
import { KHOA_CONG_CU, KHOA_GIU_LAU } from "../kho-bai-do";
import { dangKyLamMoiKhiVeTuBfcache, dauDaHetHan, HAN_MO_LAI_MS, KHOA_DANG_MO, xetDauDangMo } from "./dang-mo";
import { NOI_DUNG } from "./noi-dung";
import { SoGiaDinh } from "./so-gia-dinh";
import { TrangCongCu } from "./trang-cong-cu";

const quaDaVe = vi.hoisted(() => ({ so: 0 }));
vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => (quaDaVe.so++, (<div data-testid="qua" />)) }));
vi.mock("@/lib/goc-gia-dinh/su-kien", () => ({ ghiSuKien: vi.fn() }));
vi.mock("../suc-khoe-trang", () => ({ SucKhoeTrang: () => null }));

const BO = boQuaDangBat("suc-khoe")!;
const DAU = "sataKetQuaSucKhoe";
const GOC_GIO = Date.UTC(2026, 11, 1, 2, 0, 0);
const PHUT = 60_000;

beforeAll(() => (datHomNay as (s: string | null) => void)("2026-11-30"));
afterAll(() => (datHomNay as (s: string | null) => void)(null));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(GOC_GIO);
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState({ goc: 1 }, "", "/suc-khoe");
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  quaDaVe.so = 0;
  vi.mocked(ghiSuKien).mockClear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const troi = (ms: number) => vi.setSystemTime(Date.now() + ms);
const ve = () => render(<TrangCongCu boQua={BO} coWho />);
const mo = (ma: keyof typeof NOI_DUNG) => fireEvent.click(screen.getByRole("button", { name: new RegExp(NOI_DUNG[ma].cauHoi.replace("?", "\\?")) }));
const traLoi = (chon: Record<string, number> = {}) => {
  for (let v = 0; v < 6; v++)
    for (const cau of document.querySelectorAll<HTMLElement>("[data-cau]")) {
      const o = within(cau).queryAllByRole("radio") as HTMLInputElement[];
      if (o.length && !o.some((x) => x.checked)) fireEvent.click(o[chon[cau.dataset.cau!] ?? 0]!);
    }
};
const lamBai = (chon: Record<string, number> = {}) => {
  ve();
  mo("giac-ngu");
  fireEvent.change(screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }), { target: { value: "8" } });
  traLoi(chon);
};
const xem = () => fireEvent.click(screen.getByRole("button", { name: "Xem kết quả" }));
const man = () => document.querySelector(".skv-cc")?.getAttribute("data-man") ?? "danh-sach";
const dauTab = () => window.sessionStorage.getItem(KHOA_DANG_MO);
/** Rời sang trang khác bằng tải trang đầy đủ rồi Back: trang cũ không chạy thêm gì, kho của tab còn nguyên, mục lịch sử cũ còn dấu. */
const roiTrang = (trangThaiLichSu: unknown = { [DAU]: "giac-ngu" }) => {
  window.history.replaceState(null, "", "/suc-khoe"); // gỡ dấu trước để cây cũ bị bỏ đi không tự lùi lịch sử
  cleanup();
  window.history.replaceState(trangThaiLichSu, "", "/suc-khoe");
  vi.mocked(ghiSuKien).mockClear();
  quaDaVe.so = 0;
};
const khoaTrenMay = () => Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i)!).sort();
const suKien = () => vi.mocked(ghiSuKien).mock.calls.map((c) => c[0] as string);
const tuoiHien = () => (screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }) as HTMLInputElement).value;

describe("[SK-QL-01] Back chỉ sống lại kết quả trong hạn 15 phút", () => {
  it("trong hạn (14 phút) + mục lịch sử có dấu ⇒ về đúng màn kết quả, đáp án còn nguyên, không đếm lại lượt xem", () => {
    lamBai();
    xem();
    const chu = document.querySelector(".sk2-kq")!.textContent;
    roiTrang();
    troi(14 * PHUT);
    ve();
    expect(man()).toBe("ket-qua");
    expect(document.querySelector(".sk2-kq")!.textContent).toBe(chu);
    expect(screen.getByTestId("qua")).toBeTruthy();
    expect(suKien()).not.toContain("result_view");
    expect(suKien()).not.toContain("experience_complete");
  });

  it("đúng 15 phút vẫn còn hạn", () => {
    lamBai();
    xem();
    roiTrang();
    troi(HAN_MO_LAI_MS);
    ve();
    expect(man()).toBe("ket-qua");
  });

  it("quá 15 phút ⇒ màn nhập, KHÔNG kết quả, bài của công cụ đó bị bỏ, dấu bị dọn; mở công cụ thì phiếu trống", () => {
    lamBai();
    xem();
    roiTrang();
    troi(HAN_MO_LAI_MS + 1);
    ve();
    expect(man()).toBe("danh-sach");
    expect(document.querySelector(".sk2-kq")).toBeNull();
    expect(dauTab()).toBeNull();
    expect(document.body.textContent).not.toContain("Đang làm dở");
    expect(window.sessionStorage.getItem(KHOA_CONG_CU), "không còn đáp án của người trước").toBeNull();
    mo("giac-ngu");
    expect(tuoiHien()).toBe("");
  });

  it("biên chính xác: tuổi dấu = hạn ⇒ còn, hạn + 1ms ⇒ hết; mốc ở tương lai xa (đồng hồ lệch) ⇒ hết; mục lịch sử không dấu ⇒ không phải Back", () => {
    const d = { ma: "giac-ngu" as const, luc: 1_000_000 };
    const lsu = { [DAU]: "giac-ngu" };
    expect(xetDauDangMo(d, d.luc + HAN_MO_LAI_MS, lsu)).toBe("mo-lai");
    expect(xetDauDangMo(d, d.luc + HAN_MO_LAI_MS + 1, lsu)).toBe("het-han");
    expect(xetDauDangMo(d, d.luc - 30_000, lsu), "lệch nhẹ vẫn chấp nhận").toBe("mo-lai");
    expect(xetDauDangMo(d, d.luc - 2 * PHUT, lsu)).toBe("het-han");
    expect(xetDauDangMo(d, d.luc, { [DAU]: "man-hinh" }), "dấu của công cụ khác").toBe("khong-phai-back");
    expect(xetDauDangMo(d, d.luc, null)).toBe("khong-phai-back");
    expect(xetDauDangMo(d, d.luc, "x")).toBe("khong-phai-back");
  });

  it("đường vào KHÔNG phải Back (mục lịch sử mới không dấu: bấm menu / gõ địa chỉ) ⇒ không tự bày dù còn hạn; câu trả lời vẫn còn nhưng không bị gọi là «Đang làm dở»", () => {
    for (const trangThai of [null, { goc: 1 }]) {
      window.sessionStorage.clear();
      lamBai();
      xem();
      roiTrang(trangThai);
      troi(PHUT);
      ve();
      expect(man(), JSON.stringify(trangThai)).toBe("danh-sach");
      expect(dauTab()).toBeNull();
      expect(document.body.textContent).not.toContain("Đang làm dở");
      mo("giac-ngu");
      expect(tuoiHien(), "câu trả lời vẫn còn").not.toBe("");
      cleanup();
    }
  });

  it("tab mới / mở lại sau khi đóng (kho của tab trống) ⇒ danh sách, không dữ liệu cũ", () => {
    lamBai();
    xem();
    roiTrang();
    window.sessionStorage.clear();
    ve();
    expect(man()).toBe("danh-sach");
    expect(document.body.textContent).not.toContain("Đang làm dở");
  });

  it("tương tác trên màn kết quả gia hạn mốc: 10 phút → chạm → 10 phút nữa (tổng 20) vẫn còn; im 16 phút thì hết", () => {
    lamBai();
    xem();
    const t0 = JSON.parse(dauTab()!).t as number;
    troi(10 * PHUT);
    fireEvent.pointerDown(document.body);
    const t1 = JSON.parse(dauTab()!).t as number;
    expect(t1 - t0).toBe(10 * PHUT);
    roiTrang();
    troi(10 * PHUT);
    ve();
    expect(man(), "20 phút từ lúc xem nhưng 10 phút từ lần chạm cuối").toBe("ket-qua");
    roiTrang();
    troi(16 * PHUT);
    ve();
    expect(man()).toBe("danh-sach");
  });

  it("tương tác dày chỉ ghi mốc mỗi 5 giây (không ghi liên tục)", () => {
    lamBai();
    xem();
    const t0 = JSON.parse(dauTab()!).t as number;
    troi(1000);
    fireEvent.pointerDown(document.body);
    fireEvent.keyDown(document.body, { key: "ArrowDown" });
    expect(JSON.parse(dauTab()!).t).toBe(t0);
    troi(5000);
    fireEvent.keyDown(document.body, { key: "ArrowDown" });
    expect(JSON.parse(dauTab()!).t).toBe(t0 + 6000);
  });

  it("rời trang / ẩn tab ghi mốc ngay (không đợi lần chạm sau), kể cả khi vừa ghi", () => {
    lamBai();
    xem();
    troi(3000);
    fireEvent.pointerDown(document.body);
    troi(1000);
    const t = Date.now();
    window.dispatchEvent(new Event("pagehide"));
    expect(JSON.parse(dauTab()!).t).toBe(t);
  });

  it("Back / Forward TRONG một trang: kết quả ↔ phiếu theo dấu của mục lịch sử (không phụ thuộc kho của tab)", () => {
    lamBai();
    xem();
    expect(man()).toBe("ket-qua");
    act(() => {
      window.history.replaceState({ goc: 1 }, "", "/suc-khoe");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(man()).toBe("hoi");
    act(() => {
      window.history.replaceState({ [DAU]: "giac-ngu" }, "", "/suc-khoe");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(man()).toBe("ket-qua");
  });

  it("bộ nhớ đệm đi-lùi/đi-tới (bfcache): chỉ tải lại khi về từ bộ nhớ đệm VÀ dấu đã quá hạn", () => {
    const lamMoi = vi.fn();
    let can = true;
    const go = dangKyLamMoiKhiVeTuBfcache(() => can, lamMoi);
    const pageshow = (persisted: boolean) => window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));
    pageshow(false);
    expect(lamMoi, "tải trang thường").not.toHaveBeenCalled();
    pageshow(true);
    expect(lamMoi).toHaveBeenCalledTimes(1);
    can = false;
    pageshow(true);
    expect(lamMoi, "còn hạn thì giữ nguyên như Back").toHaveBeenCalledTimes(1);
    go();
    can = true;
    pageshow(true);
    expect(lamMoi, "đã gỡ nghe").toHaveBeenCalledTimes(1);
  });

  it("vị từ mặc định của bfcache đọc dấu thật: không dấu ⇒ không tải; còn hạn ⇒ không; quá hạn ⇒ tải", () => {
    expect(dauDaHetHan()).toBe(false);
    lamBai();
    xem();
    expect(dauDaHetHan()).toBe(false);
    troi(HAN_MO_LAI_MS + 1);
    expect(dauDaHetHan()).toBe(true);
  });

  it("lịch sử: kết quả vừa tính đẩy đúng một mục; Back về mục đã có dấu thì không đẩy thêm", () => {
    lamBai();
    const day = vi.spyOn(window.history, "pushState");
    xem();
    expect(day.mock.calls).toEqual([[{ [DAU]: "giac-ngu" }, ""]]);
    roiTrang();
    day.mockClear();
    ve();
    expect(man()).toBe("ket-qua");
    expect(day).not.toHaveBeenCalled();
  });

  it("đang ở phiếu hỏi (kể cả vừa bấm «Sửa câu trả lời») ⇒ không có dấu; quay lại ra danh sách; chỉ khi ĐỔI câu trả lời mới lại là «Đang làm dở»", () => {
    lamBai();
    expect(dauTab()).toBeNull();
    xem();
    expect(dauTab(), "đối chứng: đang xem thì có dấu").not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sửa câu trả lời" }));
    expect(dauTab()).toBeNull();
    roiTrang();
    ve();
    expect(man()).toBe("danh-sach");
    expect(document.body.textContent, "chưa đổi gì").not.toContain("Đang làm dở");
    mo("giac-ngu");
    fireEvent.change(screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }), { target: { value: "9" } });
    cleanup();
    ve();
    expect(document.body.textContent, "đã đổi").toContain("Đang làm dở");
  });

  it("dấu CHỈ gồm tên công cụ + mốc thời gian, chỉ ở kho của tab: máy không thêm khoá nào, URL không đổi", () => {
    lamBai();
    xem();
    expect(JSON.parse(dauTab()!)).toEqual({ v: 1, kq: "giac-ngu", t: GOC_GIO });
    expect(khoaTrenMay()).toEqual([]);
    expect(window.location.pathname + window.location.search + window.location.hash).toBe("/suc-khoe");
    expect(document.cookie).not.toContain("dang-mo");
  });

  it("tích «lưu 30 ngày» KHÔNG chép dấu lên máy; quá hạn thì dấu mất nhưng bài người dùng TỰ chọn giữ trên máy vẫn còn", () => {
    lamBai();
    xem();
    fireEvent.click(screen.getByRole("checkbox", { name: /Giữ câu trả lời trên máy này/ }));
    expect(window.localStorage.getItem(KHOA_GIU_LAU)).not.toBeNull();
    expect(window.localStorage.getItem(KHOA_GIU_LAU)).not.toContain("dang-mo");
    expect(window.localStorage.getItem(KHOA_DANG_MO)).toBeNull();
    roiTrang();
    troi(30 * PHUT);
    ve();
    expect(man()).toBe("danh-sach");
    expect(dauTab()).toBeNull();
    expect(document.body.textContent).not.toContain("Đang làm dở");
    mo("giac-ngu");
    expect(tuoiHien(), "đã chọn giữ 30 ngày thì không xoá thay phụ huynh").not.toBe("");
  });

  it("có dấu mà bài không còn trong tab ⇒ danh sách công cụ, dấu bị dọn", () => {
    window.sessionStorage.setItem(KHOA_DANG_MO, JSON.stringify({ v: 1, kq: "giac-ngu", t: Date.now() }));
    window.history.replaceState({ [DAU]: "giac-ngu" }, "", "/suc-khoe");
    ve();
    expect(man()).toBe("danh-sach");
    expect(dauTab()).toBeNull();
  });

  it.each(["{", '{"v":2,"kq":"giac-ngu","t":1}', '{"v":1,"kq":"khong-co","t":1}', '{"v":1,"kq":"giac-ngu"}', '{"v":1,"kq":"giac-ngu","t":"x"}', "null"])("dấu hỏng / bản cũ không có mốc %s ⇒ bỏ qua", (hong) => {
    window.sessionStorage.setItem(KHOA_DANG_MO, hong);
    window.history.replaceState({ [DAU]: "giac-ngu" }, "", "/suc-khoe");
    ve();
    expect(man()).toBe("danh-sach");
  });
});

describe("[SK-QL-02] xoá và rời công cụ ⇒ dấu mất, Back không sống lại", () => {
  const nut = (ten: string) => fireEvent.click(screen.getByRole("button", { name: ten }));
  it.each([
    ["«Xoá kết quả này»", () => nut("Xoá kết quả này")],
    ["«Xoá câu trả lời đã lưu ở các công cụ nhỏ»", () => nut("Xoá câu trả lời đã lưu ở các công cụ nhỏ")],
    [
      "«Xoá câu trả lời đã giữ trên máy này»",
      () => {
        fireEvent.click(screen.getByRole("checkbox", { name: /Giữ câu trả lời/ }));
        nut("Xoá câu trả lời đã giữ trên máy này");
      },
    ],
    ["«Thử công cụ khác»", () => nut("Thử công cụ khác")],
    ["liên kết đường dẫn «Sức khỏe cả nhà»", () => void fireEvent.click(screen.getByRole("link", { name: "Sức khỏe cả nhà" }))],
  ])("%s", (_ten, bam) => {
    lamBai();
    xem();
    expect(dauTab(), "đối chứng: đang có dấu").not.toBeNull();
    bam();
    expect(dauTab()).toBeNull();
    roiTrang(); // Back về mục lịch sử cũ vẫn mang dấu — nhưng dấu trong tab đã mất
    ve();
    expect(man()).toBe("danh-sach");
    expect(document.querySelector(".sk2-kq")).toBeNull();
  });

  it("«Xoá kết quả này» xoá cả đáp án của công cụ đó: Back không sống lại, mở công cụ thì phiếu trống", () => {
    lamBai();
    xem();
    nut("Xoá kết quả này");
    expect(man()).toBe("hoi");
    expect(window.sessionStorage.getItem(KHOA_CONG_CU)).toBeNull();
    roiTrang();
    ve();
    expect(man()).toBe("danh-sach");
    expect(document.body.textContent).not.toContain("Đang làm dở");
    mo("giac-ngu");
    expect(tuoiHien()).toBe("");
  });

  it("«← Về 6 công cụ nhỏ» ở Sổ gia đình cũng bỏ dấu", () => {
    window.sessionStorage.setItem(KHOA_DANG_MO, JSON.stringify({ v: 1, kq: "giac-ngu", t: Date.now() }));
    render(<SoGiaDinh boQua={BO} />);
    fireEvent.click(screen.getByRole("link", { name: /Về 6 công cụ nhỏ/ }));
    expect(dauTab()).toBeNull();
  });
});

describe("[SK-QL-03] OD-06 khi Back về kết quả", () => {
  it("cờ đỏ ⇒ Back (trong hạn) mở lại màn khẩn cấp, khối quà không được vẽ lần nào, dấu cảnh báo + mốc 24 giờ như cũ", () => {
    lamBai({ do_tre1: 1 });
    xem();
    roiTrang();
    ve();
    expect(man()).toBe("khan-cap");
    expect(quaDaVe.so).toBe(0);
    expect(document.querySelector("[data-canh-bao-y-te]")).not.toBeNull();
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).not.toBeNull();
  });

  it("cờ đỏ mà quá hạn ⇒ màn nhập, không màn khẩn cấp cũ; mốc ẩn lời mời 24 giờ vẫn giữ (không mời quà sau cảnh báo)", () => {
    lamBai({ do_tre1: 1 });
    xem();
    roiTrang();
    troi(20 * PHUT);
    ve();
    expect(man()).toBe("danh-sach");
    expect(quaDaVe.so).toBe(0);
    expect(document.querySelector("[data-canh-bao-y-te]")).not.toBeNull();
  });

  it("sổ đang cảnh báo (mốc đã hết) ⇒ Back mở lại kết quả thường mà khối quà không NHÁY ra lượt vẽ nào", () => {
    lamBai();
    xem();
    expect(quaDaVe.so, "đối chứng: lúc sổ chưa cảnh báo thì có mời").toBeGreaterThan(0);
    roiTrang();
    const be: Nguoi = { id: "n-be", ten: "Bé Thử", vt: "Con", ns: "2018-03-01", gt: "nu", mt: false, viDu: false, daThay: [], luot: [{ id: "l1", ngay: "2026-11-30", tl: { do_tre1: 1, ngu_gio: 9 }, xoay: [], xtl: {} }] };
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu([be], {}));
    window.localStorage.removeItem(KHOA_AN_LOI_MOI);
    ve();
    expect(man()).toBe("ket-qua");
    expect(screen.queryByTestId("qua")).toBeNull();
    expect(quaDaVe.so).toBe(0);
  });
});
