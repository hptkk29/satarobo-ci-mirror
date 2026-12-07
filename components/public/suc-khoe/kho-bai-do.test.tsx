// @vitest-environment jsdom
/**
 * [SK-F5-*] OD-07: bài đang làm (tuổi, tháng/năm sinh, giới, câu trả lời, số đo) KHÔNG nằm lâu trên máy khi phụ huynh chưa tự chọn.
 * Đồng hồ được TIÊM (đóng băng bằng `vi.setSystemTime`), không đọc giờ thật.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { CongThongTinProvider } from "@/components/public/cong-thong-tin/hop-de-lai-thong-tin";
import { batGiuLau, docBai, ghiBai, hanGiuLau, KHOA_CONG_CU, KHOA_GIU_LAU, KHOA_PHIEN_DO, SO_NGAY_GIU } from "./kho-bai-do";
import { ghiSoLuu, KHOA_LUU } from "./luu-tru";
import { SoGiaDinh } from "./v2/so-gia-dinh";
import { TrangCongCu } from "./v2/trang-cong-cu";
import { useSucKhoeVm } from "./vm";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => <div /> }));

const NGAY = 86_400_000;
const LUC = Date.parse("2026-11-30T03:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(LUC);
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

/** Mọi thứ đang nằm trong localStorage, gộp thành một chuỗi để dò dữ liệu của bé. */
const tatCaTrenMay = () =>
  Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i)!)
    .map((k) => `${k}=${window.localStorage.getItem(k)}`)
    .join("\n");
const moTabMoi = () => {
  cleanup();
  window.sessionStorage.clear();
};
const moCongCu = (ten: RegExp) => fireEvent.click(screen.getByRole("button", { name: ten }));
const nhapTuoi = (v: string) => fireEvent.change(screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }), { target: { value: v } });
const oTuoi = () => (screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }) as HTMLInputElement).value;
const oGiuLau = () => screen.getByRole("checkbox", { name: /Giữ câu trả lời trên máy này 30 ngày/ }) as HTMLInputElement;
const khaiBai = () => {
  moCongCu(/Vận động/);
  nhapTuoi("9");
};

describe("[SK-F5-01] mặc định: chỉ trong tab", () => {
  it("ô «Lưu 30 ngày» không tích sẵn, có cảnh báo máy dùng chung; gõ bài ⇒ localStorage KHÔNG có gì", () => {
    render(<TrangCongCu boQua={null} coWho />);
    khaiBai();
    expect(oGiuLau().checked).toBe(false);
    expect(document.body.textContent).toContain("máy dùng chung");
    expect(document.body.textContent).toContain("chỉ giữ trong tab này");
    expect(document.body.textContent).toContain("đóng tab là mất");
    expect(window.sessionStorage.getItem(KHOA_CONG_CU)).toContain('"tuoi":"9"');
    expect(tatCaTrenMay()).toBe("");
  });

  it("rời trang rồi quay lại TRONG TAB: làm tiếp được; tab mới: không còn", () => {
    const r = render(<TrangCongCu boQua={null} coWho />);
    khaiBai();
    r.unmount();
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Vận động/);
    expect(oTuoi()).toBe("9");
    moTabMoi();
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Vận động/);
    expect(oTuoi()).toBe("");
  });
});

describe("[SK-F5-02] dọn bản cũ, giữ sổ cũ", () => {
  it("hai khoá mà bản trước ghi vào máy bị xoá ngay khi mở trang; sổ `sata.suc-khoe.v1` nguyên từng byte", () => {
    window.localStorage.setItem(KHOA_CONG_CU, '{"v":1,"cc":{"bmi":{"tuoi":"8","tl":{"can":"26"}}}}');
    window.localStorage.setItem(KHOA_PHIEN_DO, '{"a":{}}');
    window.localStorage.setItem(KHOA_LUU, "so-cu");
    render(<TrangCongCu boQua={null} coWho />);
    expect(window.localStorage.getItem(KHOA_CONG_CU)).toBeNull();
    expect(window.localStorage.getItem(KHOA_PHIEN_DO)).toBeNull();
    expect(window.localStorage.getItem(KHOA_LUU)).toBe("so-cu");
    // Bản cũ không được «chuyển hộ» vào tab: chưa ai đồng ý giữ nó.
    expect(window.sessionStorage.getItem(KHOA_CONG_CU)).toBeNull();
    expect(document.body.textContent).not.toContain("Đang làm dở");
  });
});

