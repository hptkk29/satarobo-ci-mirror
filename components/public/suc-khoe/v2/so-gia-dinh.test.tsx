// @vitest-environment jsdom
/**
 * [SK-SO-*] Cờ V2 bật: «Sổ sức khỏe gia đình» dùng lại luồng cũ — không mất chức năng, không khoá, không đụng dữ liệu cũ khi chỉ xem.
 * Dữ liệu v1 mẫu do CHÍNH view-model cũ ghi ra trong lúc chạy test (không gõ tay).
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { CongThongTinProvider } from "@/components/public/cong-thong-tin/hop-de-lai-thong-tin";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { KHOA_LUU, ghiSoLuu } from "../luu-tru";
import { nguoiViDu } from "../vi-du";
import { KHOA_PHIEN_DO } from "../phien-do";
import { SucKhoeTrang } from "../suc-khoe-trang";
import { useSucKhoeVm } from "../vm";
import { DUONG_DAN_SO_GIA_DINH } from "./duong-dan";
import { SoGiaDinh } from "./so-gia-dinh";
import { TrangCongCu } from "./trang-cong-cu";
import { boKhoDeSoi } from "../../../../tests/_helpers/kho-trinh-duyet";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: (p: { nguCanh: string }) => <div data-testid="qua">{p.nguCanh}</div> }));

const BO: BoQua = { nguon: "suc-khoe", ten: "b", moTa: "m", phienBan: "1", mon: [] };
const CAU_HINH = { tieuDe: "t", moTa: "m", nut: "n", okMoTa: "ok", okNut: "ok" } as const;
const boc = ({ children }: { children: ReactNode }) => (
  <CongThongTinProvider nguon="suc-khoe" daMoKhoaBanDau={false} cauHinh={CAU_HINH}>
    {children}
  </CongThongTinProvider>
);
type Vm = { current: ReturnType<typeof useSucKhoeVm> };

/** Trả lời hết một lượt thăm dò bằng view-model; ghi lại tên các phần đã đi qua. */
function lamMotLuot(result: Vm, phanDaQua: Set<string>) {
  for (let buoc = 0; buoc < 14; buoc++) {
    const h = result.current.hoi;
    if (!h.co || h.laXoay) break;
    phanDaQua.add(h.lvTen);
    for (let lan = 0; lan < 40; lan++) {
      const hh = result.current.hoi;
      if (!hh.co) break;
      const c = [...hh.cau, ...hh.ds.flatMap((d) => d.cau)].find((x) => x.v === "");
      if (!c) break;
      act(() => {
        if (c.laSo) c.nhap({ target: { value: c.id === "can" ? "40" : "140" } });
        else c.o[0]!.pick();
      });
    }
    act(() => {
      const hh = result.current.hoi;
      if (hh.co) hh.tiep();
    });
  }
  act(() => {
    const h = result.current.hoi;
    if (h.co) h.xong();
  });
}

/** Dựng sổ THẬT bằng luồng cũ: «Cô Lan» (người lớn, 2 lượt) và «Bé Na» (3 tuổi, 1 lượt). */
async function soDoViewModelCuGhi(): Promise<{ byte: string; phan: Set<string> }> {
  const phan = new Set<string>();
  const { result, unmount } = renderHook(() => useSucKhoeVm(), { wrapper: boc });
  act(() => result.current.xoaViDu());
  const them = (ten: string, ns: string) => {
    act(() => result.current.tOn.ten({ target: { value: ten } }));
    act(() => result.current.tOn.ns({ target: { value: ns } }));
    act(() => result.current.themNguoi());
    lamMotLuot(result, phan);
  };
  them("Cô Lan", "1990-05-02");
  act(() => result.current.nguoi[0]!.batDau());
  lamMotLuot(result, phan);
  them("Bé Na", "2023-05-02");
  await waitFor(() => expect(window.localStorage.getItem(KHOA_LUU)).toContain("Bé Na"));
  const byte = window.localStorage.getItem(KHOA_LUU)!;
  unmount();
  return { byte, phan };
}

