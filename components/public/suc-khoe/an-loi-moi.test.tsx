// @vitest-environment jsdom
/**
 * [SK-AN-*] QA 30/11/2026 (W2-05): cờ đỏ trong bài ĐANG DỞ (chỉ nằm trong tab) bị quên khi mở tab mới ⇒ quà và nút học thử hiện lại.
 * Quyết định Coordinator: cảnh báo đã hiện ⇒ ghi lên máy DUY NHẤT một mốc «ẩn lời mời đến <thời điểm>» (24 giờ), tên khoá trung tính,
 * không dữ liệu sức khỏe; còn hiệu lực thì mọi cổng lời mời khu Sức khỏe coi như đang cảnh báo.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { CongThongTinProvider } from "@/components/public/cong-thong-tin/hop-de-lai-thong-tin";
import { useSucKhoeVm } from "./vm";
import * as Dong from "@/lib/suc-khoe/dong-co-goc";
import { cauHoiCongCu, type MaCongCu, type TraLoi } from "@/lib/suc-khoe/cong-cu/adapter";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import type { Nguoi } from "./kieu";
import { ghiSoLuu, KHOA_LUU } from "./luu-tru";
import { nguoiViDu } from "./vi-du";
import { KHOA_PHIEN_DO } from "./phien-do";
import { SucKhoeTrang } from "./suc-khoe-trang";
import { CongCuView } from "./v2/cong-cu-view";
import { TrangCongCu } from "./v2/trang-cong-cu";
import { BAI_TRONG, type BaiLam } from "./v2/luu-cong-cu";
import { docTuoi } from "./v2/tuoi";
import { conAnLoiMoi, datAnLoiMoi, KHOA_AN_LOI_MOI, xoaAnLoiMoi } from "./an-loi-moi";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => <div data-testid="qua" /> }));

const HOM_NAY = "2026-11-29";
const GIO = 3_600_000;
const BO: BoQua = { nguon: "suc-khoe", ten: "b", moTa: "m", phienBan: "1", mon: [] };
const DONG = Dong as unknown as { datHomNay: (s: string | null) => void };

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
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function baiDayDu(ma: MaCongCu, nguoi: Partial<BaiLam>, coDo?: string): BaiLam {
  const bai: BaiLam = { ...BAI_TRONG, ...nguoi, tl: {} };
  const tuoi = docTuoi(ma, bai, true, HOM_NAY);
  if (!tuoi.ok) throw new Error("tuổi không hợp lệ");
  const tl: TraLoi = {};
  for (let vong = 0; vong < 8; vong++) {
    for (const c of cauHoiCongCu(ma, tuoi.ng, tl).flatMap((n) => n.cau)) {
      if (tl[c.id] !== undefined) continue;
      if (c.t === "so") tl[c.id] = c.id === "cao" ? 165 : c.id === "can" ? 60 : (c.min ?? 1);
      else tl[c.id] = c.o![0]![1];
      if (c.id.startsWith("do")) tl[c.id] = c.id === coDo ? 1 : 0;
    }
  }
  return { ...bai, tl };
}

/** Công cụ giấc ngủ của bé 8 tuổi, câu cờ đỏ trả lời «Có» (đang dở: chưa bấm «Xem kết quả»). */
const veBeCoDo = () => render(<CongCuView ma="giac-ngu" bai={baiDayDu("giac-ngu", { tuoi: "8" }, "do_tre1")} onDoi={() => {}} onLamLai={() => {}} coWho homNay={HOM_NAY} boQua={BO} daLuuDuoc />);
/** Công cụ KHÁC cho người lớn, kết quả bình thường, đã xem kết quả. */
function veNguoiLonBinhThuong() {
  const r = render(<CongCuView ma="van-dong" bai={baiDayDu("van-dong", { tuoi: "40" })} onDoi={() => {}} onLamLai={() => {}} coWho homNay={HOM_NAY} boQua={BO} daLuuDuoc />);
  fireEvent.click(screen.getByRole("button", { name: "Xem kết quả" }));
  return r;
}
/** «Tab mới»: sessionStorage trống, localStorage còn. */
const tabMoi = () => {
  cleanup();
  window.sessionStorage.clear();
};
const danhDau = () => document.querySelector("[data-canh-bao-y-te]");
const khoaTrenMay = () => Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i)!).sort();