describe("[SK-F5-03] tự chọn giữ 30 ngày, có hạn thật", () => {
  it("tích ⇒ một bản có hạn đúng 30 ngày; tab mới vẫn làm tiếp; nói ngày hết hạn", () => {
    render(<TrangCongCu boQua={null} coWho />);
    khaiBai();
    fireEvent.click(oGiuLau());
    const ban = JSON.parse(window.localStorage.getItem(KHOA_GIU_LAU)!) as { den: number; du: Record<string, string> };
    expect(ban.den).toBe(LUC + SO_NGAY_GIU * NGAY);
    expect(ban.du[KHOA_CONG_CU]).toContain('"tuoi":"9"');
    expect(document.body.textContent).toContain("đến ngày 30/12/2026");
    expect(window.localStorage.getItem(KHOA_CONG_CU)).toBeNull();
    moTabMoi();
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Vận động/);
    expect(oTuoi()).toBe("9");
    expect(oGiuLau().checked).toBe(true);
  });

  it("ghi thêm KHÔNG gia hạn; quá hạn ⇒ không đọc nữa và bản trên máy bị xoá (đối chứng: ngày cuối vẫn đọc được)", () => {
    ghiBai(KHOA_CONG_CU, "bai-1");
    const den = batGiuLau()!;
    vi.setSystemTime(LUC + 20 * NGAY);
    ghiBai(KHOA_CONG_CU, "bai-2");
    expect(hanGiuLau()).toBe(den);
    window.sessionStorage.clear();
    expect(docBai(KHOA_CONG_CU, den - 1)).toBe("bai-2");
    expect(docBai(KHOA_CONG_CU, den + 1)).toBeNull();
    expect(window.localStorage.getItem(KHOA_GIU_LAU)).toBeNull();
  });

  it("bản hỏng hoặc hạn xa bất thường (sửa tay) ⇒ bỏ và xoá", () => {
    for (const ban of ["{", '{"v":2}', JSON.stringify({ v: 1, den: LUC + 400 * NGAY, du: { [KHOA_CONG_CU]: "x" } })]) {
      window.localStorage.setItem(KHOA_GIU_LAU, ban);
      expect(docBai(KHOA_CONG_CU), ban).toBeNull();
      expect(window.localStorage.getItem(KHOA_GIU_LAU), ban).toBeNull();
    }
  });
});

describe("[SK-F5-04] bỏ chọn và xoá", () => {
  it.each(["bỏ tích", "nút xoá"] as const)("%s ⇒ bản trên máy mất, bài đang mở còn trong tab; tab mới không còn", (cach) => {
    render(<TrangCongCu boQua={null} coWho />);
    khaiBai();
    fireEvent.click(oGiuLau());
    // Mở lại ở tab mới (tab trống, chỉ có bản trên máy) rồi mới bỏ chọn: bài không được biến mất trước mắt.
    moTabMoi();
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Vận động/);
    if (cach === "bỏ tích") fireEvent.click(oGiuLau());
    else fireEvent.click(screen.getByRole("button", { name: "Xoá câu trả lời đã giữ trên máy này" }));
    expect(oGiuLau().checked).toBe(false);
    expect(tatCaTrenMay()).toBe("");
    expect(window.sessionStorage.getItem(KHOA_CONG_CU)).toContain('"tuoi":"9"');
    moTabMoi();
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Vận động/);
    expect(oTuoi()).toBe("");
  });

  it("đang giữ 30 ngày mà bấm «Xoá câu trả lời đã nhập» ⇒ bản trên máy cũng hết bài đó", () => {
    render(<TrangCongCu boQua={null} coWho />);
    khaiBai();
    fireEvent.click(oGiuLau());
    fireEvent.click(screen.getByRole("button", { name: "Xoá câu trả lời đã nhập" }));
    expect(tatCaTrenMay()).not.toContain("tuoi");
  });
});

describe("[SK-F5-05] bài dở của Sổ gia đình đi cùng một luật", () => {
  const BE = { id: "n-be", ten: "Bé Thử", vt: "Con", ns: "2018-03-01", gt: "nu" as const, mt: false, daThay: [], luot: [] };
  const boc = ({ children }: { children: ReactNode }) => (
    <CongThongTinProvider nguon="suc-khoe" daMoKhoaBanDau cauHinh={{ tieuDe: "t", moTa: "m", nut: "n", okMoTa: "ok", okNut: "ok" }}>
      {children}
    </CongThongTinProvider>
  );
  const traLoiRoiTamDung = async () => {
    window.localStorage.setItem(KHOA_LUU, ghiSoLuu([BE], {}));
    const r = renderHook(() => useSucKhoeVm({ v2: true }), { wrapper: boc });
    await waitFor(() => expect(r.result.current.nguoi).toHaveLength(1));
    act(() => r.result.current.nguoi[0]!.batDau());
    act(() => {
      const h = r.result.current.hoi;
      if (h.co) h.cau[0]!.nhap({ target: { value: "26" } });
    });
    act(() => {
      const h = r.result.current.hoi;
      if (h.co) h.huy();
    });
    return r;
  };

  it("mặc định: bài dở chỉ ở tab, lời báo tạm dừng nói đúng phạm vi", async () => {
    const r = await traLoiRoiTamDung();
    expect(window.sessionStorage.getItem(KHOA_PHIEN_DO)).toContain('"26"');
    expect(window.localStorage.getItem(KHOA_PHIEN_DO)).toBeNull();
    expect(window.localStorage.getItem(KHOA_GIU_LAU)).toBeNull();
    expect(r.result.current.toast).toContain("trong tab này (đóng tab là mất)");
  });

  it("đã chọn giữ 30 ngày: lời báo nói ngày hết hạn", async () => {
    batGiuLau();
    const r = await traLoiRoiTamDung();
    expect(r.result.current.toast).toContain("trên máy này đến ngày 30/12/2026");
    expect(window.localStorage.getItem(KHOA_GIU_LAU)).toContain("26");
  });

  it("đầu trang Sổ tách hai phạm vi: sổ ở máy, bài dở ở tab; có ô chọn không tích sẵn", () => {
    render(<SoGiaDinh boQua={null} />);
    expect(document.body.textContent).toContain("Các lần đã làm xong được lưu trong sổ trên máy này");
    expect(document.body.textContent).toContain("chỉ giữ trong tab này");
    expect(oGiuLau().checked).toBe(false);
  });
});