beforeAll(() => (datHomNay as (s: string | null) => void)("2026-11-29"));
afterAll(() => (datHomNay as (s: string | null) => void)(null));
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("[SK-SO-01] dữ liệu v1 thật hiện đúng trong V2, không đổi byte", () => {
  it("sổ nhiều người + lịch sử + so với lượt trước; mở xem KHÔNG ghi lại khoá cũ", async () => {
    const { byte } = await soDoViewModelCuGhi();
    const kho = boKhoDeSoi();
    // Đối chứng: vỏ bọc thật sự thấy lời ghi (spy lên instance thì xanh rỗng trên Storage thật của jsdom).
    window.localStorage.setItem("doi-chung", "1");
    expect(kho.setItem).toHaveBeenCalledWith("doi-chung", "1");
    render(<SoGiaDinh boQua={BO} />);
    const chu = document.body.textContent!;
    expect(chu).toContain("Cô Lan");
    expect(chu).toContain("Bé Na");
    expect(chu).toContain("2/3 lần");
    expect(chu).toContain("1/3 lần");
    fireEvent.click(within(document.querySelector<HTMLElement>(".sk-chips-n")!).getByRole("button", { name: "Cô Lan" }));
    expect(document.body.textContent).toContain("So với lần 29/11/2026");
    expect(kho.setItem.mock.calls.filter((c) => c[0] === KHOA_LUU)).toEqual([]);
    expect(window.localStorage.getItem(KHOA_LUU)).toBe(byte);
    kho.traLai();
  });

  it("thao tác của 6 công cụ nhỏ và nút xoá của V2 không đổi byte nào của sổ cũ và bài dở", async () => {
    const { byte } = await soDoViewModelCuGhi();
    window.sessionStorage.setItem(KHOA_PHIEN_DO, "bai-do");
    render(<TrangCongCu boQua={null} />);
    fireEvent.click(screen.getByRole("button", { name: /Giấc ngủ/ }));
    fireEvent.change(screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }), { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Xoá câu trả lời đã nhập" }));
    fireEvent.change(screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }), { target: { value: "9" } });
    expect(document.body.textContent).toContain("Sổ sức khỏe gia đình không bị xoá");
    fireEvent.click(screen.getByRole("button", { name: "Xoá câu trả lời đã lưu ở các công cụ nhỏ" }));
    expect(window.localStorage.getItem(KHOA_LUU)).toBe(byte);
    expect(window.sessionStorage.getItem(KHOA_PHIEN_DO)).toBe("bai-do");
  });
});

describe("[SK-SO-02] sáu chức năng đều có đường tới", () => {
  it("trang V2 có liên kết mở lại được tới sổ; trong sổ có đường về và ô thêm người", () => {
    render(<TrangCongCu boQua={null} />);
    expect(screen.getByRole("link", { name: "Mở sổ gia đình" }).getAttribute("href")).toBe(DUONG_DAN_SO_GIA_DINH);
    cleanup();
    render(<SoGiaDinh boQua={null} />);
    expect(screen.getByRole("link", { name: /Về 6 công cụ nhỏ/ }).getAttribute("href")).toBe("/suc-khoe");
    expect(screen.getByRole("button", { name: /Thêm người/ })).toBeTruthy();
  });

  it("tinh thần · thuốc lá và rượu · mốc phát triển: đi tới được bằng lượt thăm dò theo tuổi (qua view-model V2)", () => {
    const phan = new Set<string>();
    const { result } = renderHook(() => useSucKhoeVm({ v2: true }), { wrapper: boc });
    for (const [ten, ns] of [["Mẹ Hoa", "1990-05-02"], ["Bé Bin", "2023-05-02"]] as const) {
      act(() => result.current.tOn.ten({ target: { value: ten } }));
      act(() => result.current.tOn.ns({ target: { value: ns } }));
      act(() => result.current.themNguoi());
      lamMotLuot(result, phan);
    }
    for (const ten of ["Tinh thần", "Thuốc lá & rượu bia", "Mốc phát triển"]) expect([...phan], ten).toContain(ten);
    expect(result.current.soLuot).toBe(2);
  });

  it("HF4-D1: không còn nút «Tải bản PDF», không mở hộp in, không mở phiếu, không gọi mạng", async () => {
    await soDoViewModelCuGhi();
    const inRa = vi.fn();
    vi.stubGlobal("print", inRa);
    vi.mocked(fetch).mockClear();
    vi.useFakeTimers();
    render(<SoGiaDinh boQua={BO} />);
    expect(screen.queryByRole("button", { name: /Tải bản PDF/ })).toBeNull();
    act(() => void vi.advanceTimersByTime(1000));
    expect(inRa).not.toHaveBeenCalled();
    expect(screen.queryByTestId("hop-de-lai-thong-tin")).toBeNull();
    // Ngoại lệ duy nhất (P0-04): GET không thân đọc «đã cho SĐT chưa» của khối quyền lợi; không yêu cầu nào khác.
    const khac = vi.mocked(fetch).mock.calls.filter(([u, i]) => !(u === "/api/goc-gia-dinh/phien" && i?.method === "GET" && i.body === undefined));
    expect(khac).toEqual([]);
  });

  it("kết quả không khoá; phiếu nhận quà ở đầu #sk-kq NGAY SAU dòng tóm tắt, trước lưới gợi ý (HF4-D2), chỉ khi có kết quả; lời mời tài khoản ở cuối", async () => {
    render(<SoGiaDinh boQua={BO} />);
    expect(screen.queryByTestId("qua")).toBeNull();
    cleanup();
    await soDoViewModelCuGhi();
    render(<SoGiaDinh boQua={BO} />);
    expect(document.querySelector(".sk-khoa")).toBeNull();
    const luoi = document.querySelector(".sk-kq-luoi")!;
    expect(luoi).not.toBeNull();
    const qua = screen.getByTestId("qua");
    expect(qua.textContent).toBe("ket-qua");
    const tomTat = document.querySelector("#sk-kq .sk-ct-dau")!;
    expect(qua.closest("#sk-kq")).not.toBeNull();
    expect(tomTat.compareDocumentPosition(qua) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(qua.compareDocumentPosition(luoi) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const taiKhoan = screen.getByTestId("khoi-kham-pha-suc-khoe");
    expect(taiKhoan.closest("#sk-kq")).toBeNull();
    expect(document.body.textContent).not.toContain("Bản nháp repo disc");
  });
});

describe("[SK-SO-03] không bày gia đình ví dụ", () => {
  it("máy chưa có sổ ⇒ sổ trống, không ghi gì xuống máy", () => {
    render(<SoGiaDinh boQua={null} />);
    expect(document.body.textContent).toContain("Chưa có ai trong sổ");
    expect(document.body.textContent).not.toContain("Bé An");
    expect(window.localStorage.getItem(KHOA_LUU)).toBeNull();
  });
  it("sổ do bản cũ ghi kèm người ví dụ còn nguyên ⇒ không hiện, byte giữ nguyên", async () => {
    // Bản cũ (trước 18/12/2026) ghi gia đình ví dụ xuống máy — gieo đúng byte đó.
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu(nguoiViDu(), {}));
    const byte = window.localStorage.getItem(KHOA_LUU)!;
    expect(byte).toContain("vd-an");
    render(<SoGiaDinh boQua={null} />);
    expect(document.body.textContent).not.toContain("Bé An");
    expect(window.localStorage.getItem(KHOA_LUU)).toBe(byte);
  });
  it("người ví dụ mà người dùng ĐÃ thêm lượt của mình thì vẫn hiện (không giấu dữ liệu thật)", async () => {
    // Bản cũ: người dùng làm thêm một lượt THẬT cho «Bố» ví dụ ⇒ sổ trên máy có lượt lạ ngoài số liệu minh hoạ.
    const [bo, me, an] = nguoiViDu();
    const boCoLuotThat = { ...bo!, luot: [{ ...bo!.luot[0]!, id: "that-1", ngay: "2026-11-29" }, ...bo!.luot] };
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu([boCoLuotThat, me!, an!], {}));
    render(<SoGiaDinh boQua={null} />);
    expect([...document.querySelectorAll(".sk-cn .sk-ten b")].map((x) => x.textContent)).toEqual(["Bố"]);
    expect(document.body.textContent).toContain("2/3 lần");
    // Người này còn lượt minh hoạ trong lịch sử ⇒ nhãn «Ví dụ» và lời ghi chú PHẢI còn.
    expect(document.querySelector(".sk-tagvd")).not.toBeNull();
  });
});

