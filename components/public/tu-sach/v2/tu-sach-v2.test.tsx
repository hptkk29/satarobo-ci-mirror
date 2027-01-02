// @vitest-environment jsdom
/**
 * [GGD-TS-*] Tủ sách V2.
 *   [GGD-TS-01] mở trang là màn đầu, chưa dựng game; Thư viện rút gọn 6 ebook, mở được đủ 20; màn = view theo hash, Back và mở thẳng chạy được
 *   [GGD-TS-02] ô tìm bỏ dấu dùng chung ebook + SGK; số khớp trọn («1» không ra lớp 10–12)
 *   [GGD-TS-03] SGK là liên kết NXBGD thẻ mới, rel noopener noreferrer, không mở hộp xin SĐT; đo `external_book_open` KHÔNG kèm tên sách
 *   [GGD-TS-04] hotfix 02/12: đọc thử ebook giữ nguyên; KHÔNG còn nút «Tải PDF» ở bất kỳ màn nào
 *   [GGD-TS-05] chơi màn 1 bằng nút bấm / bàn phím ⇒ thắng, nhớ tiến độ, đo game_start/game_complete
 *   [GGD-TS-06] lời mời quà: có bộ quà thì hiện MỘT khối ở khu khám phá; không có thì không
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { SGK } from "@/lib/tu-sach/sgk";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { CAU_DO_MAU } from "@/lib/goc-gia-dinh/tro-choi/cau-do-mau";
import { MAN_CHOI } from "@/lib/goc-gia-dinh/tro-choi/man";
import { timSach } from "../tim";
import { CungCapTaiKhoan } from "@/components/public/goc-gia-dinh/tai-khoan-context";
import type { TaiKhoanTrang } from "@/lib/goc-gia-dinh/tai-khoan-trang";
import { EBOOKS } from "@/lib/tu-sach/ebook";
import { datAnLoiMoi } from "@/components/public/suc-khoe/an-loi-moi";
import { REVIEW_SACH } from "@/lib/tu-sach/review";
import { laySachDaChon } from "@/lib/tu-sach/sach-dang-chon";
import { tomTatCauDo } from "./the-cau-do";
import { TuSachV2 } from "./tu-sach-v2";
import { CongThongTinProvider } from "@/components/public/cong-thong-tin/hop-de-lai-thong-tin";
import { useTuSachVm } from "../vm";
import { CAU_HINH_CONG_TU_SACH } from "../tu-sach-trang";
import type { ReactNode } from "react";
import { datDongYPhanTich } from "../../../../tests/_helpers/dong-y-phan-tich";

// Sự kiện chỉ được ghi khi khách đã đồng ý cookie phân tích.
beforeEach(() => datDongYPhanTich());

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({
  KhoiNhanQua: ({ nguCanh }: { nguCanh: string }) => <div data-testid="khoi-nhan-qua">{nguCanh}</div>,
}));

// Owner 05/12: lời giới thiệu bộ quà đang TẠM ẨN (mặc định); ca đối chứng dương bật lại.
const anQua = vi.hoisted(() => ({ an: true }));
vi.mock("@/lib/goc-gia-dinh/an-loi-hua-qua", () => ({ get AN_LOI_HUA_QUA() { return anQua.an; } }));

const BO_QUA: BoQua = { nguon: "tu-sach", ten: "x", moTa: "x", phienBan: "1", mon: [{ id: "a-b", ten: "a", moTa: "a", loai: "in", quyMo: "1", bat: true }] };
let gtag: ReturnType<typeof vi.fn>;
const suKien = (ten: string) => gtag.mock.calls.filter((c) => c[1] === ten).map((c) => c[2]);

beforeEach(() => {
  gtag = vi.fn();
  (window as unknown as { gtag: unknown }).gtag = gtag;
  window.localStorage.clear();
  window.sessionStorage.clear(); // «bé đang chọn» (FA2 W-BE) nằm ở sessionStorage: không để lớp của ca trước chảy sang ca sau.
  window.history.replaceState(null, "", "/tu-sach");
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ ok: true, thanhPho: [], macDinh: "", phuong: [] }) }) as Response));
});
afterEach(() => {
  cleanup();
  anQua.an = true;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Ngữ cảnh các khối nhận trên màn: khách thấy nút Google (30/12/2026), không phiếu số điện thoại. */
const khoiNhan = () => screen.queryAllByTestId("tsv-nhan-google").map((e) => e.getAttribute("data-ngu-canh"));
const dung = (boQua: BoQua | null = null) => render(<TuSachV2 daMoKhoa={false} boQua={boQua} />);
const thanhPhu = () => screen.getByRole("navigation", { name: "Khu trong Tủ sách" });
const lienKhu = (ten: "Thư viện sách" | "Kho khám phá") => within(thanhPhu()).getByRole("link", { name: ten });
/** Màn giới thiệu không có thanh khu (29/12/2026): từ đó vào bằng địa chỉ `#…`, như liên kết đã phát ra. */
const den = (hash: string, ten: "Thư viện sách" | "Kho khám phá") => {
  if (screen.queryByRole("navigation", { name: "Khu trong Tủ sách" })) return void fireEvent.click(lienKhu(ten));
  window.history.replaceState(null, "", `/tu-sach${hash}`);
  act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
};
const moThuVien = () => den("#thu-vien", "Thư viện sách");
const moKhamPha = () => den("#kham-pha", "Kho khám phá");
/** Kho khám phá → nút vào bàn chơi ở khối «trò chơi nổi bật». */
const moChoi = () => {
  moKhamPha();
  fireEvent.click(within(screen.getByRole("region", { name: "Đưa Robot về trạm năng lượng" })).getByRole("button", { name: /^Chơi (thử ngay|tiếp màn)/ }));
};
const dangO = (ten: "Thư viện sách" | "Kho khám phá") => lienKhu(ten).getAttribute("aria-current") === "true";
/** Bấm một liên kết `#…` trong trang (thẻ sách, thẻ ebook). */
const moTheDau = (loai: "sach" | "ebook") => fireEvent.click(document.querySelector(`#tsv-khu-thu-vien a.tsv-the[href^="#${loai}-"]`)!);
const theThuVien = (loai: "sach" | "ebook") => [...document.querySelectorAll(`#tsv-khu-thu-vien a.tsv-the[href^="#${loai}-"]`)];
const tim = (v: string) => fireEvent.change(screen.getByRole("searchbox"), { target: { value: v } });

