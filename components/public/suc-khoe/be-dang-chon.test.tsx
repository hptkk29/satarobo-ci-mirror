// @vitest-environment jsdom
/**
 * [BE-SK] Sức khỏe dùng «bé đang chọn» (khoá chung = LỚP, Owner 03/12) trong form «Thêm người»:
 *  · «Con» chọn LỚP (chọn sẵn nếu hồ sơ có lớp); ngày sinh thật là TUỲ CHỌN; Bố/Mẹ… vẫn bắt buộc ngày sinh;
 *  · chỉ lớp ⇒ ngày sinh ƯỚC TÍNH nội bộ + cờ `nsUocTinh`, mọi chỗ hiện tuổi nói «ước tính theo lớp»; có ngày sinh thật ⇒ hết nhãn;
 *  · ghi hồ sơ: ba mẹ chọn lớp ⇒ ghi lớp; chỉ có ngày sinh thật ⇒ ghi lớp suy ra (ước tính) CHỈ khi hồ sơ chưa có lớp; Bố/Mẹ không ghi.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { CongThongTinProvider } from "@/components/public/cong-thong-tin/hop-de-lai-thong-tin";
import { docBe, ghiBe, KHOA_BE_MAY } from "@/lib/goc-gia-dinh/be-dang-chon";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { KHOA_LUU, banSaoLuu, docSoLuu, ghiSoLuu } from "./luu-tru";
import { SoGiaDinh } from "./v2/so-gia-dinh";
import { useSucKhoeVm } from "./vm";
import { useTuSachVm } from "../tu-sach/vm";
import type { Nguoi } from "./kieu";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => <div /> }));

const CAU_HINH = { tieuDe: "t", moTa: "m", nut: "n", okMoTa: "ok", okNut: "ok" } as const;
const boc = ({ children }: { children: ReactNode }) => (
  <CongThongTinProvider nguon="suc-khoe" daMoKhoaBanDau={false} cauHinh={CAU_HINH}>
    {children}
  </CongThongTinProvider>
);
type Vm = { current: ReturnType<typeof useSucKhoeVm> };
const dungVm = () => renderHook(() => useSucKhoeVm({ v2: true }), { wrapper: boc });
const GOI_Y_LOP_5 = "Bé đang chọn: lớp 5 (khoảng 10 tuổi).";
const NHAN_CHI_LOP = "Chỉ chọn lớp thì tuổi dùng để tính số đo là ước tính theo lớp. Ba mẹ nhập ngày sinh nếu có để chính xác hơn.";

beforeAll(() => (datHomNay as (s: string | null) => void)("2026-12-03"));
afterAll(() => (datHomNay as (s: string | null) => void)(null));
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const moForm = (r: Vm) => act(() => r.current.moThem());
/** Điền form rồi bấm thêm. `ns`/`lop` rỗng ⇒ để trống. */
const them = (r: Vm, ten: string, o: { ns?: string; lop?: string; vt?: string } = {}) => {
  act(() => r.current.tOn.ten({ target: { value: ten } }));
  act(() => r.current.tOn.vt({ target: { value: o.vt ?? "Con" } }));
  if (o.lop !== undefined) act(() => r.current.tOn.lop({ target: { value: o.lop } }));
  if (o.ns !== undefined) act(() => r.current.tOn.ns({ target: { value: o.ns } }));
  act(() => r.current.themNguoi());
};
/** Trả lời hết một lượt thăm dò bằng view-model (chép từ so-gia-dinh.test). */
function lamMotLuot(result: Vm) {
  for (let buoc = 0; buoc < 14; buoc++) {
    const h = result.current.hoi;
    if (!h.co || h.laXoay) break;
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
const soDaLuu = () => docSoLuu(window.localStorage.getItem(KHOA_LUU));

describe("[BE-SK-01] hồ sơ có LỚP ⇒ «Con» chọn sẵn lớp đó, không bắt nhập tuổi/ngày sinh", () => {
  it("lớp 5 từ Tủ sách/DISC: form «Con» chọn sẵn «5», ngày sinh để TRỐNG, nói «bé đang chọn» và «chỉ chọn lớp thì ước tính»", () => {
    ghiBe({ lop: 5, nguon: "tu-sach" });
    const { result } = dungVm();
    expect(result.current.beGoiY).toBe(""); // form đóng ⇒ chưa hiện
    moForm(result);
    expect(result.current.them.vt).toBe("Con");
    expect(result.current.them.lop).toBe("5");
    expect(result.current.them.ns).toBe("");
    expect(result.current.laCon).toBe(true);
    expect(result.current.beGoiY).toBe(`${GOI_Y_LOP_5} ${NHAN_CHI_LOP}`);
  });

  it("lớp suy từ ngày sinh (cờ ước tính) ⇒ dòng nói thêm «ước tính theo ngày sinh»", () => {
    ghiBe({ lop: 5, lopUocTinh: true, nguon: "suc-khoe" });
    const { result } = dungVm();
    moForm(result);
    expect(result.current.beGoiY).toContain("Bé đang chọn: lớp 5 (khoảng 10 tuổi, ước tính theo ngày sinh).");
  });

  it("chưa có hồ sơ ⇒ chưa chọn lớp, không có dòng gợi ý «bé đang chọn»", () => {
    const { result } = dungVm();
    moForm(result);
    expect(result.current.them.lop).toBe("");
    expect(result.current.beGoiY).toBe("");
  });

  it("đổi vai trò sang Bố/Mẹ ⇒ ô lớp ẩn, nhãn «Ngày sinh» như cũ, không còn dòng ước tính (Bố/Mẹ hỏi ngày sinh)", () => {
    ghiBe({ lop: 5, nguon: "disc" });
    const { result } = dungVm();
    moForm(result);
    expect(result.current.nhanNs).toBe("Ngày sinh (nếu có)");
    act(() => result.current.tOn.vt({ target: { value: "Mẹ" } }));
    expect(result.current.laCon).toBe(false);
    expect(result.current.nhanNs).toBe("Ngày sinh");
    expect(result.current.beGoiY).toBe("");
  });

  it("giao diện thật: ô «Bé học lớp mấy?» chọn sẵn 5, «Ngày sinh (nếu có)» trống, dòng nói thật có role=status", () => {
    ghiBe({ lop: 5, nguon: "tu-sach" });
    render(<SoGiaDinh boQua={null} />);
    expect(screen.queryByLabelText("Bé học lớp mấy?")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Thêm người/ }));
    expect((screen.getByLabelText("Bé học lớp mấy?") as HTMLSelectElement).value).toBe("5");
    expect((screen.getByLabelText("Ngày sinh (nếu có)") as HTMLInputElement).value).toBe("");
    expect(screen.getByTestId("sk-be-goiy").textContent).toContain(GOI_Y_LOP_5);
    fireEvent.change(screen.getByLabelText("Vai trò trong nhà"), { target: { value: "Bố" } });
    expect(screen.queryByLabelText("Bé học lớp mấy?")).toBeNull();
    expect((screen.getByLabelText("Ngày sinh") as HTMLInputElement).value).toBe("");
  });
});

