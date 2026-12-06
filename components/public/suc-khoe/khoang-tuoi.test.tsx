// @vitest-environment jsdom
/**
 * [KT] L5-F — bé CHỈ có lớp: kết quả y tế không được nghe chắc hơn dữ liệu cho phép.
 *  · KT-01 khoảng ngày sinh/tuổi theo quy tắc năm sinh VN + mọi tháng sinh + mốc năm học (thuần);
 *  · KT-02 «chắc» ⇒ như thường, thẻ «Khuyến nghị cho tuổi này» ghi «ước tính theo lớp»;
 *  · KT-03 «mơ hồ» (khoảng vắt qua biên nhóm/ngưỡng) ⇒ KHÔNG khuyến nghị/ngưỡng theo tuổi, nói «chưa đủ chắc chắn», câu cảnh báo vẫn được hỏi đủ;
 *  · KT-04 câu độ lệch nói đúng khoảng thật (không «8 tháng» cố định);
 *  · KT-05 nhập ngày sinh thật làm đổi nhóm ⇒ BÁO «Nhóm tuổi đã đổi theo ngày sinh mới»;
 *  · KT-06 câu đồng ý «giữ lâu» nói «lớp của bé»; nút xoá DISC xoá cả lớp bé.
 * Mỗi ca đã được cấy lỗi để chứng minh ĐỎ (xem báo cáo).
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { CongThongTinProvider } from "@/components/public/cong-thong-tin/hop-de-lai-thong-tin";
import { docBe, ghiBe, khoangNgaySinhTheoLop, ngaySinhUocTinhTuLop } from "@/lib/goc-gia-dinh/be-dang-chon";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { docSoLuu, KHOA_LUU } from "./luu-tru";
import { CAU_CHUA_CHAC, phanTichUocTinh } from "./khoang-tuoi";
import { ChonGiuLau } from "./v2/chon-giu-lau";
import { useSucKhoeVm } from "./vm";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => <div /> }));

const CAU_HINH = { tieuDe: "t", moTa: "m", nut: "n", okMoTa: "ok", okNut: "ok" } as const;
const boc = ({ children }: { children: ReactNode }) => (
  <CongThongTinProvider nguon="suc-khoe" daMoKhoaBanDau={false} cauHinh={CAU_HINH}>
    {children}
  </CongThongTinProvider>
);
type Vm = { current: ReturnType<typeof useSucKhoeVm> };
const dungVm = () => renderHook(() => useSucKhoeVm({ v2: true }), { wrapper: boc });
const dat = (s: string | null) => (datHomNay as (x: string | null) => void)(s);
const HOM_NAY = "2026-12-03";

beforeAll(() => dat(HOM_NAY));
afterAll(() => dat(null));
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  dat(HOM_NAY);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const them = (r: Vm, ten: string, lop: string) => {
  act(() => r.current.moThem());
  act(() => r.current.tOn.ten({ target: { value: ten } }));
  act(() => r.current.tOn.vt({ target: { value: "Con" } }));
  act(() => r.current.tOn.lop({ target: { value: lop } }));
  act(() => r.current.themNguoi());
};

/**
 * Làm hết một lượt; ghi lại MỌI id câu đã được hỏi. `chon[id]` = chữ của đáp án cần chọn (mặc định đáp án đầu tiên).
 * Trả về tập id đã hỏi và nhãn nhóm ở màn đầu.
 */