describe("[SK-SO-04] «làm dở vẫn tiếp tục được» là thật", () => {
  it("trả lời dở → Tạm dừng → đóng trang → mở lại → làm tiếp, đáp án còn nguyên; xong thì bỏ bài dở", async () => {
    await soDoViewModelCuGhi();
    const r = renderHook(() => useSucKhoeVm({ v2: true }), { wrapper: boc });
    act(() => r.result.current.nguoi[0]!.batDau());
    act(() => {
      const h = r.result.current.hoi;
      if (h.co) h.cau[0]!.nhap({ target: { value: "33" } });
    });
    act(() => {
      const h = r.result.current.hoi;
      if (h.co) h.huy();
    });
    r.unmount();
    const r2 = renderHook(() => useSucKhoeVm({ v2: true }), { wrapper: boc });
    await waitFor(() => expect(r2.result.current.nguoi[0]?.bdChu).toBe("Làm tiếp bài dở"));
    act(() => r2.result.current.nguoi[0]!.batDau());
    const h = r2.result.current.hoi;
    expect(h.co && h.cau[0]!.v).toBe("33");
    lamMotLuot(r2.result, new Set());
    expect(window.sessionStorage.getItem(KHOA_PHIEN_DO)).toBeNull();
    expect(window.localStorage.getItem(KHOA_PHIEN_DO)).toBeNull();
  });
});

describe("[SK-SO-05] cờ TẮT: như cũ, trừ gia đình ví dụ đã bỏ (Owner 18/12/2026)", () => {
  it("không còn người ví dụ; form «Thêm người» mở sẵn; không có thanh V2; sổ ghi xuống máy là sổ trống", async () => {
    render(<SucKhoeTrang daMoKhoa={false} />);
    expect(document.body.textContent).not.toContain("Bé An");
    expect(document.body.textContent).not.toContain("gia đình ví dụ");
    expect(screen.getByLabelText("Tên hoặc biệt danh")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Về 6 công cụ nhỏ/ })).toBeNull();
    expect(screen.queryByTestId("qua")).toBeNull();
    await waitFor(() => expect(window.localStorage.getItem(KHOA_LUU)).toBe('{"v":1,"ds":[],"thu":{}}'));
    expect(window.localStorage.getItem(KHOA_PHIEN_DO)).toBeNull();
    expect(window.sessionStorage.getItem(KHOA_PHIEN_DO)).toBeNull();
  });
});