describe("[BE-SK-02] chỉ chọn lớp ⇒ ngày sinh ước tính NỘI BỘ, nói thật «ước tính theo lớp»", () => {
  it("«Con» lớp 5, không ngày sinh ⇒ thêm được; có cờ nsUocTinh; tuổi hiện «khoảng 10 tuổi (ước tính theo lớp)»; ô ngày sinh của form vẫn trống", () => {
    const { result } = dungVm();
    moForm(result);
    them(result, "Bé Na", { lop: "5" });
    expect(result.current.nguoi).toHaveLength(1);
    expect(result.current.nguoi[0]!.tuoi).toBe("khoảng 10 tuổi (ước tính theo lớp)");
    expect(result.current.hoi.co && result.current.hoi.nhom).toContain("tuổi ước tính theo lớp");
    expect(result.current.them.ns).toBe(""); // form đã làm trống; không bao giờ điền ngày sinh bịa vào ô nhập
    return waitFor(() => {
      const n = soDaLuu()!.ds[0]!;
      expect(n.nsUocTinh).toBe(true);
      expect(n.ns).toBe("2016-09-01"); // lớp 5 năm học 2026
    });
  });

  it("có ngày sinh THẬT ⇒ không cờ, không nhãn ước tính (kể cả khi cũng chọn lớp); ngày sinh thật được dùng", () => {
    const { result } = dungVm();
    moForm(result);
    them(result, "Bé Na", { lop: "5", ns: "2016-05-20" });
    expect(result.current.nguoi[0]!.tuoi).not.toContain("ước tính");
    return waitFor(() => {
      const n = soDaLuu()!.ds[0]!;
      expect(n.nsUocTinh).toBeUndefined();
      expect(n.ns).toBe("2016-05-20");
    });
  });

  it("«Con» không chọn lớp cũng không ngày sinh ⇒ báo, không thêm", () => {
    const { result } = dungVm();
    moForm(result);
    them(result, "Bé Na");
    expect(result.current.nguoi).toHaveLength(0);
    expect(result.current.them.loi).toBe("Ba mẹ chọn lớp của bé hoặc nhập ngày sinh nhé.");
  });

  it("Bố/Mẹ vẫn BẮT BUỘC ngày sinh — lớp còn sót trong form không thay được", () => {
    const { result } = dungVm();
    moForm(result);
    act(() => result.current.tOn.lop({ target: { value: "5" } }));
    them(result, "Bố", { vt: "Bố" });
    expect(result.current.nguoi).toHaveLength(0);
    expect(result.current.them.loi).toBe("Ba mẹ nhập ngày sinh hợp lệ nhé.");
  });

  it("ngày sinh gõ sai vẫn bị chặn như cũ", () => {
    const { result } = dungVm();
    moForm(result);
    them(result, "Bé Na", { lop: "5", ns: "2099-01-01" });
    expect(result.current.nguoi).toHaveLength(0);
    expect(result.current.them.loi).toBe("Ba mẹ nhập ngày sinh hợp lệ nhé.");
  });

  it("dòng nói thật trong form: chỉ lớp ⇒ «ước tính theo lớp»; nhập ngày sinh ⇒ dòng ước tính biến mất", () => {
    const { result } = dungVm();
    moForm(result);
    act(() => result.current.tOn.lop({ target: { value: "7" } }));
    expect(result.current.beGoiY).toBe(NHAN_CHI_LOP);
    act(() => result.current.tOn.ns({ target: { value: "2014-05-20" } }));
    expect(result.current.beGoiY).toBe("");
  });

  it("kết quả của bé chỉ-lớp: có khối «tuổi ước tính» + ô nhập ngày sinh thật; nhập ⇒ cờ mất, tuổi thật, lượt cũ giữ nguyên", async () => {
    const { result } = dungVm();
    moForm(result);
    them(result, "Bé Na", { lop: "5" });
    lamMotLuot(result);
    await waitFor(() => expect(result.current.kq.co).toBe(true));
    const kq = () => result.current.kq as Extract<typeof result.current.kq, { co: true }>;
    expect(kq().coUocTinh).toBe(true);
    expect(kq().ghiUocTinh).toContain("ƯỚC TÍNH");
    expect(kq().nhom).toContain("tuổi ước tính theo lớp");
    // ngày sinh sai ⇒ báo, không đổi
    act(() => kq().doiNs({ target: { value: "2099-01-01" } }));
    act(() => kq().luuNs());
    expect(kq().loiNs).toBe("Ba mẹ nhập ngày sinh hợp lệ nhé.");
    expect(kq().coUocTinh).toBe(true);
    // ngày sinh thật
    act(() => kq().doiNs({ target: { value: "2016-05-20" } }));
    act(() => kq().luuNs());
    expect(kq().coUocTinh).toBe(false);
    expect(kq().nhom).not.toContain("ước tính");
    expect(result.current.nguoi[0]!.tuoi).not.toContain("ước tính");
    await waitFor(() => {
      const n = soDaLuu()!.ds[0]!;
      expect(n.nsUocTinh).toBeUndefined();
      expect(n.ns).toBe("2016-05-20");
      expect(n.luot).toHaveLength(1);
    });
  });
});