function lamLuot(r: Vm, chon: Record<string, RegExp> = {}) {
  const ids = new Set<string>();
  let nhom = "";
  for (let buoc = 0; buoc < 14; buoc++) {
    const h = r.current.hoi;
    if (!h.co || h.laXoay) break;
    if (!nhom) nhom = h.nhom;
    for (let lan = 0; lan < 40; lan++) {
      const hh = r.current.hoi;
      if (!hh.co) break;
      for (const c of [...hh.cau, ...hh.ds.flatMap((d) => d.cau)]) ids.add(c.id);
      const c = [...hh.cau, ...hh.ds.flatMap((d) => d.cau)].find((x) => x.v === "");
      if (!c) break;
      act(() => {
        if (c.laSo) c.nhap({ target: { value: c.id === "can" ? "40" : "140" } });
        else (c.o.find((o) => chon[c.id]?.test(o.t)) ?? c.o[0]!).pick();
      });
    }
    act(() => {
      const hh = r.current.hoi;
      if (hh.co) hh.tiep();
    });
  }
  act(() => {
    const h = r.current.hoi;
    if (h.co) h.xong();
  });
  return { ids, nhom };
}
/** Kết quả đã có (ném lỗi nếu chưa) — thu hẹp kiểu cho TypeScript. */
const kqCo = (r: Vm) => {
  const k = r.current.kq;
  if (!k.co) throw new Error("chưa có kết quả");
  return k;
};
const the = (r: Vm, ten: RegExp) => kqCo(r).the.find((t) => ten.test(t.ten));
const chu = (t: NonNullable<ReturnType<typeof the>>) => t.dong.map((d) => d.t).join(" | ");

describe("[KT-01] khoảng ngày sinh / tuổi theo lớp (thuần)", () => {
  it("khoảng ngày sinh: giữa năm học = đúng cả năm sinh; hè (06–08) thêm năm sinh của lớp SẮP vào; tháng 9 thêm năm của lớp năm trước", () => {
    expect(khoangNgaySinhTheoLop(3, "2026-12-03")).toEqual({ tu: "2018-01-01", den: "2018-12-31" });
    expect(khoangNgaySinhTheoLop(3, "2027-02-10")).toEqual({ tu: "2018-01-01", den: "2018-12-31" });
    expect(khoangNgaySinhTheoLop(1, "2026-08-15")).toEqual({ tu: "2019-01-01", den: "2020-12-31" });
    // cuối năm học (tháng 5) ba mẹ đã hay nói lớp SẮP vào ⇒ khoảng mở rộng từ 01/05 (không phải 01/06)
    expect(khoangNgaySinhTheoLop(1, "2026-05-01")).toEqual({ tu: "2019-01-01", den: "2020-12-31" });
    expect(khoangNgaySinhTheoLop(1, "2026-04-30")).toEqual({ tu: "2019-01-01", den: "2019-12-31" });
    expect(khoangNgaySinhTheoLop(1, "2026-09-10")).toEqual({ tu: "2019-01-01", den: "2020-12-31" });
    expect(khoangNgaySinhTheoLop(0, "2026-12-03")).toBeUndefined();
    expect(khoangNgaySinhTheoLop(13, "2026-12-03")).toBeUndefined();
  });

  it("ngày sinh ước tính luôn nằm TRONG khoảng, mọi lớp, mọi tháng của năm", () => {
    for (let lop = 1; lop <= 12; lop++) {
      for (let thang = 1; thang <= 12; thang++) {
        const hn = `2026-${String(thang).padStart(2, "0")}-15`;
        const k = khoangNgaySinhTheoLop(lop, hn)!;
        const uoc = ngaySinhUocTinhTuLop(lop, hn)!;
        expect(uoc >= k.tu && uoc <= k.den, `lớp ${lop} ${hn}`).toBe(true);
      }
    }
  });

  it("03/12/2026: lớp 2–6 và 9–12 CHẮC; lớp 1, 7, 8 vắt qua biên (72/144/156 tháng) nên MƠ HỒ", () => {
    const pt = (lop: number, hn = HOM_NAY) => {
      const k = khoangNgaySinhTheoLop(lop, hn)!;
      return phanTichUocTinh({ ns: ngaySinhUocTinhTuLop(lop, hn)!, nsUocTinh: true, nsTu: k.tu, nsDen: k.den }, hn)!;
    };
    for (const lop of [2, 3, 4, 5, 6, 9, 10, 11, 12]) expect(pt(lop).chac, `lớp ${lop}`).toBe(true);
    for (const lop of [1, 7, 8]) expect(pt(lop).chac, `lớp ${lop}`).toBe(false);
    expect(pt(1).nhoms).toEqual(["u5", "c6"]);
    expect(pt(7).nhoms).toEqual(["c6", "c12"]);
    expect(pt(8).nhoms).toEqual(["c12"]); // cùng nhóm nhưng vắt qua ngưỡng ngủ 156 tháng ⇒ vẫn mơ hồ
    expect(pt(1).nhomAnToan).toBe("u5"); // thận trọng: nhóm TRẺ
    expect([pt(3).thangMin, pt(3).thangUoc, pt(3).thangMax]).toEqual([95, 99, 107]);
  });

  it("người có ngày sinh thật (không cờ) ⇒ không phân tích", () => {
    expect(phanTichUocTinh({ ns: "2018-09-01" }, HOM_NAY)).toBeNull();
  });
});