describe("[GGD-TS-01] các màn", () => {
  it("mở trang: màn đầu, chưa dựng game, chưa có Thư viện; Thư viện 12 ebook rồi mở đủ 20; không còn lời hứa «vở bài tập» / «bộ sách»", () => {
    dung();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Tủ sách gia đình SataRobo");
    expect(screen.queryByTestId("tro-choi-robot")).toBeNull();
    expect(theThuVien("ebook")).toHaveLength(0);
    expect(document.body.textContent).not.toMatch(/vở bài tập|cả ba bộ sách|Kết nối tri thức|Cánh diều/i);
    moThuVien();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Thư viện sách");
    expect(theThuVien("ebook")).toHaveLength(12);
    fireEvent.click(screen.getByRole("button", { name: /^Xem thêm 8 cuốn/ }));
    expect(theThuVien("ebook")).toHaveLength(20);
    expect(document.body.textContent).not.toMatch(/vở bài tập/i);
    expect(suKien("family_feature_view")).toEqual([{ feature: "tu-sach" }]);
  });
  it("Kho khám phá một bấm là vào bàn chơi; #choi, #kham-pha (địa chỉ cũ), #thu-vien mở thẳng được", () => {
    dung();
    moKhamPha();
    expect(window.location.hash).toBe("#kham-pha");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Chơi thử");
    expect(screen.queryByTestId("tro-choi-robot")).toBeNull();
    fireEvent.click(within(screen.getByRole("region", { name: "Đưa Robot về trạm năng lượng" })).getByRole("button", { name: "Chơi thử ngay" }));
    expect(screen.getByTestId("tro-choi-robot")).toBeTruthy();
    expect(window.location.hash).toBe("#choi");
    for (const [hash, h1] of [
      ["#choi", "Đưa Robot về trạm năng lượng"],
      ["#kham-pha", "Chơi thử,"],
      ["#tro-choi", "Đưa Robot về trạm năng lượng"],
      ["#cach-choi", "Cách chơi"],
      ["#chon-man", "Chọn màn"],
      ["#cau-do-3", "Câu đố 3 / 4"],
    ] as const) {
      cleanup();
      window.history.replaceState(null, "", `/tu-sach${hash}`);
      dung();
      expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(h1);
      expect(dangO("Kho khám phá")).toBe(true);
    }
    cleanup();
    window.history.replaceState(null, "", "/tu-sach#thu-vien");
    dung();
    expect(dangO("Thư viện sách")).toBe(true);
  });
  it("mỗi lần đổi màn thêm MỘT mục lịch sử; Back (popstate) trả đúng màn trước", () => {
    window.history.replaceState(null, "", "/tu-sach#kham-pha");
    dung();
    const day = vi.spyOn(window.history, "pushState");
    moThuVien();
    moThuVien();
    expect(day).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe("#thu-vien");
    // jsdom không chạy lịch sử đồng bộ: mô phỏng đúng thứ trình duyệt làm khi bấm Back — đổi địa chỉ rồi bắn popstate.
    window.history.replaceState(null, "", "/tu-sach");
    act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Tủ sách gia đình SataRobo");
    day.mockRestore();
  });
});

describe("[GGD-TS-02] tìm kiếm", () => {
  it("hàm thuần: bỏ dấu, mọi từ phải khớp, số khớp trọn", () => {
    const k = timSach("toan 1");
    expect(k.sgk.length).toBeGreaterThan(0);
    expect(k.sgk.every((b) => b.lop === 1)).toBe(true);
    expect(timSach("TOÁN 3").sgk.map((b) => b.id)).toEqual(timSach("toan 3").sgk.map((b) => b.id));
    expect(timSach("gia dinh").ebook.length).toBeGreaterThan(0);
    expect(timSach("zzzzqq")).toEqual({ ebook: [], sgk: [] });
    expect(timSach("   ")).toEqual({ ebook: [], sgk: [] });
  });
  it("một ô tìm ra cả ebook lẫn SGK; đang lọc chủ đề thì tìm vẫn quét đủ ebook", () => {
    dung();
    moThuVien();
    fireEvent.click(screen.getByRole("button", { name: /^Học tập/ }));
    const ky = timSach("tu duy");
    expect(ky.ebook.length).toBeGreaterThan(0);
    tim("tu duy");
    expect(theThuVien("ebook")).toHaveLength(ky.ebook.length);
    tim("toan 3");
    expect(document.body.textContent).toContain(`${timSach("toan 3").sgk.length} sách giáo khoa khớp`);
    tim("zzzzqq");
    expect(screen.getByText(/Chưa thấy cuốn nào/)).toBeTruthy();
  });
  it("không có bộ lọc «bộ sách» (dữ liệu không có trường đó)", () => {
    dung();
    moThuVien();
    fireEvent.click(screen.getByRole("button", { name: "Sách giáo khoa" }));
    expect(screen.queryByLabelText(/bộ sách/i)).toBeNull();
  });
});