describe("[BE-SK-03] ghi «bé đang chọn» (CHỈ lớp, không ngày sinh)", () => {
  it("«Con» chọn lớp 7 ⇒ ghi lop=7 (ba mẹ tự chọn: không cờ ước tính), KHÔNG ghi ngày sinh/tên", () => {
    const { result } = dungVm();
    moForm(result);
    them(result, "Bé Na", { lop: "7" });
    expect(docBe()).toMatchObject({ lop: 7, nguon: "suc-khoe" });
    expect(docBe()?.uocTinh).toBeUndefined();
    expect(docBe()?.ns).toBeUndefined();
    expect(JSON.stringify(docBe())).not.toContain("Bé Na");
  });

  it("«Con» chỉ có ngày sinh thật, hồ sơ CHƯA có lớp ⇒ ghi lớp suy ra, đánh dấu ước tính; ngày sinh không vào hồ sơ", () => {
    const { result } = dungVm();
    moForm(result);
    them(result, "Bé Na", { ns: "2016-05-20" });
    expect(docBe()).toMatchObject({ lop: 5, uocTinh: true, nguon: "suc-khoe" });
    expect(docBe()?.ns).toBeUndefined();
  });

  it("«Con» có ngày sinh thật mà hồ sơ ĐÃ có lớp (ba mẹ chọn ở DISC) ⇒ GIỮ lớp đó, không ghi đè bằng lớp suy từ ngày sinh", () => {
    ghiBe({ lop: 9, nguon: "disc" });
    const { result } = dungVm();
    moForm(result);
    // form chọn sẵn lớp 9; ngày sinh 2016 (suy ra lớp 5) KHÔNG được kéo hồ sơ về lớp 5
    them(result, "Bé Na", { ns: "2016-05-20" });
    expect(docBe()).toMatchObject({ lop: 9 });
    expect(docBe()?.uocTinh).toBeUndefined();
  });

  it("ba mẹ bỏ chọn lớp (để trống) và chỉ nhập ngày sinh thật, hồ sơ đã có lớp 9 ⇒ hồ sơ giữ NGUYÊN (kể cả nguồn)", () => {
    ghiBe({ lop: 9, nguon: "disc" });
    const { result } = dungVm();
    moForm(result);
    act(() => result.current.tOn.lop({ target: { value: "" } }));
    them(result, "Bé Na", { ns: "2016-05-20" });
    expect(docBe()).toMatchObject({ lop: 9, nguon: "disc" });
  });

  it("lớp đang chọn ở form được chọn sẵn rồi ba mẹ ĐỔI sang lớp khác ⇒ hồ sơ theo lớp mới", () => {
    ghiBe({ lop: 5, nguon: "disc" });
    const { result } = dungVm();
    moForm(result);
    them(result, "Bé Na", { lop: "6" });
    expect(docBe()).toMatchObject({ lop: 6, nguon: "suc-khoe" });
  });

  it("Bố / Mẹ / Ông / Bà / Người thân khác ⇒ KHÔNG ghi gì; hồ sơ có sẵn giữ NGUYÊN", () => {
    const { result } = dungVm();
    for (const vt of ["Bố", "Mẹ", "Ông", "Bà", "Người thân khác"]) {
      moForm(result);
      them(result, vt, { vt, ns: "1985-03-04" });
    }
    expect(docBe()).toBeNull();
    ghiBe({ lop: 5, nguon: "disc" });
    moForm(result);
    them(result, "Bố 2", { vt: "Bố", ns: "1986-03-04" });
    expect(docBe()).toMatchObject({ lop: 5, nguon: "disc" });
  });

  it("vai trò KHÁC «Con» dù ngày sinh nghe như trẻ nhỏ (nhập nhầm) ⇒ vẫn KHÔNG ghi vào «bé»", () => {
    const { result } = dungVm();
    for (const vt of ["Bố", "Mẹ", "Ông", "Bà", "Người thân khác"]) {
      moForm(result);
      them(result, vt, { vt, ns: "2016-05-20" });
    }
    expect(docBe()).toBeNull();
  });

  it("«Con» đã từ 18 tuổi ⇒ không ghi", () => {
    const { result } = dungVm();
    moForm(result);
    them(result, "Con lớn", { ns: "2000-01-01" });
    expect(docBe()).toBeNull();
  });

  it("ví dụ của trang cũ (v2=false) không bao giờ ghi hồ sơ", () => {
    renderHook(() => useSucKhoeVm({ v2: false }), { wrapper: boc });
    expect(docBe()).toBeNull();
  });

  it("không gọi mạng", () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const { result } = dungVm();
    moForm(result);
    them(result, "Bé Na", { lop: "5" });
    expect(f).not.toHaveBeenCalled();
  });
});