describe("[KT-02] khoảng CHẮC ⇒ như thường, thẻ khuyến nghị tuổi ghi «ước tính theo lớp»", () => {
  it("lớp 3 (03/12/2026): ngưỡng ngủ 9–12 giờ vẫn hiện, kèm «(ước tính theo lớp)»", () => {
    const { result } = dungVm();
    them(result, "Bé Na", "3");
    lamLuot(result);
    const ngu = the(result, /ngủ/i)!;
    expect(ngu).toBeDefined();
    expect(chu(ngu)).toContain("Khuyến nghị cho tuổi này (ước tính theo lớp): 9–12 giờ");
    expect(chu(ngu)).not.toContain(CAU_CHUA_CHAC);
    expect(kqCo(result).nhom).not.toContain("Chưa rõ nhóm");
  });
});

describe("[KT-03] khoảng MƠ HỒ ⇒ không khuyến nghị/ngưỡng theo tuổi, vẫn hỏi đủ câu cảnh báo", () => {
  it("lớp 8, sinh 15/12/2013 (thật 155 tháng ⇒ ngưỡng 9–12): chọn «Khoảng 8 giờ» KHÔNG còn thành «đủ ngủ» theo ngưỡng 8–10 của tuổi ước tính", () => {
    const { result } = dungVm();
    them(result, "Bé Bo", "8");
    lamLuot(result, { ngu_gio: /Khoảng 8 giờ/ });
    const ngu = the(result, /ngủ/i)!;
    expect(ngu).toBeDefined();
    expect(ngu.nhan).toBe("Chưa đủ thông tin");
    expect(ngu.pill).not.toBe("sk-pill"); // không phải «Ổn»
    expect(chu(ngu)).toContain(CAU_CHUA_CHAC);
    expect(chu(ngu)).not.toMatch(/Khuyến nghị cho tuổi này|8–10 giờ|9–12 giờ/);
    expect(ngu.soLieu).toContain("Khoảng 8 giờ"); // câu trả lời của ba mẹ vẫn được ghi lại
  });

  it("lớp 1 (thật có thể 71 tháng, nhóm 0–5 tuổi): VẪN hỏi câu dấu hiệu nguy hiểm của nhóm 0–5 (do_u5a) VÀ của nhóm 6–11 (do_tre1/2)", () => {
    const { result } = dungVm();
    them(result, "Bé Cu", "1");
    const { ids, nhom } = lamLuot(result);
    expect(ids.has("do_u5a")).toBe(true);
    expect(ids.has("do_u5b")).toBe(true);
    expect(ids.has("do_tre1")).toBe(true);
    expect(ids.has("do_tre2")).toBe(true);
    expect(nhom).toContain("Chưa rõ nhóm tuổi");
    expect(nhom).toContain("0–5 tuổi");
    expect(nhom).toContain("6–11 tuổi");
  });

  it("lớp 1: trả lời «Có» câu dấu hiệu nguy hiểm của nhóm 0–5 ⇒ kết quả báo cần liên hệ y tế (không bị bỏ qua)", () => {
    const { result } = dungVm();
    them(result, "Bé Cu", "1");
    lamLuot(result, { do_u5a: /^Có$/ });
    expect(kqCo(result).coDo).toBe(true);
  });

  it("lớp 7 (06–11 hoặc 12–17 tuổi): hỏi cả bộ cảnh báo của hai nhóm — nguy hiểm trẻ em + sàng lọc tinh thần 12+ (PHQ-2)", () => {
    const { result } = dungVm();
    them(result, "Bé Di", "7");
    const { ids } = lamLuot(result);
    expect(ids.has("do_tre1")).toBe(true);
    expect(ids.has("tt6")).toBe(true);
    expect(ids.has("p1")).toBe(true);
    expect(ids.has("hut_teen")).toBe(true);
  });

  it("lớp 5 (khoảng chắc) KHÔNG gộp thêm câu của nhóm khác: không hỏi do_u5a/p1", () => {
    const { result } = dungVm();
    them(result, "Bé Na", "5");
    const { ids } = lamLuot(result);
    expect(ids.has("do_u5a")).toBe(false);
    expect(ids.has("p1")).toBe(false);
    expect(ids.has("do_tre1")).toBe(true);
  });

  it("lớp 1: thẻ vận động và màn hình cũng không kết luận theo ngưỡng tuổi", () => {
    const { result } = dungVm();
    them(result, "Bé Cu", "1");
    lamLuot(result);
    for (const ten of [/vận động/i, /màn hình/i]) {
      const t = the(result, ten);
      if (t) expect(chu(t), String(ten)).toContain(CAU_CHUA_CHAC);
    }
  });
});