describe("[GGD-TS-03] sách giáo khoa mở ra ngoài", () => {
  const nguon = () => screen.getByRole("link", { name: /^Nguồn tham khảo/ });
  const moSgk = () => {
    moThuVien();
    fireEvent.click(screen.getByRole("button", { name: "Sách giáo khoa" }));
  };
  it("chọn lớp + môn như cũ; thẻ sang chi tiết; «Nguồn tham khảo» là liên kết phụ thật, đúng URL dữ liệu, rel an toàn", () => {
    dung();
    moSgk();
    fireEvent.click(screen.getByRole("button", { name: "Lớp 10" }));
    expect(document.body.textContent).toContain(`Lớp 10: ${SGK.filter((b) => b.lop === 10).length} cuốn sách giáo khoa`);
    fireEvent.click(within(screen.getByRole("group", { name: "Môn" })).getByRole("button", { name: "Toán" }));
    const toan = SGK.filter((b) => b.lop === 10 && b.mon === "Toán");
    expect(theThuVien("sach").map((a) => a.getAttribute("href"))).toEqual(toan.map((b) => `#sach-${b.id}`));
    expect(document.body.textContent).toMatch(/không cần số điện thoại/);
    moTheDau("sach");
    expect(window.location.hash).toBe(`#sach-${toan[0]!.id}`);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(toan[0]!.ten);
    expect(nguon().getAttribute("href")).toBe(toan[0]!.url);
    expect(nguon().getAttribute("target")).toBe("_blank");
    expect(nguon().getAttribute("rel")).toBe("noopener noreferrer");
  });
  it("MỌI liên kết ra ngoài ở MỌI màn mở thẻ mới với rel an toàn; MỌI cuốn SGK ở màn chi tiết đúng URL dữ liệu", () => {
    const thay = new Set<string>();
    const kiem = (man: string) => {
      for (const a of document.querySelectorAll("a[href], area[href]")) {
        const href = a.getAttribute("href")!;
        if (!/^(https?:)?\/\//i.test(href)) continue;
        thay.add(href);
        expect([man, href, a.getAttribute("target"), a.getAttribute("rel")]).toEqual([man, href, "_blank", "noopener noreferrer"]);
      }
    };
    const toi = (hash: string) => {
      window.history.replaceState(null, "", `/tu-sach${hash}`);
      act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
      kiem(hash || "màn đầu");
    };
    dung(BO_QUA);
    for (const h of ["", "#thu-vien", "#kham-pha", "#tro-choi", "#cach-choi", "#chon-man", "#choi", "#hoan-thanh"]) toi(h);
    for (let i = 1; i <= CAU_DO_MAU.length; i++) toi(`#cau-do-${i}`);
    for (let i = 1; i <= 20; i++) toi(`#ebook-${i}`);
    for (const b of SGK) {
      toi(`#sach-${b.id}`);
      expect(document.querySelector(`a[href="${b.url}"]`), b.id).not.toBeNull();
    }
    // Danh sách: ngăn SGK của từng lớp (bấm hết «Xem thêm») và kết quả tìm.
    toi("#thu-vien");
    fireEvent.click(screen.getByRole("button", { name: "Sách giáo khoa" }));
    for (const lop of [...new Set(SGK.map((b) => b.lop))]) {
      fireEvent.click(screen.getByRole("button", { name: `Lớp ${lop}` }));
      for (let v = 0; v < 40 && screen.queryByRole("button", { name: /^Xem thêm / }); v++) fireEvent.click(screen.getByRole("button", { name: /^Xem thêm / }));
      kiem(`ngăn SGK lớp ${lop}`);
    }
    tim("toan 3");
    kiem("kết quả tìm");
    // Đối chứng dương: bộ dò không mù — nó đã gặp đủ URL của mọi cuốn.
    expect(SGK.filter((b) => !thay.has(b.url))).toEqual([]);
  }, 120_000);
  it("«Xem thêm» đưa ra đủ mọi cuốn của lớp", () => {
    dung();
    moSgk();
    const n = SGK.filter((b) => b.lop === 3).length;
    while (screen.queryByRole("button", { name: /^Xem thêm / })) fireEvent.click(screen.getByRole("button", { name: /^Xem thêm / }));
    expect(theThuVien("sach")).toHaveLength(n);
  });
  it("đo external_book_open chỉ có `feature`; không mở hộp xin thông tin", () => {
    dung();
    moThuVien();
    tim("toan 3");
    moTheDau("sach");
    const a = nguon();
    a.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(a);
    expect(suKien("external_book_open")).toEqual([{ feature: "tu-sach" }]);
    expect(screen.queryByTestId("hop-de-lai-thong-tin")).toBeNull();
  });
  it("mở thẳng #sach-<mã> ra đúng cuốn; mã không có trong danh mục ⇒ về Thư viện", () => {
    const b = SGK[40]!;
    window.history.replaceState(null, "", `/tu-sach#sach-${b.id}`);
    dung();
    expect(nguon().getAttribute("href")).toBe(b.url);
    cleanup();
    window.history.replaceState(null, "", "/tu-sach#sach-khong-co");
    dung();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Thư viện sách");
  });
});

describe("[GGD-TS-04] đọc thử giữ nguyên, không còn nút tải", () => {
  it("trình đọc chỉ hiện khi bấm «Đọc thử»; không nút «Tải…» nào ở thẻ ebook, trình đọc, bảng các phần", () => {
    dung();
    moThuVien();
    moTheDau("ebook");
    expect(document.getElementById("trinh-doc")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: /^Đọc ebook / })[0]!);
    expect(document.getElementById("trinh-doc")).toBeTruthy();
    expect(screen.queryAllByRole("button", { name: /Tải/ })).toEqual([]);
    // Bảng «Các phần của sách» đã gỡ (Owner 18/12/2026 — đọc trọn sách).
    expect(screen.queryByRole("button", { name: "Các phần của sách" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Đóng sách" }));
    expect(document.getElementById("trinh-doc")).toBeNull();
    expect(screen.queryAllByRole("button", { name: /Tải/ })).toEqual([]);
  });
});

describe("[GGD-TS-05] chơi thử", () => {
  const nut = (ten: string) => within(screen.getByRole("group", { name: "Thêm lệnh" })).getByRole("button", { name: new RegExp(`${ten}$`) });
  const chayHet = () => {
    for (let i = 0; i < 40; i++) act(() => void vi.advanceTimersByTime(500));
  };
  it("ba lần Tiến ⇒ thắng màn 1; đo đúng một game_start + một game_complete; nhớ tiến độ", () => {
    vi.useFakeTimers();
    dung();
    moChoi();
    for (let i = 0; i < 3; i++) fireEvent.click(nut("Tiến"));
    fireEvent.click(screen.getByRole("button", { name: "▶ Chạy" }));
    chayHet();
    expect(document.body.textContent).toContain("Robot đã tới trạm năng lượng!");
    expect(suKien("game_start")).toEqual([{ feature: "tu-sach", step: 1, tool_id: "robot-nang-luong" }]);
    expect(suKien("game_complete")).toEqual([{ feature: "tu-sach", step: 1, tool_id: "robot-nang-luong" }]);
    expect(JSON.parse(window.localStorage.getItem("sr-tro-choi-robot")!)).toEqual({ xong: [1], dang: 1 });
    cleanup();
    dung();
    moChoi();
    expect(screen.getByRole("button", { name: /^Màn 1: .*\(đã qua\)$/ })).toBeTruthy();
  });
  it("thiếu lệnh ⇒ nói lý do dễ hiểu, không ghi hoàn thành; phím mũi tên thêm khối, Backspace xoá", () => {
    vi.useFakeTimers();
    dung();
    moChoi();
    const bang = screen.getByRole("group", { name: "Xếp khối lệnh" });
    for (const key of ["ArrowUp", "ArrowUp", "ArrowLeft", "Backspace"]) fireEvent.keyDown(bang, { key });
    expect(screen.getAllByRole("button", { name: /^Xoá khối \d/ })).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "▶ Chạy" }));
    chayHet();
    expect(document.body.textContent).toContain("chưa tới trạm");
    expect(suKien("game_complete")).toEqual([]);
  });
  it("chạy từng bước di chuyển Robot đúng một ô mỗi lần bấm", () => {
    dung();
    moChoi();
    fireEvent.click(nut("Tiến"));
    fireEvent.click(nut("Tiến"));
    const o = () => screen.getByTestId("tc-robot").getAttribute("data-o");
    expect(o()).toBe("0,2");
    fireEvent.click(screen.getByRole("button", { name: "Từng bước" }));
    expect(o()).toBe("1,2");
    fireEvent.click(screen.getByRole("button", { name: "Từng bước" }));
    expect(o()).toBe("2,2");
  });
  it("localStorage hỏng vẫn chơi được", () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("chặn");
    });
    dung();
    moChoi();
    expect(screen.getByTestId("tro-choi-robot")).toBeTruthy();
    spy.mockRestore();
  });
});