describe("[BE-SK-04] sổ trên máy: cờ nsUocTinh sống qua lưu/đọc, không đổi byte của sổ cũ", () => {
  const nguoi = (extra: Partial<Nguoi> = {}): Nguoi => ({ id: "n1", ten: "Bé Na", vt: "Con", ns: "2016-09-01", gt: "nu", daThay: [], luot: [], ...extra });
  it("round-trip giữ cờ true; không cờ ⇒ JSON không có khoá nsUocTinh (byte như trước); giá trị khác `true` bị bỏ", () => {
    const co = docSoLuu(ghiSoLuu([nguoi({ nsUocTinh: true })], {}));
    expect(co?.ds[0]?.nsUocTinh).toBe(true);
    expect(ghiSoLuu([nguoi()], {})).not.toContain("nsUocTinh");
    expect(docSoLuu(ghiSoLuu([nguoi()], {}))?.ds[0]).not.toHaveProperty("nsUocTinh");
    const gia = JSON.parse(ghiSoLuu([nguoi()], {}));
    gia.ds[0].nsUocTinh = "co";
    expect(docSoLuu(JSON.stringify(gia))?.ds[0]).not.toHaveProperty("nsUocTinh");
  });
  it("bản sao lưu tải về vẫn mang cờ (để nhập lại không biến số ước tính thành ngày sinh thật)", () => {
    expect(banSaoLuu([nguoi({ nsUocTinh: true })], {})).toContain('"nsUocTinh": true');
  });
});