describe("[KT-04] câu độ lệch nói đúng khoảng thật (F-2)", () => {
  const ghi = (r: Vm) => kqCo(r).ghiUocTinh;
  it("giữa năm học: lớp 3 ⇒ «tới 8 tháng» (đúng: −4…+8) và KHÔNG nói «khoảng 8 tháng» mơ hồ", () => {
    const { result } = dungVm();
    them(result, "Bé Na", "3");
    lamLuot(result);
    expect(ghi(result)).toContain("có thể lệch tới 8 tháng");
    expect(ghi(result)).not.toContain("CHƯA đưa khuyến nghị theo tuổi"); // chắc ⇒ không nói thế
  });

  it("mùa hè (15/08/2026): ba mẹ chọn «Lớp 1» cho bé SẮP vào lớp 1 ⇒ độ lệch lớn hơn nhiều, câu nói đúng con số (16 tháng), không còn «8 tháng»", () => {
    dat("2026-08-15");
    const { result } = dungVm();
    them(result, "Bé Cu", "1");
    lamLuot(result);
    const g = ghi(result);
    expect(g).toContain("có thể lệch tới 16 tháng");
    expect(g).not.toContain("8 tháng");
    expect(g).toContain("CHƯA đưa khuyến nghị theo tuổi");
    // và khoảng thật đã lưu để các lần mở sau vẫn đúng
    const nguoi = docSoLuu(window.localStorage.getItem(KHOA_LUU))!.ds[0]!;
    expect(nguoi.nsTu).toBe("2019-01-01");
    expect(nguoi.nsDen).toBe("2020-12-31");
  });
});