describe("[GGD-TS-08] màn giới thiệu (Owner 29/12/2026, LIB-01…04)", () => {
  const ve = (giaTri: TaiKhoanTrang, boQua: BoQua | null = null) =>
    render(
      <CungCapTaiKhoan giaTri={giaTri}>
        <TuSachV2 daMoKhoa={false} boQua={boQua} />
      </CungCapTaiKhoan>,
    );
  const KHACH: TaiKhoanTrang = { kieu: "khach", google: { kieu: "gui" }, email: true };

  it("khách xem ngay: tên, thông điệp, review có bìa, mục lục, trích dẫn, trang mẫu của đúng cuốn; không ô nhập, trò chơi hay hộp thoại", () => {
    ve(KHACH);
    expect(document.body.textContent).toContain("Một kho tri thức miễn phí dành cho ba mẹ và các con.");
    const bai = screen.getAllByRole("article");
    expect(bai).toHaveLength(REVIEW_SACH.length);
    REVIEW_SACH.forEach((r, i) => {
      const e = EBOOKS.find((x) => x.so === r.so)!;
      expect(within(bai[i]!).getByRole("heading").textContent).toBe(e.tieuDe);
      expect(bai[i]!.querySelector(`img[src="/tu-sach/bia/${r.so}.jpg"]`)).not.toBeNull();
      expect(bai[i]!.querySelector(`img[src="/api/tu-sach/trang/${r.so}/${r.trangMau.so}"]`)).not.toBeNull();
      expect(bai[i]!.textContent).toContain(r.trich.chu);
      for (const t of [r.trich.trang, r.trangMau.so, ...r.mucLuc.map((m) => m[1])]) expect(t).toBeLessThanOrEqual(e.soTrang);
    });
    expect(document.querySelector("input:not([type=hidden]), select, textarea")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByTestId("tro-choi-robot")).toBeNull();
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
    expect(khoiNhan()).toEqual([]);
  });
  it("số lượng lấy từ danh mục thật; nút Google đứng SAU review và về đúng `/tu-sach?vao=cong`; ba lời hứa", () => {
    ve(KHACH);
    const moi = screen.getByRole("region", { name: "Còn rất nhiều sách và tài liệu hữu ích đang chờ quý phụ huynh và các con khám phá." });
    const so = [...screen.getByRole("list", { name: "Trong tủ sách có" }).querySelectorAll("b")].map((b) => Number(b.textContent));
    expect(so[0]! + so[1]!).toBe(EBOOKS.length);
    expect(so[2]).toBe(SGK.length);
    const form = moi.querySelector("form")!;
    expect(form.textContent).toBe("Khám phá Tủ sách gia đình");
    expect(new URL(form.action).searchParams.get("callbackUrl")).toBe("/tu-sach?vao=cong");
    expect(screen.getAllByRole("article").at(-1)!.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const h of ["Hoàn toàn miễn phí", "Không cần tạo mật khẩu", "Không cần điền form đăng ký dài"]) expect(moi.textContent).toContain(h);
    // Đủ bìa mọi cuốn chưa có review ⇒ cộng lại bằng cả kho.
    expect(within(moi).getAllByRole("img")).toHaveLength(EBOOKS.length - REVIEW_SACH.length);
  });
  it("[FIX-02] lời mời SỚM đứng ngay sau review đầu tiên, sau mốc đã xem giá trị; review sau thu gọn nhưng vẫn đủ nội dung", () => {
    ve(KHACH);
    const som = screen.getByRole("complementary", { name: "Mở cả tủ sách" });
    const moc = screen.getByTestId("moc-xem-gia-tri");
    const [b1, b2] = screen.getAllByRole("article");
    const sau = (a: Element, b: Element) => expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    sau(b1!, moc);
    sau(moc, som);
    sau(som, b2!);
    expect(som.querySelector("form")!.textContent).toBe("Khám phá Tủ sách gia đình");
    expect(b1!.querySelector("blockquote")!.closest("details")).toBeNull();
    expect(b2!.querySelector("blockquote")!.closest("details")).not.toBeNull();
  });
  it("không có Google ⇒ nút không nhắc Google; đã đăng nhập ⇒ mở thẳng tủ sách của gia đình", () => {
    const { unmount } = ve({ kieu: "khach", google: null, email: true });
    const nut = screen.getAllByRole("link", { name: "Khám phá Tủ sách gia đình" });
    expect(nut).toHaveLength(2);
    for (const n of nut) expect(n.getAttribute("href")).toContain("/login?callbackUrl=");
    unmount();
    ve({ kieu: "phu-huynh", daCo: [], conThe: false });
    const vao = screen.getAllByRole("link", { name: "Khám phá Tủ sách gia đình" });
    expect(vao).toHaveLength(2);
    for (const n of vao) expect(n.getAttribute("href")).toBe("/tu-sach?vao=cong");
  });
  it("[TS-02] không rủ sang trò chơi, không xin thông tin để nhận sách", () => {
    ve(KHACH);
    expect(document.body.textContent).not.toMatch(/xếp lệnh|Chơi thử|Để lại thông tin|qua email/);
  });
  it("máy còn mốc «ẩn lời mời» (OD-06) ⇒ không mời đăng nhập, vẫn có lối mở Thư viện", () => {
    datAnLoiMoi();
    ve(KHACH);
    expect(screen.queryByTestId("vao-cong")).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "Mở Thư viện sách" }));
    expect(dangO("Thư viện sách")).toBe(true);
  });
});