const BE: Nguoi = { id: "n-be", ten: "Bé Thử", vt: "Con", ns: "2018-03-01", gt: "nu", mt: false, viDu: false, daThay: [], luot: [{ id: "l1", ngay: HOM_NAY, tl: { do_tre1: 0, ngu_gio: 9 }, xoay: [], xtl: {} }] };
const ME: Nguoi = { id: "n-me", ten: "Mẹ Thử", vt: "Mẹ", ns: "1988-03-01", gt: "nu", mt: false, viDu: false, daThay: [], luot: [{ id: "l1", ngay: HOM_NAY, tl: { do1: 0, cao: 160, can: 52 }, xoay: [], xtl: {} }] };
const veSo = () => render(<SucKhoeTrang daMoKhoa={false} v2 boQua={BO} />);

describe("[SK-AN-01] mốc trên máy: chỉ một con số, hạn 24 giờ", () => {
  it("đặt ⇒ còn; quá 24 giờ ⇒ hết và TỰ XOÁ; giá trị chỉ là thời điểm", () => {
    const t0 = Date.UTC(2026, 10, 30, 3);
    datAnLoiMoi(t0);
    expect(khoaTrenMay()).toEqual([KHOA_AN_LOI_MOI]);
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).toBe(String(t0 + 24 * GIO));
    expect(KHOA_AN_LOI_MOI).not.toMatch(/suc|khoe|health|benh|canh|co-do/i);
    expect(conAnLoiMoi(t0 + 24 * GIO - 1)).toBe(true);
    expect(conAnLoiMoi(t0 + 24 * GIO)).toBe(false);
    expect(khoaTrenMay()).toEqual([]);
  });

  it.each([["rác", "abc"], ["hạn xa bất thường (đồng hồ lệch / sửa tay)", String(Date.now() + 30 * 24 * GIO)], ["rỗng", ""]])("%s ⇒ không tin, xoá", (_t, v) => {
    window.localStorage.setItem(KHOA_AN_LOI_MOI, v);
    expect(conAnLoiMoi()).toBe(false);
    expect(khoaTrenMay()).toEqual([]);
  });

  it("xoá ⇒ hết ngay", () => {
    datAnLoiMoi();
    xoaAnLoiMoi();
    expect(conAnLoiMoi()).toBe(false);
  });

  it("máy không cho ghi ⇒ không sập, coi như không có mốc", () => {
    const that = window.localStorage;
    Object.defineProperty(window, "localStorage", { configurable: true, get: () => { throw new Error("chặn"); } });
    try {
      expect(() => datAnLoiMoi()).not.toThrow();
      expect(conAnLoiMoi()).toBe(false);
      expect(() => xoaAnLoiMoi()).not.toThrow();
    } finally {
      Object.defineProperty(window, "localStorage", { configurable: true, value: that });
    }
  });
});