describe("[KT-05] nhập ngày sinh thật làm ĐỔI nhóm ⇒ báo, thẻ không biến mất lặng lẽ (F-1b)", () => {
  const nhapNs = (r: Vm, ns: string) => {
    act(() => kqCo(r).doiNs({ target: { value: ns } }));
    act(() => kqCo(r).luuNs());
  };
  it("lớp 7 (nhóm an toàn 6–11) → ngày sinh thật 10/03/2014 (152 tháng, nhóm 12–17) ⇒ nhomDoi = true; làm lại lượt mới ⇒ tắt", () => {
    const { result } = dungVm();
    them(result, "Bé Di", "7");
    lamLuot(result);
    expect(kqCo(result).nhomDoi).toBe(false);
    nhapNs(result, "2014-03-10");
    expect(kqCo(result).coUocTinh).toBe(false);
    expect(kqCo(result).nhomDoi).toBe(true);
    expect(kqCo(result).nhom).toContain("12–17 tuổi");
    act(() => kqCo(result).lamLai());
    expect(kqCo(result).nhomDoi).toBe(false);
  });

  it("ngày thật CÙNG nhóm với nhóm đang dùng ⇒ không báo thừa", () => {
    const { result } = dungVm();
    them(result, "Bé Di", "7");
    lamLuot(result);
    nhapNs(result, "2015-02-10"); // 142 tháng ⇒ 6–11, đúng nhóm an toàn
    expect(kqCo(result).nhomDoi).toBe(false);
  });

  it("ngày thật xoá luôn khoảng đã lưu (không để rác `nsTu/nsDen` ở người đã có ngày sinh thật)", () => {
    const { result } = dungVm();
    them(result, "Bé Di", "7");
    lamLuot(result);
    nhapNs(result, "2014-03-10");
    const n = docSoLuu(window.localStorage.getItem(KHOA_LUU))!.ds[0]!;
    expect(n.nsUocTinh).toBeUndefined();
    expect(n.nsTu).toBeUndefined();
    expect(n.nsDen).toBeUndefined();
    expect(n.ns).toBe("2014-03-10");
  });
});

describe("[KT-06] câu đồng ý «giữ lâu» nói «lớp của bé» (F-3); xoá dữ liệu DISC xoá cả lớp bé (F-4)", () => {
  it("nhãn ô «giữ câu trả lời trên máy này 30 ngày» nói THẬT: hồ sơ bé có lớp ⇒ «lớp của bé»; chưa có (màn người lớn) ⇒ «lớp học đã chọn ở công cụ khác» (không nhắc «bé» ở màn người lớn); thời hạn không đổi", async () => {
    const { unmount } = render(<ChonGiuLau giuDuocTrongTab moLai="mở lại" />);
    const nhan = () => screen.getByRole("checkbox", { name: /Giữ câu trả lời trên máy này 30 ngày/ }).closest("label")!.textContent!;
    expect(nhan()).toContain("lớp học đã chọn ở công cụ khác");
    expect(nhan()).not.toMatch(/(^|[^\p{L}])(con|bé|trẻ)([^\p{L}]|$)/iu);
    unmount();
    ghiBe({ lop: 5, nguon: "disc" });
    render(<ChonGiuLau giuDuocTrongTab moLai="mở lại" />);
    await waitFor(() => expect(nhan()).toContain("lớp của bé"));
    expect(nhan()).toContain("30 ngày");
  });

  it("xoaBe() xoá hồ sơ bé (nút xoá dữ liệu trên máy ở DISC gọi hàm này)", async () => {
    ghiBe({ lop: 4, nguon: "disc" });
    expect(docBe()?.lop).toBe(4);
    const { xoaBe } = await import("@/lib/goc-gia-dinh/be-dang-chon");
    xoaBe();
    expect(docBe()).toBeNull();
  });
});