describe("[BE-SK-05] «giữ lâu» của Sức khỏe quyết định bé đang chọn có nằm trên máy không", () => {
  it("chưa tích ⇒ chỉ tab; tích ⇒ nhân sang máy; tab mới đọc được; bỏ tích ⇒ bản trên máy mất; «Xoá câu trả lời đã giữ» cũng mất", () => {
    ghiBe({ lop: 5, nguon: "disc" });
    render(<SoGiaDinh boQua={null} />);
    expect(window.localStorage.getItem(KHOA_BE_MAY)).toBeNull();
    const ck = screen.getByRole("checkbox", { name: /Giữ câu trả lời trên máy này/ });
    fireEvent.click(ck);
    expect(window.localStorage.getItem(KHOA_BE_MAY)).toContain('"lop":5');
    window.sessionStorage.clear(); // = mở tab khác
    expect(docBe()).toMatchObject({ lop: 5 });
    fireEvent.click(ck);
    expect(window.localStorage.getItem(KHOA_BE_MAY)).toBeNull();
    ghiBe({ lop: 5, nguon: "disc" }); // (tab này đã xoá ở trên ⇒ chọn lại bé)
    fireEvent.click(ck); // tích lại rồi dùng nút xoá
    expect(window.localStorage.getItem(KHOA_BE_MAY)).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Xoá câu trả lời đã giữ trên máy này" }));
    expect(window.localStorage.getItem(KHOA_BE_MAY)).toBeNull();
  });
});