describe("[GGD-TS-10] W2-06: thắng màn thì ô báo và nút «Sang màn» vào tầm mắt", () => {
  const thangMan1 = () => {
    moChoi();
    const bang = screen.getByRole("group", { name: "Thêm lệnh" });
    for (let i = 0; i < 3; i++) fireEvent.click(within(bang).getByRole("button", { name: /Tiến$/ }));
    fireEvent.click(screen.getByRole("button", { name: "▶ Chạy" }));
    for (let i = 0; i < 12; i++) act(() => void vi.advanceTimersByTime(500));
  };
  let cuon: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    vi.useFakeTimers();
    cuon = vi.fn(function (this: Element, o: ScrollIntoViewOptions) {
      return { lop: this.className, o };
    });
    window.HTMLElement.prototype.scrollIntoView = cuon as unknown as Element["scrollIntoView"];
  });
  const cuonOBao = () => cuon.mock.results.map((r) => r.value as { lop: string; o: ScrollIntoViewOptions }).filter((x) => String(x.lop).includes("tc-bao"));

  it.each([
    [false, "smooth"],
    [true, "auto"],
  ] as const)("giảm chuyển động = %s ⇒ cuộn «%s», tiêu điểm vào nút «Sang màn 2»", (giam, behavior) => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: giam && q.includes("reduce"), media: q }));
    dung();
    thangMan1();
    expect(cuonOBao().map((x) => x.o)).toEqual([{ block: "nearest", behavior }]);
    expect(document.activeElement?.textContent).toBe("Sang màn 2 →");
  });

  it("đối chứng: chạy hỏng ⇒ không cuộn tới ô báo, không giành tiêu điểm", () => {
    dung();
    moChoi();
    fireEvent.click(within(screen.getByRole("group", { name: "Thêm lệnh" })).getByRole("button", { name: /Tiến$/ }));
    fireEvent.click(screen.getByRole("button", { name: "▶ Chạy" }));
    for (let i = 0; i < 12; i++) act(() => void vi.advanceTimersByTime(500));
    expect(document.body.textContent).toContain("chưa tới trạm");
    expect(cuonOBao()).toEqual([]);
    expect(document.activeElement?.textContent ?? "").not.toContain("Sang màn");
  });
});

describe("[GGD-TS-06] lời mời quà", () => {
  it("có bộ quà ⇒ đúng MỘT khối ở khu khám phá, ngữ cảnh sau-tro-choi; khu tìm sách không có", () => {
    dung(BO_QUA);
    expect(khoiNhan()).toEqual([]);
    moKhamPha();
    expect(khoiNhan()).toEqual(["sau-tro-choi"]);
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
    expect(document.querySelector("input[type=tel]")).toBeNull();
  });
  it("phụ huynh đang đăng nhập ⇒ vẫn khối nhận vào tài khoản, ngữ cảnh sau-tro-choi", () => {
    window.history.replaceState(null, "", "/tu-sach#kham-pha");
    render(
      <CungCapTaiKhoan giaTri={{ kieu: "phu-huynh", daCo: [], conThe: false }}>
        <TuSachV2 daMoKhoa={false} boQua={BO_QUA} />
      </CungCapTaiKhoan>,
    );
    expect(screen.getAllByTestId("khoi-nhan-qua").map((e) => e.textContent)).toEqual(["sau-tro-choi"]);
    expect(khoiNhan()).toEqual([]);
  });
  it("không có món nào bật ⇒ không render", () => {
    dung(null);
    moKhamPha();
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
    expect(khoiNhan()).toEqual([]);
  });
});