describe("[KT-07] N-1: khoảng mơ hồ c6/c12 hỏi CẢ tt6 lẫn PHQ/GAD ⇒ xét cả hai nhánh, lấy kết luận thận trọng", () => {
  const tamLy = (r: Vm) => kqCo(r).the.find((t) => /tinh thần/i.test(t.ten));
  const lop7 = (chon: Record<string, RegExp>) => {
    const { result } = dungVm();
    them(result, "Bé Di", "7");
    const { ids } = lamLuot(result, chon);
    return { result, ids };
  };

  it("lớp 7 hỏi cả hai bộ (tt6 và PHQ-2/GAD-2)", () => {
    const { ids } = lop7({});
    expect(ids.has("tt6")).toBe(true);
    expect(ids.has("p1")).toBe(true);
  });

  it("tt6 «Thường xuyên», PHQ/GAD trả lời nhẹ ⇒ KHÔNG bị bỏ lặng lẽ: hoTro = true, thẻ tinh thần «Nên gặp chuyên gia», còn lời khuyên của nhánh tt6", () => {
    const { result } = lop7({ tt6: /Thường xuyên/ });
    expect(kqCo(result).hoTro).toBe(true);
    const t = tamLy(result)!;
    expect(t).toBeDefined();
    expect(t.nhan).toBe("Nên gặp chuyên gia");
    expect(t.dong.map((d) => d.t).join(" | ")).toContain("Buồn, lo hoặc cáu kỉnh thường xuyên");
  });

  it("PHQ-2 cao (p1, p2 «Gần như mỗi ngày»), tt6 «Không» ⇒ hoTro = true (nhánh PHQ vẫn kích hoạt)", () => {
    const { result } = lop7({ p1: /Gần như mỗi ngày/, p2: /Gần như mỗi ngày/ });
    expect(kqCo(result).hoTro).toBe(true);
    expect(tamLy(result)!.nhan).toBe("Nên gặp chuyên gia");
  });

  it("cả hai nhánh nhẹ ⇒ không mời hỗ trợ (không báo động thừa)", () => {
    const { result } = lop7({});
    expect(kqCo(result).hoTro).toBe(false);
    expect(tamLy(result)!.nhan).not.toBe("Nên gặp chuyên gia");
  });

  it("tt6 «Đôi khi», PHQ nhẹ ⇒ thẻ «Nên chú ý» (lấy mức nặng hơn), chưa mời hỗ trợ", () => {
    const { result } = lop7({ tt6: /Đôi khi/ });
    expect(kqCo(result).hoTro).toBe(false);
    expect(tamLy(result)!.nhan).toBe("Nên chú ý");
  });
});

describe("[KT-08] đợt 2 · ô «Nhóm tuổi» của form «Thêm người» nói theo trạng thái", () => {
  const moForm = (r: Vm, vt: string, lop: string, ns = "") => {
    act(() => r.current.moThem());
    act(() => r.current.tOn.vt({ target: { value: vt } }));
    act(() => r.current.tOn.lop({ target: { value: lop } }));
    if (ns) act(() => r.current.tOn.ns({ target: { value: ns } }));
  };
  it("chưa chọn gì ⇒ câu cũ «tự xác định theo ngày sinh»", () => {
    const { result } = dungVm();
    act(() => result.current.moThem());
    act(() => result.current.tOn.lop({ target: { value: "" } }));
    expect(result.current.themNhom).toBe("Nhóm tuổi tự xác định theo ngày sinh");
  });
  it("đã chọn lớp mà khoảng CHẮC (lớp 3) ⇒ nhóm suy ra + «(ước tính theo lớp)», không còn «tự xác định theo ngày sinh»", () => {
    const { result } = dungVm();
    moForm(result, "Con", "3");
    expect(result.current.themNhom).toBe("Nhóm: 6–11 tuổi (ước tính theo lớp)");
  });
  it("khoảng vắt biên (lớp 7 và lớp 1) ⇒ nói CHƯA xác định, mời nhập ngày sinh", () => {
    const { result } = dungVm();
    moForm(result, "Con", "7");
    expect(result.current.themNhom).toBe("Chưa xác định nhóm tuổi theo lớp — nhập ngày sinh để chính xác");
    act(() => result.current.tOn.lop({ target: { value: "1" } }));
    expect(result.current.themNhom).toContain("Chưa xác định nhóm tuổi theo lớp");
  });
  it("có ngày sinh ⇒ như cũ (nhóm thật, không nhắc «ước tính»), dù lớp còn chọn", () => {
    const { result } = dungVm();
    moForm(result, "Con", "7", "2014-03-10");
    expect(result.current.themNhom).toBe("Nhóm: 12–17 tuổi");
  });
  it("vai trò khác «Con» có lớp cũ trong form ⇒ không nói theo lớp", () => {
    const { result } = dungVm();
    moForm(result, "Mẹ", "3");
    expect(result.current.themNhom).toBe("Nhóm tuổi tự xác định theo ngày sinh");
  });
});