describe("[BE-SK-06] trang cũ (cờ V2 tắt — đang là PROD) KHÔNG đổi hành vi", () => {
  it("Sức khỏe v2=false: không chọn sẵn lớp, không ô lớp, ngày sinh vẫn bắt buộc cho «Con», không đọc/ghi hồ sơ", () => {
    ghiBe({ lop: 5, nguon: "disc" });
    const { result } = renderHook(() => useSucKhoeVm({ v2: false }), { wrapper: boc });
    act(() => result.current.xoaViDu());
    moForm(result);
    expect(result.current.them.lop).toBe("");
    expect(result.current.laCon).toBe(false);
    expect(result.current.nhanNs).toBe("Ngày sinh");
    expect(result.current.beGoiY).toBe("");
    // chỉ chọn lớp (đặt thẳng qua handler) vẫn không thay được ngày sinh
    them(result, "Bé Na", { lop: "5" });
    expect(result.current.nguoi).toHaveLength(0);
    expect(result.current.them.loi).toBe("Ba mẹ nhập ngày sinh hợp lệ nhé.");
    // có ngày sinh ⇒ thêm được và KHÔNG đụng hồ sơ
    them(result, "Bé Na", { ns: "2016-05-20" });
    expect(result.current.nguoi).toHaveLength(1);
    expect(docBe()).toMatchObject({ lop: 5, nguon: "disc" });
    expect(result.current.nguoi[0]!.tuoi).not.toContain("ước tính");
  });

  it("Tủ sách trang cũ (không `beChung`): không seed lớp từ hồ sơ, chọn lớp không ghi hồ sơ", () => {
    ghiBe({ lop: 5, nguon: "disc" });
    const { result } = renderHook(() => useTuSachVm(), { wrapper: boc });
    expect(result.current.lopHoSo).toBeNull();
    expect(result.current.capHoc.flatMap((c) => c.lop).find((l) => l.on)?.so).toBe(3);
    act(() => result.current.capHoc.flatMap((c) => c.lop).find((l) => l.so === 7)!.pick());
    expect(docBe()).toMatchObject({ lop: 5, nguon: "disc" });
  });
});

describe("[BE-SK-07] kết quả của bé chỉ-lớp trong giao diện thật (Sổ V2)", () => {
  it("thẻ người và đầu kết quả nói «ước tính theo lớp»; có ô nhập ngày sinh thật; nhập xong thì hết nhãn", async () => {
    // dựng sổ THẬT bằng luồng thật: «Bé Na» chỉ chọn lớp 5 và làm xong một lượt
    const { result, unmount } = dungVm();
    moForm(result);
    them(result, "Bé Na", { lop: "5" });
    lamMotLuot(result);
    await waitFor(() => expect(window.localStorage.getItem(KHOA_LUU)).toContain('"nsUocTinh":true'));
    unmount();

    render(<SoGiaDinh boQua={null} />);
    const the = await waitFor(() => {
      const el = document.querySelector(".sk-cn .sk-ten");
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(the.textContent).toContain("khoảng 10 tuổi (ước tính theo lớp)");
    fireEvent.click(within(document.querySelector<HTMLElement>(".sk-chips-n")!).getByRole("button", { name: "Bé Na" }));
    const khoi = await screen.findByTestId("sk-uoc-tinh");
    expect(khoi.textContent).toContain("ƯỚC TÍNH");
    expect(khoi.textContent).toContain("Ba mẹ nhập ngày sinh để chính xác hơn");
    expect(document.querySelector(".sk-ct-ten p")!.textContent).toContain("tuổi ước tính theo lớp");
    // ngày sinh sai ⇒ báo lỗi, không đổi
    fireEvent.change(screen.getByLabelText("Ngày sinh của bé"), { target: { value: "2099-01-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật ngày sinh" }));
    expect(within(screen.getByTestId("sk-uoc-tinh")).getByRole("alert").textContent).toBe("Ba mẹ nhập ngày sinh hợp lệ nhé.");
    // ngày sinh thật ⇒ hết nhãn ở mọi chỗ
    fireEvent.change(screen.getByLabelText("Ngày sinh của bé"), { target: { value: "2016-05-20" } });
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật ngày sinh" }));
    expect(screen.queryByTestId("sk-uoc-tinh")).toBeNull();
    expect(document.body.textContent).not.toContain("ước tính theo lớp");
    expect(document.querySelector(".sk-ct-ten p")!.textContent).not.toContain("ước tính");
  });
});