describe("[SK-AN-02] cờ đỏ bài ĐANG DỞ không bị quên khi mở tab mới", () => {
  it("công cụ nhỏ: bé đang cờ đỏ (chưa xem kết quả) → tab mới: công cụ KHÁC không mời, trang chọn công cụ cũng đánh dấu", () => {
    veBeCoDo();
    expect(conAnLoiMoi()).toBe(true);
    expect(khoaTrenMay()).toEqual([KHOA_AN_LOI_MOI]); // không thêm gì khác lên máy
    tabMoi();
    veNguoiLonBinhThuong();
    expect(screen.queryByTestId("qua")).toBeNull();
    expect(danhDau()).not.toBeNull();
    tabMoi();
    render(<TrangCongCu boQua={BO} coWho />);
    expect(danhDau()).not.toBeNull();
  });

  it("Sổ gia đình: bài tạm dừng có cờ đỏ chỉ trong tab → tab mới: không quà, còn đánh dấu", () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu([ME, BE], {}));
    window.sessionStorage.setItem(KHOA_PHIEN_DO, JSON.stringify({ "n-be": { mid: "n-be", buoc: 1, tl: { do_tre1: 1 }, xoay: null, xtl: {} } }));
    veSo();
    expect(danhDau()).not.toBeNull();
    tabMoi(); // bài tạm dừng biến mất cùng tab; sổ vẫn còn với lượt đo cũ bình thường
    veSo();
    expect(screen.queryByTestId("qua")).toBeNull();
    expect(danhDau()).not.toBeNull();
  });

  it("Sổ đang cảnh báo ⇒ công cụ nhỏ cũng không mời (phát hiện Nhẹ W2-05b)", () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu([ME, { ...BE, luot: [{ id: "l1", ngay: HOM_NAY, tl: { do_tre1: 1, ngu_gio: 9 }, xoay: [], xtl: {} }] }], {}));
    veSo();
    tabMoi();
    veNguoiLonBinhThuong();
    expect(screen.queryByTestId("qua")).toBeNull();
  });
});

describe("[SK-AN-03] đối chứng dương", () => {
  it("chưa từng có cảnh báo ⇒ vẫn mời, không ghi gì lên máy", () => {
    veNguoiLonBinhThuong();
    expect(screen.getByTestId("qua")).toBeTruthy();
    expect(danhDau()).toBeNull();
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).toBeNull();
    tabMoi();
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu([ME, BE], {}));
    veSo();
    expect(screen.getByTestId("qua")).toBeTruthy();
    expect(danhDau()).toBeNull();
  });

  it("quá 24 giờ ⇒ mời lại", () => {
    veBeCoDo();
    tabMoi();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 24 * GIO + 1000);
    veNguoiLonBinhThuong();
    expect(screen.getByTestId("qua")).toBeTruthy();
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).toBeNull();
  });
});

describe("[SK-AN-04] nút xoá dữ liệu trên máy xoá cả mốc", () => {
  it("«Xoá câu trả lời đã lưu ở các công cụ nhỏ»", () => {
    window.sessionStorage.setItem("sata.suc-khoe.cong-cu.v1", JSON.stringify({ v: 1, cc: { "van-dong": baiDayDu("van-dong", { tuoi: "40" }) } }));
    datAnLoiMoi();
    render(<TrangCongCu boQua={BO} coWho />);
    fireEvent.click(screen.getByRole("button", { name: "Xoá câu trả lời đã lưu ở các công cụ nhỏ" }));
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).toBeNull();
    expect(danhDau()).toBeNull();
  });

  it("«Xoá câu trả lời đã giữ trên máy này» (không còn bài nào) xoá mốc; chỉ BỎ TÍCH thì không", () => {
    veNguoiLonBinhThuong();
    const tich = () => screen.getByRole("checkbox", { name: /Giữ câu trả lời trên máy này/ });
    fireEvent.click(tich());
    datAnLoiMoi();
    fireEvent.click(tich()); // bỏ tích
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).not.toBeNull();
    fireEvent.click(tich());
    fireEvent.click(screen.getByRole("button", { name: "Xoá câu trả lời đã giữ trên máy này" }));
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).toBeNull();
  });
});

const doiTab = () => act(() => void document.dispatchEvent(new Event("visibilitychange")));
const BE_CO_DO: Nguoi = { ...BE, luot: [{ id: "l1", ngay: HOM_NAY, tl: { do_tre1: 1, ngu_gio: 9 }, xoay: [], xtl: {} }] };
const PHIEN_DO_CO_DO = JSON.stringify({ "n-be": { mid: "n-be", buoc: 1, tl: { do_tre1: 1 }, xoay: null, xtl: {} } });

