// @vitest-environment jsdom
/**
 * [BE-*] «Bé đang chọn» dùng chung DISC · Sức khỏe · Tủ sách (FA2 W-BE).
 * Đồng hồ được TIÊM (tham số `now`/`homNay`), không đọc giờ thật. Không có mạng, không PII.
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { batGiuLau, hanGiuLau, KHOA_GIU_LAU, tatGiuLau, xoaGiuLau } from "@/components/public/suc-khoe/kho-bai-do";
import { boBanGiuLau, docBe, ghiBe, homNayVN, KHOA_BE_MAY, KHOA_BE_TAB, laNgayHopLe, lopHienThi, lopTuNgaySinh, ngaySinhUocTinhTuLop, nhanBeSangMay, tuoiUocTinhTuLop, xoaBe } from "./be-dang-chon";

const T0 = Date.parse("2026-12-03T03:00:00Z");
const HOM_NAY = "2026-12-03";

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("[BE-01] lopTuNgaySinh — năm học đổi ngày 01/09, lớp = năm học − năm sinh − 5", () => {
  it("ca nghiệm thu của Owner: bé 10 tuổi (sinh 2016) hôm nay 03/12/2026 ⇒ lớp 5", () => {
    expect(lopTuNgaySinh("2016-05-20", HOM_NAY)).toBe(5);
    expect(tuoiUocTinhTuLop(5)).toBe(10);
  });
  it("bé sinh THÁNG 10 vẫn theo NĂM sinh: 15/10/2018, hôm nay 03/12/2026 ⇒ lớp 3 (không phải lớp 2)", () => {
    expect(lopTuNgaySinh("2018-10-15", HOM_NAY)).toBe(3);
  });
  it("quanh mốc 01/09: 31/08 còn năm học trước, 01/09 sang năm học mới", () => {
    expect(lopTuNgaySinh("2016-05-20", "2026-08-31")).toBe(4);
    expect(lopTuNgaySinh("2016-05-20", "2026-09-01")).toBe(5);
    expect(lopTuNgaySinh("2016-05-20", "2027-01-15")).toBe(5);
    expect(lopTuNgaySinh("2016-05-20", "2027-08-31")).toBe(5);
    expect(lopTuNgaySinh("2016-05-20", "2027-09-01")).toBe(6);
  });
  it("ngoài 1..12 ⇒ undefined (không kẹp thành lớp giả)", () => {
    expect(lopTuNgaySinh("2020-03-01", HOM_NAY)).toBe(1);
    expect(lopTuNgaySinh("2021-03-01", HOM_NAY)).toBeUndefined(); // mầm non
    expect(lopTuNgaySinh("2009-03-01", HOM_NAY)).toBe(12);
    expect(lopTuNgaySinh("2008-03-01", HOM_NAY)).toBeUndefined(); // đã qua lớp 12
  });
  it("ngày sinh ở tương lai, quá xa, hoặc không có thật ⇒ undefined", () => {
    expect(lopTuNgaySinh("2026-12-04", HOM_NAY)).toBeUndefined();
    expect(lopTuNgaySinh("2030-01-01", HOM_NAY)).toBeUndefined();
    expect(lopTuNgaySinh("1850-01-01", HOM_NAY)).toBeUndefined();
    expect(lopTuNgaySinh("1900-01-01", HOM_NAY)).toBeUndefined();
    expect(lopTuNgaySinh("2016-02-31", HOM_NAY)).toBeUndefined();
    expect(lopTuNgaySinh("2016-13-01", HOM_NAY)).toBeUndefined();
    expect(lopTuNgaySinh("abc", HOM_NAY)).toBeUndefined();
    expect(lopTuNgaySinh("2016-05-20", "không phải ngày")).toBeUndefined();
  });
  it("tuoiUocTinhTuLop chỉ nhận lớp 1..12", () => {
    expect(tuoiUocTinhTuLop(1)).toBe(6);
    expect(tuoiUocTinhTuLop(12)).toBe(17);
    for (const x of [0, 13, -1, 2.5, Number.NaN]) expect(tuoiUocTinhTuLop(x)).toBeUndefined();
  });
  it("laNgayHopLe: năm nhuận", () => {
    expect(laNgayHopLe("2024-02-29")).toBe(true);
    expect(laNgayHopLe("2026-02-29")).toBe(false);
    expect(homNayVN(Date.parse("2026-12-03T18:00:00Z"))).toBe("2026-12-04"); // 01:00 sáng giờ VN hôm sau
  });
});

describe("[BE-02] ghi / đọc / gộp", () => {
  it("round-trip trong tab; không ghi gì vào localStorage khi chưa đồng ý giữ lâu", () => {
    expect(docBe(T0)).toBeNull();
    ghiBe({ lop: 5, nguon: "disc" }, T0);
    expect(docBe(T0)).toEqual({ v: 1, lop: 5, nguon: "disc", luc: T0 });
    expect(window.sessionStorage.getItem(KHOA_BE_TAB)).not.toBeNull();
    expect(window.localStorage.length).toBe(0);
  });
  it("GỘP: công cụ sau không xoá trường công cụ trước ghi; `undefined` không xoá, `null` mới xoá", () => {
    ghiBe({ lop: 5, nguon: "disc" }, T0);
    ghiBe({ ns: "2016-05-20", nguon: "suc-khoe" }, T0 + 1);
    expect(docBe(T0 + 2)).toEqual({ v: 1, lop: 5, ns: "2016-05-20", nguon: "suc-khoe", luc: T0 + 1 });
    ghiBe({ lop: undefined, nguon: "tu-sach" }, T0 + 3);
    expect(docBe(T0 + 4)).toMatchObject({ lop: 5, ns: "2016-05-20", nguon: "tu-sach" });
    ghiBe({ ns: null, nguon: "suc-khoe" }, T0 + 5);
    expect(docBe(T0 + 6)).toEqual({ v: 1, lop: 5, nguon: "suc-khoe", luc: T0 + 5 });
    ghiBe({ lop: null, nguon: "disc" }, T0 + 7); // hết trường ⇒ xoá hẳn
    expect(docBe(T0 + 8)).toBeNull();
    expect(window.sessionStorage.getItem(KHOA_BE_TAB)).toBeNull();
  });
  it("giá trị không hợp lệ bị bỏ, không ghi lớp 0/13/5.5/'5' và không ghi ngày giả", () => {
    for (const lop of [0, 13, 99, -3, 5.5, Number.NaN, "5" as unknown as number]) {
      expect(ghiBe({ lop, nguon: "tu-sach" }, T0)).toBeNull();
    }
    expect(ghiBe({ ns: "2016-02-31", nguon: "suc-khoe" }, T0)).toBeNull();
    expect(ghiBe({ ns: "hôm qua", nguon: "suc-khoe" }, T0)).toBeNull();
    expect(window.sessionStorage.getItem(KHOA_BE_TAB)).toBeNull();
  });
  it("lệch lớp ⇒ trường cũ bị bỏ, trường vừa ghi thắng (hai bé khác nhau)", () => {
    ghiBe({ ns: "2016-05-20", lop: 5, nguon: "suc-khoe" }, T0); // lớp 5 khớp ngày sinh
    expect(docBe(T0)).toMatchObject({ lop: 5, ns: "2016-05-20" });
    ghiBe({ lop: 6, nguon: "tu-sach" }, T0 + 1); // lệch 1 lớp: vẫn coi là một bé
    expect(docBe(T0 + 2)).toMatchObject({ lop: 6, ns: "2016-05-20" });
    ghiBe({ lop: 9, nguon: "disc" }, T0 + 3); // lệch 4 lớp: bé khác ⇒ bỏ ngày sinh cũ
    expect(docBe(T0 + 4)).toEqual({ v: 1, lop: 9, nguon: "disc", luc: T0 + 3 });
    ghiBe({ ns: "2016-05-20", nguon: "suc-khoe" }, T0 + 5); // ngày sinh mới lệch lớp 9 ⇒ bỏ lớp cũ
    expect(docBe(T0 + 6)).toEqual({ v: 1, ns: "2016-05-20", nguon: "suc-khoe", luc: T0 + 5 });
  });
  it("xoaBe xoá sạch", () => {
    ghiBe({ lop: 5, nguon: "disc" }, T0);
    xoaBe();
    expect(docBe(T0)).toBeNull();
  });
});

describe("[BE-03] dữ liệu hỏng / storage bị chặn ⇒ im lặng", () => {
  const dat = (v: string) => window.sessionStorage.setItem(KHOA_BE_TAB, v);
  it("JSON hỏng, sai hình dạng, sai nguồn, lớp ngoài 1..12 ⇒ không nổ; trường xấu bị lọc", () => {
    dat("{không phải json");
    expect(docBe(T0)).toBeNull();
    dat("[1,2,3]");
    expect(docBe(T0)).toBeNull();
    dat("null");
    expect(docBe(T0)).toBeNull();
    dat(JSON.stringify({ v: 2, lop: 5, nguon: "disc", luc: 1 }));
    expect(docBe(T0)).toBeNull();
    dat(JSON.stringify({ v: 1, lop: 5, nguon: "lạ", luc: 1 }));
    expect(docBe(T0)).toBeNull();
    dat(JSON.stringify({ v: 1, lop: 99, nguon: "disc", luc: 1 }));
    expect(docBe(T0)).toBeNull();
    dat(JSON.stringify({ v: 1, lop: 99, ns: "2016-05-20", nguon: "disc", luc: 1 }));
    expect(docBe(T0)).toEqual({ v: 1, ns: "2016-05-20", nguon: "disc", luc: 1 });
    dat(JSON.stringify({ v: 1, lop: 5, ten: "Nguyễn Văn A", sdt: "0900000000", nguon: "disc", luc: 1 }));
    expect(docBe(T0)).toEqual({ v: 1, lop: 5, nguon: "disc", luc: 1 }); // trường lạ (PII) không được mang đi tiếp
  });
  it("sessionStorage NÉM khi truy cập ⇒ docBe = null, ghiBe không nổ", () => {
    vi.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
      throw new DOMException("bị chặn", "SecurityError");
    });
    expect(docBe(T0)).toBeNull();
    expect(() => ghiBe({ lop: 5, nguon: "disc" }, T0)).not.toThrow();
    expect(() => xoaBe()).not.toThrow();
  });
  it("setItem NÉM (đầy bộ nhớ) ⇒ không nổ", () => {
    const day = {
      getItem: () => null,
      removeItem: () => undefined,
      setItem: () => {
        throw new DOMException("đầy", "QuotaExceededError");
      },
    } as unknown as Storage;
    vi.spyOn(window, "sessionStorage", "get").mockReturnValue(day);
    vi.spyOn(window, "localStorage", "get").mockReturnValue(day);
    expect(() => ghiBe({ lop: 5, nguon: "disc" }, T0)).not.toThrow();
    expect(docBe(T0)).toBeNull();
  });
  it("chạy ở máy chủ (không có window) ⇒ không nổ", () => {
    vi.stubGlobal("window", undefined);
    expect(docBe(T0)).toBeNull();
    expect(() => ghiBe({ lop: 5, nguon: "disc" }, T0)).not.toThrow();
  });
});

describe("[BE-04] chỉ nhân sang localStorage khi khách ĐÃ đồng ý giữ lâu (cơ chế OD-07 của Sức khỏe)", () => {
  it("chưa đồng ý ⇒ KHÔNG có gì trong localStorage; tab mới (tab trống) không thấy bé", () => {
    ghiBe({ lop: 5, nguon: "disc" }, T0);
    expect(window.localStorage.getItem(KHOA_BE_MAY)).toBeNull();
    window.sessionStorage.clear(); // = mở tab khác
    expect(docBe(T0)).toBeNull();
  });
  it("đã đồng ý ⇒ có bản trên máy cùng hạn; tab mới đọc được; đổi sau đó vẫn cập nhật bản trên máy", () => {
    const den = batGiuLau(T0)!;
    ghiBe({ lop: 5, nguon: "disc" }, T0 + 1);
    expect(JSON.parse(window.localStorage.getItem(KHOA_BE_MAY)!)).toMatchObject({ v: 1, den, be: { lop: 5 } });
    window.sessionStorage.clear();
    expect(docBe(T0 + 2)).toMatchObject({ lop: 5 });
    ghiBe({ lop: 6, nguon: "tu-sach" }, T0 + 3);
    window.sessionStorage.clear();
    expect(docBe(T0 + 4)).toMatchObject({ lop: 6 });
  });
  it("nhanBeSangMay: tích «giữ lâu» SAU khi đã chọn bé ⇒ bản trong tab được nhân sang máy", () => {
    ghiBe({ lop: 5, nguon: "disc" }, T0);
    expect(window.localStorage.getItem(KHOA_BE_MAY)).toBeNull();
    batGiuLau(T0 + 1);
    nhanBeSangMay(T0 + 2);
    window.sessionStorage.clear();
    expect(docBe(T0 + 3)).toMatchObject({ lop: 5 });
  });
  it("bỏ tích (tatGiuLau + boBanGiuLau) ⇒ bản trên máy mất; bản trong tab còn", () => {
    batGiuLau(T0);
    ghiBe({ lop: 5, nguon: "disc" }, T0 + 1);
    tatGiuLau(T0 + 2);
    boBanGiuLau();
    expect(window.localStorage.getItem(KHOA_BE_MAY)).toBeNull();
    expect(docBe(T0 + 3)).toMatchObject({ lop: 5 });
    window.sessionStorage.clear();
    expect(docBe(T0 + 4)).toBeNull();
  });
  it("mất đồng ý mà chưa ai xoá bản (xoaGiuLau trực tiếp, hoặc hết hạn) ⇒ đọc lên là bị xoá, KHÔNG trả ngày sinh cũ", () => {
    batGiuLau(T0);
    ghiBe({ ns: "2016-05-20", lop: 5, nguon: "suc-khoe" }, T0 + 1);
    xoaGiuLau();
    window.sessionStorage.clear();
    expect(docBe(T0 + 2)).toBeNull();
    expect(window.localStorage.getItem(KHOA_BE_MAY)).toBeNull();

    const den = batGiuLau(T0)!;
    ghiBe({ lop: 5, nguon: "disc" }, T0 + 1);
    window.sessionStorage.clear();
    expect(docBe(den + 1)).toBeNull(); // quá hạn
    expect(window.localStorage.getItem(KHOA_BE_MAY)).toBeNull();
  });
  it("bản trên máy hỏng ⇒ bị xoá, không nổ", () => {
    batGiuLau(T0);
    window.localStorage.setItem(KHOA_BE_MAY, "{hỏng");
    expect(docBe(T0 + 1)).toBeNull();
    expect(window.localStorage.getItem(KHOA_BE_MAY)).toBeNull();
    expect(hanGiuLau(T0 + 1)).not.toBeNull(); // không làm hỏng lựa chọn giữ lâu của Sức khỏe
    expect(window.localStorage.getItem(KHOA_GIU_LAU)).not.toBeNull();
  });
  it("khoá của «bé đang chọn» KHÔNG nằm trong bản giữ lâu của Sức khỏe (không đụng donKhoaCu/KHOA_BAI)", () => {
    batGiuLau(T0);
    ghiBe({ lop: 5, nguon: "disc" }, T0 + 1);
    expect(window.localStorage.getItem(KHOA_GIU_LAU)).not.toContain("be-dang-chon");
  });
});

describe("[BE-05] lopHienThi — nhãn «ước tính»", () => {
  it("lớp ba mẹ tự chọn ⇒ không ước tính; lớp suy từ ngày sinh (cờ uocTinh) hoặc chỉ có ngày sinh ⇒ ước tính", () => {
    expect(lopHienThi({ v: 1, lop: 5, nguon: "disc", luc: 1 }, HOM_NAY)).toEqual({ lop: 5, uocTinh: false });
    expect(lopHienThi({ v: 1, lop: 5, nguon: "tu-sach", luc: 1 }, HOM_NAY)).toEqual({ lop: 5, uocTinh: false });
    expect(lopHienThi({ v: 1, lop: 5, uocTinh: true, nguon: "suc-khoe", luc: 1 }, HOM_NAY)).toEqual({ lop: 5, uocTinh: true });
    expect(lopHienThi({ v: 1, ns: "2016-05-20", nguon: "suc-khoe", luc: 1 }, HOM_NAY)).toEqual({ lop: 5, uocTinh: true });
    expect(lopHienThi({ v: 1, ns: "2021-05-20", nguon: "suc-khoe", luc: 1 }, HOM_NAY)).toBeUndefined();
    expect(lopHienThi(null, HOM_NAY)).toBeUndefined();
  });
  it("cờ ước tính: Sức khỏe ghi lớp suy từ ngày sinh ⇒ có cờ; ba mẹ chọn lớp ở công cụ khác ⇒ cờ mất; xoá lớp ⇒ cờ mất", () => {
    ghiBe({ lop: 5, lopUocTinh: true, nguon: "suc-khoe" }, T0);
    expect(docBe(T0)).toMatchObject({ lop: 5, uocTinh: true });
    ghiBe({ ns: null, nguon: "disc" }, T0 + 1); // không đụng lớp ⇒ cờ còn
    expect(docBe(T0 + 2)).toMatchObject({ lop: 5, uocTinh: true });
    ghiBe({ lop: 5, nguon: "tu-sach" }, T0 + 3); // ba mẹ chọn tay cùng lớp ⇒ hết «ước tính»
    expect(docBe(T0 + 4)?.uocTinh).toBeUndefined();
    ghiBe({ lop: 6, lopUocTinh: true, nguon: "suc-khoe" }, T0 + 5);
    ghiBe({ lop: null, nguon: "disc" }, T0 + 6);
    expect(docBe(T0 + 7)).toBeNull();
  });
  it("cờ uocTinh không có lớp thì bị bỏ khi đọc; giá trị khác `true` không được tin", () => {
    window.sessionStorage.setItem(KHOA_BE_TAB, JSON.stringify({ v: 1, ns: "2016-05-20", uocTinh: true, nguon: "disc", luc: 1 }));
    expect(docBe(T0)?.uocTinh).toBeUndefined();
    window.sessionStorage.setItem(KHOA_BE_TAB, JSON.stringify({ v: 1, lop: 5, uocTinh: "co", nguon: "disc", luc: 1 }));
    expect(docBe(T0)?.uocTinh).toBeUndefined();
  });
  it("KHÔNG BAO GIỜ ghi giả `ns` từ lớp", () => {
    ghiBe({ lop: 5, nguon: "disc" }, T0);
    ghiBe({ lop: 6, nguon: "tu-sach" }, T0 + 1);
    expect(docBe(T0 + 2)?.ns).toBeUndefined();
  });
});

describe("[BE-05b] ngaySinhUocTinhTuLop — ngày sinh nội bộ khi chỉ có lớp", () => {
  it("lớp 5, hôm nay 03/12/2026 ⇒ 01/09/2016 (≈ 10,25 tuổi); suy ngược đúng lớp", () => {
    expect(ngaySinhUocTinhTuLop(5, HOM_NAY)).toBe("2016-09-01");
    expect(lopTuNgaySinh(ngaySinhUocTinhTuLop(5, HOM_NAY)!, HOM_NAY)).toBe(5);
  });
  it("đổi năm học vào 01/09; mọi lớp 1..12 và mọi ngày trong năm học đều suy ngược đúng", () => {
    expect(ngaySinhUocTinhTuLop(5, "2026-08-31")).toBe("2015-09-01");
    expect(ngaySinhUocTinhTuLop(5, "2026-09-01")).toBe("2016-09-01");
    for (let lop = 1; lop <= 12; lop++) {
      for (const hn of ["2026-09-01", "2026-12-31", "2027-03-01", "2027-08-31"]) {
        const ns = ngaySinhUocTinhTuLop(lop, hn)!;
        expect(lopTuNgaySinh(ns, hn)).toBe(lop);
        expect(ns <= hn).toBe(true); // không bao giờ ở tương lai
      }
    }
  });
  it("lớp ngoài 1..12 hoặc ngày hôm nay hỏng ⇒ undefined", () => {
    for (const l of [0, 13, 2.5]) expect(ngaySinhUocTinhTuLop(l, HOM_NAY)).toBeUndefined();
    expect(ngaySinhUocTinhTuLop(5, "hôm nay")).toBeUndefined();
  });
});

describe("[BE-06] không mạng, không log, không PII", () => {
  it("ghi + đọc + xoá không gọi fetch / sendBeacon / log", () => {
    const f = vi.fn();
    const b = vi.fn();
    vi.stubGlobal("fetch", f);
    Object.defineProperty(window.navigator, "sendBeacon", { value: b, configurable: true });
    const log = [vi.spyOn(console, "log"), vi.spyOn(console, "info"), vi.spyOn(console, "warn"), vi.spyOn(console, "error"), vi.spyOn(console, "debug")];
    batGiuLau(T0);
    ghiBe({ lop: 5, ns: "2016-05-20", nguon: "suc-khoe" }, T0 + 1);
    docBe(T0 + 2);
    nhanBeSangMay(T0 + 3);
    xoaBe();
    expect(f).not.toHaveBeenCalled();
    expect(b).not.toHaveBeenCalled();
    for (const l of log) expect(l).not.toHaveBeenCalled();
  });
  it("mã nguồn module không chứa fetch / sendBeacon / XMLHttpRequest / console / WebSocket", () => {
    const ma = readFileSync("lib/goc-gia-dinh/be-dang-chon.ts", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(ma).not.toMatch(/\bfetch\s*\(|sendBeacon|XMLHttpRequest|\bconsole\.|WebSocket|EventSource/);
  });
  it("bản ghi chỉ có các khoá cho phép (không tên/SĐT/email)", () => {
    ghiBe({ lop: 5, ns: "2016-05-20", nguon: "suc-khoe" }, T0);
    expect(Object.keys(JSON.parse(window.sessionStorage.getItem(KHOA_BE_TAB)!)).sort()).toEqual(["lop", "luc", "nguon", "ns", "v"]);
  });
});

describe("[BE-07] nguồn `ho-so` (FA2 W-HS) — lớp từ hồ sơ gia đình", () => {
  it("ghi + đọc lại được, chuẩn hoá giữ nguồn `ho-so`", () => {
    const be = ghiBe({ lop: 10, nguon: "ho-so" }, T0, HOM_NAY);
    expect(be).toMatchObject({ v: 1, lop: 10, nguon: "ho-so", luc: T0 });
    expect(docBe(T0)).toEqual(be);
  });
  it("lopHienThi coi như ba mẹ tự chọn: KHÔNG «ước tính»", () => {
    expect(lopHienThi({ v: 1, lop: 10, nguon: "ho-so", luc: 1 }, HOM_NAY)).toEqual({ lop: 10, uocTinh: false });
  });
  it("nguồn lạ vẫn bị loại (không nới danh sách nguồn)", () => {
    window.sessionStorage.setItem(KHOA_BE_TAB, JSON.stringify({ v: 1, lop: 4, nguon: "ho-so-gia", luc: T0 }));
    expect(docBe(T0)).toBeNull();
  });
  it("công cụ ghi sau thay lớp của hồ sơ (lựa chọn trực tiếp thắng), nguồn đổi theo", () => {
    ghiBe({ lop: 10, nguon: "ho-so" }, T0, HOM_NAY);
    const be = ghiBe({ lop: 3, nguon: "disc" }, T0 + 1, HOM_NAY);
    expect(be).toMatchObject({ lop: 3, nguon: "disc" });
  });
});