describe("[KT-09] đợt 2 · nit PHQ + tt6: một thẻ nhất quán, tóm tắt nhắc tt6", () => {
  const lop7 = (chon: Record<string, RegExp>) => {
    const { result } = dungVm();
    them(result, "Bé Di", "7");
    lamLuot(result, chon);
    return result;
  };
  const tamLy = (r: Vm) => kqCo(r).the.find((t) => /tinh thần/i.test(t.ten))!;
  it("PHQ báo khoảng cách + tt6 «Không» ⇒ KHÔNG còn câu «Không thấy dấu hiệu buồn, lo kéo dài» đứng cạnh câu cần đánh giá thêm", () => {
    const r = lop7({ p1: /Gần như mỗi ngày/, p2: /Gần như mỗi ngày/, tt6: /^Không$/ });
    const noi = tamLy(r).dong.map((d) => d.t).join(" | ");
    expect(noi).toContain("nên được đánh giá thêm");
    expect(noi).not.toContain("Không thấy dấu hiệu buồn");
  });
  it("dòng tóm tắt nhắc câu tt6 đã được xét (kèm đáp án) — không chỉ PHQ/GAD", () => {
    const r = lop7({ tt6: /Thường xuyên/ });
    expect(tamLy(r).soLieu).toContain("PHQ-2");
    expect(tamLy(r).soLieu).toContain("Câu cho trẻ (buồn, lo kéo dài): Thường xuyên");
  });
  it("lớp CHẮC (lớp 5, chỉ nhánh tt6 hoặc PHQ, không gộp) ⇒ tóm tắt không có «Câu cho trẻ»", () => {
    const { result } = dungVm();
    them(result, "Bé Na", "5");
    lamLuot(result);
    for (const t of kqCo(result).the) expect(t.soLieu).not.toContain("Câu cho trẻ");
  });
});

describe("[KT-10] đợt 2 · thông báo «Nhóm tuổi đã đổi…» sống qua tải lại trong tab", () => {
  const taoCaDoiNhom = () => {
    const { result, unmount } = dungVm();
    them(result, "Bé Di", "7");
    lamLuot(result);
    act(() => kqCo(result).doiNs({ target: { value: "2014-03-10" } }));
    act(() => kqCo(result).luuNs());
    expect(kqCo(result).nhomDoi).toBe(true);
    unmount();
  };
  it("tải lại (hook mới, cùng tab) ⇒ thông báo vẫn còn; «Đã hiểu» ⇒ tắt và không quay lại ở lần tải sau", () => {
    taoCaDoiNhom();
    const sau = dungVm();
    expect(kqCo(sau.result).nhomDoi).toBe(true);
    act(() => kqCo(sau.result).dongNhomDoi());
    expect(kqCo(sau.result).nhomDoi).toBe(false);
    sau.unmount();
    expect(kqCo(dungVm().result).nhomDoi).toBe(false);
  });
  it("«Thăm dò lần mới» tắt thông báo", () => {
    taoCaDoiNhom();
    const sau = dungVm();
    expect(kqCo(sau.result).nhomDoi).toBe(true);
    act(() => kqCo(sau.result).lamLai());
    expect(window.sessionStorage.getItem("sata.suc-khoe.nhom-doi.v1")).toBeNull();
  });
  it("chỉ lưu MÃ người trong tab (không tên, không ngày sinh)", () => {
    taoCaDoiNhom();
    const v = window.sessionStorage.getItem("sata.suc-khoe.nhom-doi.v1")!;
    expect(v).not.toMatch(/Di|2014/);
  });
});