describe("[SK-AN-05] mốc không mất khi cảnh báo CÒN trên màn", () => {
  it("bài cờ đỏ đang mở, tích lưu rồi «Xoá câu trả lời đã giữ trên máy này» ⇒ mốc còn; tab mới không mời", () => {
    veBeCoDo();
    fireEvent.click(screen.getByRole("checkbox", { name: /Giữ câu trả lời trên máy này/ }));
    fireEvent.click(screen.getByRole("button", { name: "Xoá câu trả lời đã giữ trên máy này" }));
    expect(conAnLoiMoi()).toBe(true);
    tabMoi();
    veNguoiLonBinhThuong();
    expect(screen.queryByTestId("qua")).toBeNull();
  });

  it("mốc bị gỡ từ nơi khác khi cảnh báo còn trên màn ⇒ đặt lại ngay", () => {
    veBeCoDo();
    act(() => xoaAnLoiMoi());
    expect(conAnLoiMoi()).toBe(true);
  });

  it("để tab quá 24 giờ rồi quay lại: cảnh báo còn trên màn ⇒ đặt mốc mới", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = Date.now();
    veBeCoDo();
    vi.setSystemTime(t0 + 25 * GIO);
    doiTab();
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).toBe(String(t0 + 49 * GIO));
  });

  it("để tab quá 24 giờ rồi quay lại, không cảnh báo nào trên màn ⇒ mời lại, mốc tự xoá", () => {
    datAnLoiMoi();
    render(<TrangCongCu boQua={BO} coWho />);
    expect(danhDau()).not.toBeNull();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 25 * GIO);
    doiTab();
    expect(danhDau()).toBeNull();
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).toBeNull();
  });
});

describe("[SK-AN-06] nút chỉ xoá MỘT PHẦN thì giữ mốc", () => {
  const baiCongCu = () => window.sessionStorage.setItem("sata.suc-khoe.cong-cu.v1", JSON.stringify({ v: 1, cc: { "van-dong": baiDayDu("van-dong", { tuoi: "40" }) } }));
  const xoaCongCu = () => fireEvent.click(screen.getByRole("button", { name: "Xoá câu trả lời đã lưu ở các công cụ nhỏ" }));

  it.each([
    ["sổ gia đình còn người", () => window.localStorage.setItem(KHOA_LUU, ghiSoLuu([ME], {}))],
    ["còn bài tạm dừng của sổ", () => window.sessionStorage.setItem(KHOA_PHIEN_DO, PHIEN_DO_CO_DO)],
    ["sổ trên máy không đọc được", () => window.localStorage.setItem(KHOA_LUU, "{hỏng")],
  ] as const)("«Xoá bài … công cụ nhỏ» khi %s ⇒ mốc còn", (_t, dung) => {
    dung();
    baiCongCu();
    datAnLoiMoi();
    render(<TrangCongCu boQua={BO} coWho />);
    xoaCongCu();
    expect(conAnLoiMoi()).toBe(true);
    expect(danhDau()).not.toBeNull();
  });

  it("«Xoá câu trả lời đã giữ trên máy này» khi tab còn bài ⇒ mốc còn", () => {
    baiCongCu();
    veNguoiLonBinhThuong();
    fireEvent.click(screen.getByRole("checkbox", { name: /Giữ câu trả lời trên máy này/ }));
    datAnLoiMoi();
    fireEvent.click(screen.getByRole("button", { name: "Xoá câu trả lời đã giữ trên máy này" }));
    expect(conAnLoiMoi()).toBe(true);
  });

  /** Bấm «×» ở thẻ thứ `viTri` (đúng thứ tự sổ) rồi xác nhận; kiểm hộp hỏi đúng người. */
  const xoaNguoi = (ten: string, viTri: number) => {
    fireEvent.click(screen.getAllByRole("button", { name: "Xoá người này" })[viTri]!);
    expect(document.body.textContent).toContain("Xoá " + ten + "?");
    fireEvent.click(screen.getByRole("button", { name: "Xoá" }));
  };

  it("«Xoá người này»: xoá người cảnh báo, sổ còn người khác ⇒ mốc còn", () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu([ME, BE_CO_DO], {}));
    veSo();
    xoaNguoi("Bé Thử", 1);
    expect(conAnLoiMoi()).toBe(true);
    expect(screen.queryByTestId("qua")).toBeNull();
  });

  it("«Xoá người này»: xoá người CUỐI, không còn bài nào ⇒ mốc xoá", () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu([BE_CO_DO], {}));
    veSo();
    expect(conAnLoiMoi()).toBe(true);
    xoaNguoi("Bé Thử", 0);
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).toBeNull();
    expect(danhDau()).toBeNull();
  });

  it("«Xoá người này»: xoá người cuối nhưng còn bài công cụ nhỏ trong tab ⇒ mốc còn", () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu([BE_CO_DO], {}));
    baiCongCu();
    veSo();
    xoaNguoi("Bé Thử", 0);
    expect(conAnLoiMoi()).toBe(true);
  });
});