describe("[GGD-TS-12] chọn màn và câu đố", () => {
  it("chọn màn 5 mở bàn chơi đúng màn 5; mọi màn đều bấm được; màn đã qua ghi «Đã về trạm»", () => {
    window.localStorage.setItem("sr-tro-choi-robot", JSON.stringify({ xong: [1], dang: 2 }));
    window.history.replaceState(null, "", "/tu-sach#chon-man");
    dung();
    const nut = screen.getAllByRole("button", { name: /^Màn \d+: / });
    expect(nut).toHaveLength(MAN_CHOI.length);
    expect(nut.every((n) => !(n as HTMLButtonElement).disabled)).toBe(true);
    expect(nut[0]!.getAttribute("aria-label")).toContain("Đã về trạm");
    fireEvent.click(nut[4]!);
    expect(window.location.hash).toBe("#choi");
    expect(screen.getByRole("button", { name: /^Màn 5: / }).getAttribute("aria-current")).toBe("step");
    expect(JSON.parse(window.localStorage.getItem("sr-tro-choi-robot")!)).toEqual({ xong: [1], dang: 5 });
  });
  it("mỗi lúc một câu; trả lời xong lật qua rồi quay lại vẫn giữ lựa chọn; chưa đúng thì có lối mở lời giải", () => {
    window.history.replaceState(null, "", "/tu-sach#cau-do-1");
    dung();
    const nhom = () => screen.getAllByRole("group", { name: /^Chọn đáp án/ });
    expect(nhom()).toHaveLength(1);
    const c = CAU_DO_MAU[0]!;
    fireEvent.click(within(nhom()[0]!).getByRole("button", { name: c.luaChon[(c.dung + 1) % c.luaChon.length]! }));
    expect(screen.getByText(/Chưa đúng, con thử chọn lại/)).toBeTruthy();
    fireEvent.click(within(nhom()[0]!).getByRole("button", { name: c.luaChon[c.dung]! }));
    expect(screen.getByText("Đúng rồi.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Câu tiếp theo/ }));
    expect(window.location.hash).toBe("#cau-do-2");
    fireEvent.click(screen.getByRole("button", { name: "Câu trước" }));
    expect(screen.getByText("Đúng rồi.")).toBeTruthy();
  });
});

describe("[GGD-TS-13] hoàn thành", () => {
  it("mở thẳng địa chỉ khi chưa qua hết ⇒ không khen, nói còn mấy màn", () => {
    window.localStorage.setItem("sr-tro-choi-robot", JSON.stringify({ xong: [1, 2], dang: 3 }));
    window.history.replaceState(null, "", "/tu-sach#hoan-thanh");
    dung();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(`Còn ${MAN_CHOI.length - 2} màn nữa`);
    expect(document.body.textContent).not.toContain("Robot đã về trạm!");
  });
  it("thắng màn cuối cùng còn thiếu ⇒ hiện lối sang màn hoàn thành; ở đó đúng MỘT khối quà", () => {
    vi.useFakeTimers();
    window.localStorage.setItem("sr-tro-choi-robot", JSON.stringify({ xong: MAN_CHOI.map((m) => m.so).filter((n) => n !== 1), dang: 1 }));
    window.history.replaceState(null, "", "/tu-sach#choi");
    dung(BO_QUA);
    expect(screen.queryByRole("link", { name: /xem màn hoàn thành/ })).toBeNull();
    for (let i = 0; i < 3; i++) fireEvent.click(within(screen.getByRole("group", { name: "Thêm lệnh" })).getByRole("button", { name: /Tiến$/ }));
    fireEvent.click(screen.getByRole("button", { name: "▶ Chạy" }));
    for (let i = 0; i < 12; i++) act(() => void vi.advanceTimersByTime(500));
    fireEvent.click(screen.getByRole("link", { name: /xem màn hoàn thành/ }));
    expect(screen.getAllByRole("heading", { level: 1 }).some((h) => h.textContent === `${MAN_CHOI.length} màn, Robot đã về trạm!`)).toBe(true);
    expect(khoiNhan()).toEqual(["sau-tro-choi"]);
  });
});

describe("[GGD-TS-14] giữ đúng trạng thái giữa các màn", () => {
  it("mở chi tiết một ebook NGOÀI chủ đề đang lọc vẫn đọc thử được; quay lại Thư viện còn nguyên bộ lọc", () => {
    dung();
    moThuVien();
    fireEvent.click(screen.getByRole("button", { name: /^Học tập/ }));
    const soHocTap = theThuVien("ebook").length;
    expect(soHocTap).toBeLessThan(12);
    fireEvent.click(lienKhu("Kho khám phá"));
    window.history.replaceState(null, "", "/tu-sach#ebook-9");
    act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
    expect(screen.getByRole("button", { name: /^Đọc ebook Robotics/ })).toBeTruthy();
    moThuVien();
    expect(screen.getByRole("button", { name: /^Học tập/ }).getAttribute("aria-pressed")).toBe("true");
    expect(theThuVien("ebook")).toHaveLength(soHocTap);
  });
  it("máy đã nhớ đủ mọi màn: vào bàn chơi là thấy lối sang màn hoàn thành", () => {
    window.localStorage.setItem("sr-tro-choi-robot", JSON.stringify({ xong: MAN_CHOI.map((m) => m.so), dang: 1 }));
    window.history.replaceState(null, "", "/tu-sach#choi");
    dung();
    expect(screen.getByRole("link", { name: /xem màn hoàn thành/ })).toBeTruthy();
  });
  it("khối quà KHÔNG hiện ở màn chưa chơi gì (giới thiệu · cách chơi · chọn màn); hiện ở kho, bàn chơi, câu đố", () => {
    for (const [hash, co] of [
      ["#tro-choi", false],
      ["#cach-choi", false],
      ["#chon-man", false],
      ["#kham-pha", true],
      ["#choi", true],
      ["#cau-do-1", true],
      ["#hoan-thanh", true],
    ] as const) {
      cleanup();
      window.history.replaceState(null, "", `/tu-sach${hash}`);
      dung(BO_QUA);
      const khoi = screen.queryByTestId("tsv-nhan-google");
      expect([hash, !!khoi && !khoi.closest("[hidden]")]).toEqual([hash, co]);
    }
  });
});

describe("[GGD-TS-15] màn chơi toàn màn hình trên điện thoại", () => {
  const lop = () => document.querySelector(".tsv-toan-man");
  const doc = (duong: string) => readFileSync(resolve(process.cwd(), duong), "utf8");

  it("chỉ màn chơi mang lớp toàn màn hình; rời bằng nút quay lại hoặc Back thì gỡ, trang không bị khoá cuộn", () => {
    dung(BO_QUA);
    expect(lop()).toBeNull();
    moChoi();
    expect(lop()!.querySelector("#tsv-khu-choi .tc")).toBeTruthy();
    // Vào từ trong trang ⇒ mũi tên LÙI THẬT (không đẩy thêm mục lịch sử, nên Back của máy không dội ngược vào bàn chơi).
    const lui = vi.spyOn(window.history, "back").mockImplementation(() => undefined);
    const day = vi.spyOn(window.history, "pushState");
    fireEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    expect(lui).toHaveBeenCalledTimes(1);
    expect(day).not.toHaveBeenCalled();
    window.history.replaceState(null, "", "/tu-sach#kham-pha");
    act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
    expect(lop()).toBeNull();
    // Mở thẳng bằng liên kết ⇒ THAY mục hiện tại bằng Kho khám phá, không lùi ra khỏi trang, không đẩy thêm.
    cleanup();
    window.history.replaceState(null, "", "/tu-sach#choi");
    dung(BO_QUA);
    day.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    expect(lui).toHaveBeenCalledTimes(1);
    expect(day).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("#kham-pha");
    expect(lop()).toBeNull();
    lui.mockRestore();
    day.mockRestore();
    moChoi();
    window.history.replaceState(null, "", "/tu-sach");
    act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
    expect(lop()).toBeNull();
    for (const el of [document.body, document.documentElement]) expect(el.getAttribute("style") ?? "").not.toMatch(/overflow|position|height/);
  });
  it("thanh trên in đúng màn đang đứng; lệnh đang xếp và khối quà (một khối) không bị dựng lại khi sang Cách chơi rồi quay về", () => {
    window.localStorage.setItem("sr-tro-choi-robot", JSON.stringify({ xong: [1, 2], dang: 3 }));
    window.history.replaceState(null, "", "/tu-sach#choi");
    dung(BO_QUA);
    expect(document.querySelector(".tsv-choi-so")!.textContent).toBe(`Màn 3 / ${MAN_CHOI.length}`);
    fireEvent.click(within(screen.getByRole("group", { name: "Thêm lệnh" })).getByRole("button", { name: /Tiến$/ }));
    const qua = screen.getByTestId("tsv-nhan-google");
    expect(lop()!.contains(qua)).toBe(true);
    fireEvent.click(screen.getByRole("link", { name: "Cách chơi" }));
    window.history.replaceState(null, "", "/tu-sach#choi");
    act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
    expect(screen.getAllByRole("button", { name: /^Xoá khối \d/ })).toHaveLength(1);
    expect(screen.getByTestId("tsv-nhan-google")).toBe(qua);
  });
  it("lưới CSS: lớp phủ chỉ có dưới 768px, đứng dưới banner cookie (70) và trên header (50); phần tử mới ẩn ở bản rộng; không luật nào khoá body", () => {
    const css = doc("app/(public)/pub-design/tu-sach-v2.css").replace(/\/\*[\s\S]*?\*\//g, "");
    const z = Number(/\.tsv-toan-man\{position:fixed;inset:0;z-index:(\d+);overflow-y:auto;overscroll-behavior:contain/.exec(css)![1]);
    const cookie = Number(/\.page \.pub-ck\{position:fixed;[^}]*z-index:(\d+)/.exec(doc("components/public/pub-design/phan-bo-sung.css"))![1]);
    const header = Number(/position: "sticky", top: 0, zIndex: (\d+)/.exec(doc("components/public/header.tsx"))![1]);
    expect(z).toBeLessThan(cookie);
    expect(z).toBeGreaterThan(header);
    const truocMedia = css.slice(0, css.indexOf("@media (max-width:767.98px){"));
    expect(truocMedia).not.toContain("tsv-toan-man");
    expect(truocMedia).toContain(".page .tsv .tsv-choi-ve,.page .tsv .tsv-choi-so,.page .tsv .tsv-choi-dau .tsv-nut-vien>svg{display:none}");
    expect(css).not.toMatch(/(^|[},])\s*(html|body)[^{]*\{[^}]*overflow/m);
    // Trình đọc toàn màn hình không bị lớp nền tối của bản cũ phủ lên (thấy trên TEST 31/12/2026).
    expect(css).toContain(".page .tsv-doc.raised::after{content:none}");
  });
});

const bocCong = ({ children }: { children: ReactNode }) => (
  <CongThongTinProvider nguon="tu-sach" daMoKhoaBanDau={false} cauHinh={CAU_HINH_CONG_TU_SACH}>
    {children}
  </CongThongTinProvider>
);

describe("[GGD-TS-CUON] hẹn giờ cuộn tới khung đọc", () => {
  it.each([false, true])("rời trang trước khi tới giờ: %s ⇒ không chạm tài liệu nữa", (roi) => {
    vi.useFakeTimers();
    const tim = vi.spyOn(document, "getElementById");
    try {
      const h = renderHook(() => useTuSachVm(), { wrapper: bocCong });
      act(() => h.result.current.veThuVien());
      tim.mockClear();
      if (roi) h.unmount();
      act(() => void vi.advanceTimersByTime(100));
      expect(tim.mock.calls.filter(([id]) => id === "thu-vien")).toHaveLength(roi ? 0 : 1);
    } finally {
      tim.mockRestore();
      vi.useRealTimers();
    }
  });
});

describe("[GGD-TS-16] bốn thẻ câu đố phân biệt được", () => {
  it("câu hỏi trên thẻ lấy nguyên từ đề, bốn câu khác nhau; hình thẻ không còn giống nhau", () => {
    const hoi = CAU_DO_MAU.map((c) => tomTatCauDo(c).hoi);
    expect(new Set(hoi).size).toBe(CAU_DO_MAU.length);
    for (const [i, c] of CAU_DO_MAU.entries()) {
      expect(c.de.startsWith(hoi[i]!)).toBe(true);
      const day = tomTatCauDo(c).day;
      if (day) expect(c.de.endsWith(day)).toBe(true);
    }
    window.history.replaceState(null, "", "/tu-sach#kham-pha");
    dung();
    const hinh = [...document.querySelectorAll(".tsv-kp-do-hinh")].map((e) => e.innerHTML);
    expect(hinh).toHaveLength(CAU_DO_MAU.length);
    expect(new Set(hinh).size).toBe(CAU_DO_MAU.length);
    for (const h of hoi) expect(document.body.textContent).toContain(h);
  });
});

describe("[GGD-TS-17] màn giới thiệu bản 30/12: ba ý mỗi cuốn, chủ đề, lớp, bìa bấm được, giữ cuốn đang chọn", () => {
  const KHACH: TaiKhoanTrang = { kieu: "khach", google: { kieu: "gui" }, email: true };
  const ve = () =>
    render(
      <CungCapTaiKhoan giaTri={KHACH}>
        <TuSachV2 daMoKhoa={false} boQua={null} />
      </CungCapTaiKhoan>,
    );
  const moBia = (so: number) => fireEvent.click(screen.getByRole("button", { name: `Mở trang mẫu và mục lục: ${EBOOKS.find((e) => e.so === so)!.tieuDe}` }));

  it("mỗi review đủ «Dành cho ai», «Giúp gì», «Vì sao đáng đọc» bằng nội dung thật của cuốn", () => {
    ve();
    screen.getAllByRole("article").forEach((bai, i) => {
      const r = REVIEW_SACH[i]!;
      const e = EBOOKS.find((x) => x.so === r.so)!;
      const y = [...bai.querySelectorAll(".tsv-gt-ba > div")].map((d) => [d.querySelector("dt")!.textContent, d.querySelector("dd")!.textContent]);
      expect(y.map((c) => c[0])).toEqual(["Dành cho ai", "Giúp gì", "Vì sao đáng đọc"]);
      expect(y[0]![1]).toBe(e.doiTuong);
      expect(y[1]![1]).toBe(r.tom);
      for (const [chu] of r.loiIch) expect(y[2]![1]).toContain(chu);
      expect(bai.querySelector(".tsv-gt-ba")!.closest("details")).toBeNull();
    });
  });
  it("khối chủ đề đổi đúng sách; chọn lớp ra đủ SGK của lớp, mọi thẻ ở lại trong trang", () => {
    ve();
    const chuDe = EBOOKS.at(-1)!.chuDe;
    fireEvent.click(within(screen.getByRole("group", { name: "Chủ đề" })).getByRole("button", { name: chuDe }));
    const the = within(screen.getByRole("list", { name: `Cẩm nang chủ đề ${chuDe}` })).getAllByRole("link");
    expect(the.map((a) => a.getAttribute("href"))).toEqual(EBOOKS.filter((e) => e.chuDe === chuDe).map((e) => `#ebook-${e.so}`));
    fireEvent.click(within(screen.getByRole("group", { name: "Xem sách theo lớp" })).getByRole("button", { name: "Lớp 4" }));
    const sgk = within(screen.getByRole("list", { name: "Sách giáo khoa lớp 4" })).getAllByRole("link");
    expect(sgk.map((a) => a.getAttribute("href"))).toEqual(SGK.filter((b) => b.lop === 4).map((b) => `#sach-${b.id}`));
  });
  it("mọi bìa đều bấm được và không bìa nào dẫn ra ngõ cụt", () => {
    ve();
    for (const img of document.querySelectorAll('img[src^="/tu-sach/bia/"]')) {
      const bam = img.closest("a, button");
      expect(bam, img.getAttribute("src")!).not.toBeNull();
      if (bam!.tagName === "A") expect(bam!.getAttribute("href")).toMatch(/^#ebook-\d+$/);
    }
    // Bìa ở đầu trang để `alt=""` ⇒ chính liên kết phải có tên.
    expect(screen.getByRole("link", { name: `Xem sách ${EBOOKS.find((e) => e.so === 4)!.tieuDe}` }).getAttribute("href")).toBe("#ebook-4");
    const r = REVIEW_SACH[1]!;
    moBia(r.so);
    expect(screen.getAllByRole("article")[1]!.querySelector("details")!.open).toBe(true);
  });
  it("cuốn đang mở trang mẫu đi theo nút vào Cổng; chưa mở cuốn nào thì không gắn gì", () => {
    ve();
    const nut = () => within(screen.getByRole("complementary", { name: "Mở cả tủ sách" })).getByRole("button", { name: "Khám phá Tủ sách gia đình" });
    window.sessionStorage.setItem("sata.tu-sach.sach.v1", `9:${Date.now()}`);
    fireEvent.click(nut());
    expect(laySachDaChon()).toBeNull();
    moBia(REVIEW_SACH[1]!.so);
    fireEvent.click(nut());
    expect(laySachDaChon()).toEqual({ loai: "ebook", khoa: String(REVIEW_SACH[1]!.so) });
  });
  it("chi tiết sách của khách: không ô số điện thoại, bấm nút Google nhớ đúng cuốn (kể cả SGK)", () => {
    const b = SGK.find((x) => x.lop === 4)!;
    for (const [hash, khoa, loai] of [
      [`#sach-${b.id}`, b.id, "sgk"],
      ["#ebook-7", "7", "ebook"],
    ] as const) {
      cleanup();
      window.history.replaceState(null, "", `/tu-sach${hash}`);
      ve();
      expect(document.querySelector("input[type=tel]")).toBeNull();
      expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
      expect(document.body.textContent).not.toMatch(/Số điện thoại chỉ dùng/);
      fireEvent.click(within(document.querySelector<HTMLElement>(".tsv-ct-dau")!).getByRole("button", { name: "Khám phá Tủ sách gia đình" }));
      expect(laySachDaChon()).toEqual({ loai, khoa });
    }
  });

  describe("đo trang mẫu", () => {
    let thay: { o: Element; goi: () => void }[];
    beforeEach(() => {
      thay = [];
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          constructor(private cb: (ds: { isIntersecting: boolean; intersectionRatio: number }[]) => void) {}
          observe(o: Element) {
            thay.push({ o, goi: () => this.cb([{ isIntersecting: true, intersectionRatio: 1 }]) });
          }
          unobserve() {}
          disconnect() {}
          takeRecords() {
            return [];
          }
        },
      );
    });
    const hetTrang = () => thay.filter((x) => x.o.getAttribute("data-testid") === "moc-het-trang-mau");

    it("mở trang mẫu phát `experience_start`; xem hết phát `result_view`; mở thêm cuốn khác không phát lại", () => {
      ve();
      expect(suKien("experience_start")).toEqual([]);
      moBia(REVIEW_SACH[0]!.so);
      expect(suKien("experience_start")).toEqual([{ feature: "tu-sach" }]);
      expect(suKien("result_view")).toEqual([]);
      act(() => hetTrang()[0]!.goi());
      expect(suKien("result_view")).toEqual([{ feature: "tu-sach" }]);
      moBia(REVIEW_SACH[1]!.so);
      act(() => hetTrang().at(-1)!.goi());
      expect(suKien("experience_start")).toHaveLength(1);
      expect(suKien("result_view")).toHaveLength(1);
    });
    it("bấm «Đọc ebook» cũng là bắt đầu đọc thử, chung một mốc với trang mẫu", () => {
      window.history.replaceState(null, "", "/tu-sach#ebook-1");
      ve();
      fireEvent.click(screen.getByRole("button", { name: /^Đọc ebook / }));
      expect(suKien("experience_start")).toEqual([{ feature: "tu-sach" }]);
      fireEvent.click(screen.getByText("Xem trang mẫu và mục lục"));
      expect(suKien("experience_start")).toHaveLength(1);
    });
  });
});