describe("[SK-AN-07] cờ V2 TẮT: không ghi, không đọc mốc", () => {
  const boc = ({ children }: { children: ReactNode }) => (
    <CongThongTinProvider nguon="suc-khoe" daMoKhoaBanDau cauHinh={{ tieuDe: "t", moTa: "m", nut: "n", okMoTa: "ok", okNut: "ok" }}>
      {children}
    </CongThongTinProvider>
  );
  const hookTat = () => renderHook(() => useSucKhoeVm(), { wrapper: boc });

  it("sổ có cờ đỏ ⇒ không ghi gì lên máy", () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu([BE_CO_DO], {}));
    const { result } = hookTat();
    expect(result.current.khongMoiTheoBai, "đối chứng: sổ này THẬT có cảnh báo").toBe(true);
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).toBeNull();
  });

  it("máy còn mốc từ trước, sổ bình thường ⇒ vẫn mời như cũ, mốc để nguyên", () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu([ME], {}));
    datAnLoiMoi();
    const { result } = hookTat();
    expect(result.current.khongMoi).toBe(false);
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).not.toBeNull();
  });
});

describe("[SK-AN-08] sổ ĐÃ LƯU đang cảnh báo ⇒ công cụ nhỏ không mời dù chưa mở sổ, mốc đã hết (W13 W2-05b)", () => {
  const BINH_THUONG = () => window.localStorage.setItem(KHOA_LUU, ghiSoLuu([ME, BE], {}));

  it.each([
    ["lượt đã lưu có cờ đỏ", () => window.localStorage.setItem(KHOA_LUU, ghiSoLuu([ME, BE_CO_DO], {}))],
    ["bài tạm dừng có cờ đỏ còn trong tab", () => (BINH_THUONG(), window.sessionStorage.setItem(KHOA_PHIEN_DO, PHIEN_DO_CO_DO))],
  ] as const)("%s", (_t, dung) => {
    dung();
    veNguoiLonBinhThuong();
    expect(screen.queryByTestId("qua")).toBeNull();
    expect(danhDau()).not.toBeNull();
    cleanup();
    render(<TrangCongCu boQua={BO} coWho />);
    expect(danhDau()).not.toBeNull();
    // Đọc thẳng dữ liệu đã lưu ⇒ không cần ghi thêm gì lên máy, và chỉ ĐỌC sổ.
    expect(window.localStorage.getItem(KHOA_AN_LOI_MOI)).toBeNull();
  });

  it("chỉ đọc: byte của sổ không đổi; sổ bình thường ⇒ vẫn mời, trang chọn không đánh dấu", () => {
    BINH_THUONG();
    const byte = window.localStorage.getItem(KHOA_LUU);
    veNguoiLonBinhThuong();
    expect(screen.getByTestId("qua")).toBeTruthy();
    cleanup();
    render(<TrangCongCu boQua={BO} coWho />);
    expect(danhDau()).toBeNull();
    expect(window.localStorage.getItem(KHOA_LUU)).toBe(byte);
  });

  it("gia đình «ví dụ» còn nguyên do bản cũ ghi xuống máy KHÔNG tính (Sổ V2 cũng bỏ họ)", () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu(nguoiViDu().map((n) => (n.id === "vd-an" ? { ...n, luot: n.luot.map((l) => ({ ...l, tl: { ...l.tl, do_tre1: 1 } })) } : n)), {}));
    veNguoiLonBinhThuong();
    expect(screen.queryByTestId("qua"), "người ví dụ không phải người thật").not.toBeNull();
  });
});
