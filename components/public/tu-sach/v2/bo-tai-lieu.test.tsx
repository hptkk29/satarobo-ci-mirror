// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://test.satarobo.vn/tu-sach"}
/**
 * [GGD-TS-P005] P0-05 (Owner 02/12/2026) — bấm sách KHÔNG rời Sata Robo; chi tiết sách có bộ tài liệu theo lớp + lối nhận (thu lead) ngay trong trang.
 *   - mọi thẻ sách (màn đầu, Thư viện, kết quả tìm) là liên kết `#…` trong trang, không thẻ nào trỏ ra ngoài;
 *   - SGK: «Nguồn tham khảo» (liên kết PHỤ, không nút lớn) là lối ra DUY NHẤT, thẻ mới + rel an toàn; không đòi SĐT để đọc;
 *   - hotfix 02/12: có bộ quà ⇒ khối «Bộ tài liệu» (xem trước) + CTA «Nhận bộ tài liệu lớp X» và MỘT phiếu nhận Ở KHUNG ĐẦU (`.tsv-ct-dau`), ngữ cảnh `chi-tiet-sach` (không mang mã / lớp / tên sách);
 *   - nhãn CTA trung thực (`nhanNhanTaiLieu`): chỉ «lớp X» với lớp 1–7 + món «30 thử thách» còn bật;
 *   - không có bộ quà ⇒ không CTA, không khối, nhưng vẫn có «Nguồn tham khảo»;
 *   - số câu mỗi nhóm tuổi đếm lại từ dữ liệu thật.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { SGK } from "@/lib/tu-sach/sgk";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { THU_THACH } from "@/lib/goc-gia-dinh/qua/tu-sach-thu-thach";
import { BO_QUA_TU_SACH } from "@/lib/goc-gia-dinh/qua/tu-sach";
import { CAU_MOI_NHOM, ID_KHOI_NHAN_TAI_LIEU, nhanNhanTaiLieu, nhomTuoiCuaLop } from "./bo-tai-lieu";
import { TuSachV2 } from "./tu-sach-v2";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({
  KhoiNhanQua: ({ nguCanh }: { nguCanh: string }) => <div data-testid="khoi-nhan-qua">{nguCanh}</div>,
}));

beforeEach(() => {
  (window as unknown as { gtag: unknown }).gtag = vi.fn();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/tu-sach");
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ ok: true }) }) as Response));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const dung = (boQua: BoQua | null) => render(<TuSachV2 daMoKhoa={false} boQua={boQua} />);
const toi = (hash: string) => {
  window.history.replaceState(null, "", `/tu-sach${hash}`);
  act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
};
/** Ngữ cảnh của các khối nhận trên màn (khách: nút Google, không phiếu số điện thoại). */
const khoiNhan = () => screen.queryAllByTestId("tsv-nhan-google").map((e) => e.getAttribute("data-ngu-canh"));
const ngoai = () => [...document.querySelectorAll("a[href]")].filter((a) => /^(https?:)?\/\//i.test(a.getAttribute("href")!));

describe("[GGD-TS-P005] bấm sách ở lại Sata Robo", () => {
  it("không thẻ sách nào (Thư viện ebook, SGK mọi lớp, kết quả tìm) trỏ ra ngoài", () => {
    dung(BO_QUA_TU_SACH);
    const theNgoai = () => [...document.querySelectorAll("a.tsv-the")].filter((a) => !a.getAttribute("href")!.startsWith("#"));
    toi("#thu-vien");
    expect(document.querySelectorAll("a.tsv-the").length).toBeGreaterThan(0);
    expect(theNgoai()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Sách giáo khoa" }));
    for (const lop of [...new Set(SGK.map((b) => b.lop))]) {
      fireEvent.click(within(screen.getByRole("group", { name: "Lớp" })).getByRole("button", { name: `Lớp ${lop}` }));
      expect(theNgoai(), `lớp ${lop}`).toEqual([]);
    }
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "toan" } });
    expect(theNgoai()).toEqual([]);
  });

  it("chi tiết SGK: lối ra duy nhất là liên kết phụ «Nguồn tham khảo» (thẻ mới, rel an toàn, đúng URL dữ liệu, KHÔNG phải nút lớn); có lời giải thích vì sao thẻ mới", () => {
    const b = SGK.find((x) => x.lop === 4 && x.mon === "Toán")!;
    window.history.replaceState(null, "", `/tu-sach#sach-${b.id}`);
    dung(BO_QUA_TU_SACH);
    const ra = ngoai();
    expect(ra.map((a) => [a.getAttribute("href"), a.getAttribute("target"), a.getAttribute("rel")])).toEqual([[b.url, "_blank", "noopener noreferrer"]]);
    expect(ra[0]!.getAttribute("aria-label")).toMatch(/^Nguồn tham khảo: .*\(mở thẻ mới\)$/);
    expect(ra[0]!.className).not.toMatch(/tsv-nut-cam|tsv-nut-vien/);
    expect(document.body.textContent).not.toContain("Đọc ở nguồn chính thức");
    expect(document.body.textContent).toContain("không cho nhúng sách");
    expect(document.body.textContent).toContain("taphuan.nxbgd.vn");
    // Đọc không đòi gì: không có ô số điện thoại nào trên màn (phiếu thật bị mock; ở đây chỉ còn nội dung của Tủ sách).
    expect(document.querySelector("input[type=tel]")).toBeNull();
    expect(document.querySelector("iframe")).toBeNull();
  });
});

describe("[GGD-TS-P005] bộ tài liệu theo lớp + thu lead", () => {
  it("lớp 4: khối «Bộ tài liệu cho con lớp 4» liệt kê đúng các món đang bật, nhóm 8–9 tuổi; CTA đưa tiêu điểm tới MỘT khối nhận quà ngữ cảnh chi-tiet-sach", () => {
    const b = SGK.find((x) => x.lop === 4 && x.mon === "Toán")!;
    window.history.replaceState(null, "", `/tu-sach#sach-${b.id}`);
    dung(BO_QUA_TU_SACH);
    const khoi = screen.getByRole("region", { name: "Bộ tài liệu cho con lớp 4" });
    for (const m of BO_QUA_TU_SACH.mon) expect(khoi.textContent).toContain(m.ten);
    expect(khoi.textContent).toContain(`lớp 4 làm ${CAU_MOI_NHOM} câu nhóm 8–9 tuổi`);
    expect(khoiNhan()).toEqual(["chi-tiet-sach"]);
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
    expect(document.querySelector("input[type=tel]")).toBeNull();
    const neo = document.getElementById(ID_KHOI_NHAN_TAI_LIEU)!;
    expect(neo.hidden).toBe(false);
    // Hotfix 02/12: CTA VÀ phiếu cùng nằm ở KHUNG ĐẦU (`.tsv-ct-dau`), không ở cuối màn; khối «Bộ tài liệu» chỉ còn là xem trước (không nút nhận).
    const dau = document.querySelector(".tsv-ct-dau")!;
    expect(dau.contains(neo)).toBe(true);
    // Lối nhận nằm trong khung quyền lợi DÙNG CHUNG (W4), nói rõ không cần số điện thoại; «Khám phá bộ quà tặng» không chiếm khung đầu.
    const qlc = within(neo).getByTestId("khoi-quyen-loi-chung");
    expect(within(qlc).getByTestId("khoi-quyen-loi-muc-dich").textContent).toMatch(/^Không cần số điện thoại\./);
    expect(within(qlc).getByRole("heading", { name: "Nhận bộ tài liệu lớp 4" })).toBeTruthy();
    expect(within(neo).queryByTestId("khoi-kham-pha-qua")).toBeNull();
    expect(document.querySelectorAll(`#${ID_KHOI_NHAN_TAI_LIEU}`)).toHaveLength(1);
    expect(within(khoi).queryByRole("button", { name: /Nhận bộ tài liệu/ })).toBeNull();
    const cta = within(dau as HTMLElement).getByRole("button", { name: /^Nhận bộ tài liệu lớp 4/ });
    expect(cta.className).toMatch(/tsv-nut-cam/);
    fireEvent.click(cta);
    expect(document.activeElement).toBe(neo);
  });

  it("lớp 10: không ghi «dành cho lớp 10», nói thật bộ quà soạn cho 6–12 tuổi", () => {
    const b = SGK.find((x) => x.lop === 10)!;
    window.history.replaceState(null, "", `/tu-sach#sach-${b.id}`);
    dung(BO_QUA_TU_SACH);
    expect(screen.queryByRole("region", { name: /Bộ tài liệu.*lớp 10/ })).toBeNull();
    const khoi = screen.getByRole("region", { name: "Bộ tài liệu cho các em nhỏ trong nhà" });
    expect(khoi.textContent).toContain("6–12 tuổi");
    expect(khoi.textContent).not.toMatch(/câu nhóm/);
    // Biến thể trung thực: KHÔNG nói «lớp 10»; gọi đúng tên bộ quà đang có.
    const cta = screen.getByRole("button", { name: new RegExp(`^Nhận bộ tài liệu «${BO_QUA_TU_SACH.ten}»`) });
    expect(cta.textContent).not.toMatch(/lớp/);
    expect(screen.queryByRole("button", { name: /Nhận bộ tài liệu lớp/ })).toBeNull();
  });

  it("chi tiết ebook: cũng có khối bộ tài liệu và khối nhận quà; đổi sang Kho khám phá vẫn MỘT khối, ngữ cảnh sau-tro-choi", () => {
    window.history.replaceState(null, "", "/tu-sach#ebook-1");
    dung(BO_QUA_TU_SACH);
    expect(screen.getByRole("region", { name: "Bộ tài liệu cho con, đi kèm Tủ sách" })).toBeTruthy();
    expect(khoiNhan()).toEqual(["chi-tiet-sach"]);
    // Cuốn đã review: mục lục + trang mẫu ngay ở chi tiết.
    expect(document.querySelector('img[src^="/api/tu-sach/trang/1/"]')).not.toBeNull();
    // Ebook: nhãn không mang lớp; «Đọc thử» là hành động phụ; không còn «Tải PDF».
    expect(document.querySelector(".tsv-ct-dau")!.contains(document.getElementById(ID_KHOI_NHAN_TAI_LIEU))).toBe(true);
    expect(screen.getByRole("button", { name: new RegExp(`^Nhận bộ tài liệu «${BO_QUA_TU_SACH.ten}»`) })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Đọc ebook / }).className).toMatch(/tsv-nut-vien/);
    expect(screen.queryByRole("button", { name: /Tải/ })).toBeNull();
    toi("#kham-pha");
    expect(khoiNhan()).toEqual(["sau-tro-choi"]);
    toi("#thu-vien");
    expect(document.getElementById(ID_KHOI_NHAN_TAI_LIEU)).toBeNull();
    expect(document.getElementById("tsv-nhan-qua-cuoi")?.hidden ?? true).toBe(true);
  });

  it("không có bộ quà ⇒ không khối bộ tài liệu, không CTA nhận, không khối nhận quà; nút đọc vẫn còn", () => {
    const b = SGK[0]!;
    window.history.replaceState(null, "", `/tu-sach#sach-${b.id}`);
    dung(null);
    expect(screen.queryByRole("button", { name: /Nhận bộ tài liệu/ })).toBeNull();
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
    expect(document.querySelector(".tsv-btl")).toBeNull();
    expect(screen.getByRole("link", { name: /^Nguồn tham khảo/ })).toBeTruthy();
  });
});

describe("[GGD-TS-P005] nhãn CTA «Nhận bộ tài liệu» trung thực (hàm thuần)", () => {
  const khongThuThach = { ...BO_QUA_TU_SACH, mon: BO_QUA_TU_SACH.mon.filter((m) => m.id !== "30-thu-thach") };
  it.each([1, 4, 7])("lớp %i + «30 thử thách» đang bật ⇒ «Nhận bộ tài liệu lớp %i»", (lop) => {
    expect(nhanNhanTaiLieu(BO_QUA_TU_SACH, lop)).toBe(`Nhận bộ tài liệu lớp ${lop}`);
  });
  it.each([8, 9, 12])("lớp %i (bộ không soạn riêng) ⇒ gọi tên bộ quà, KHÔNG nói «lớp»", (lop) => {
    expect(nhanNhanTaiLieu(BO_QUA_TU_SACH, lop)).toBe(`Nhận bộ tài liệu «${BO_QUA_TU_SACH.ten}»`);
  });
  it("ebook (không có lớp) ⇒ tên bộ quà", () => {
    expect(nhanNhanTaiLieu(BO_QUA_TU_SACH)).toBe(`Nhận bộ tài liệu «${BO_QUA_TU_SACH.ten}»`);
  });
  it("quản trị tắt «30 thử thách» ⇒ không bao giờ nói «lớp», kể cả lớp 1–7", () => {
    for (const lop of [1, 7]) expect(nhanNhanTaiLieu(khongThuThach, lop)).toBe(`Nhận bộ tài liệu «${BO_QUA_TU_SACH.ten}»`);
  });
});

describe("[GGD-TS-P005] dữ liệu", () => {
  it("mỗi nhóm tuổi có đúng CAU_MOI_NHOM thử thách; lớp 1–7 quy về đúng nhóm có trong dữ liệu, lớp 8–12 không quy", () => {
    const nhom = [...new Set(THU_THACH.map((t) => t.nhom))];
    for (const n of nhom) expect(THU_THACH.filter((t) => t.nhom === n), n).toHaveLength(CAU_MOI_NHOM);
    for (let lop = 1; lop <= 7; lop++) expect(nhom).toContain(nhomTuoiCuaLop(lop)!.replace("–", "-"));
    for (let lop = 8; lop <= 12; lop++) expect(nhomTuoiCuaLop(lop)).toBeNull();
  });
});

describe("[GGD-TS-P005] khám phá bộ quà tặng + tài khoản gia đình (khối W5 dùng chung)", () => {
  const b = () => SGK.find((x) => x.lop === 2)!;
  it("hub mở ⇒ màn chi tiết có nút «Xem các bộ quà khác» về /goc-gia-dinh (ĐẢO HF5 §3, 19/12/2026) và lời mời tài khoản gia đình; về Thư viện thì không", () => {
    window.history.replaceState(null, "", `/tu-sach#sach-${b().id}`);
    render(<TuSachV2 daMoKhoa={false} boQua={BO_QUA_TU_SACH} hubMo dsKhac={[]} />);
    expect(screen.getByRole("link", { name: /Xem các bộ quà khác/ }).getAttribute("href")).toBe("/goc-gia-dinh");
    expect(screen.queryByRole("link", { name: /Khám phá bộ quà tặng/ })).toBeNull();
    expect(screen.getByTestId("khoi-tai-khoan-gia-dinh")).toBeTruthy();
    toi("#thu-vien");
    expect(screen.queryByTestId("khoi-kham-pha-qua")).toBeNull();
  });
  it("hub không mở ⇒ không nút, không lời mời", () => {
    window.history.replaceState(null, "", `/tu-sach#sach-${b().id}`);
    render(<TuSachV2 daMoKhoa={false} boQua={BO_QUA_TU_SACH} hubMo={false} />);
    expect(screen.queryByTestId("khoi-kham-pha-qua")).toBeNull();
    expect(screen.queryByTestId("khoi-tai-khoan-gia-dinh")).toBeNull();
  });
});

describe("[GGD-TS-P005] chỉ mời / chỉ hứa thứ đang có", () => {
  const b4 = () => SGK.find((x) => x.lop === 4 && x.mon === "Toán")!;
  it("máy còn mốc «ẩn lời mời» (cảnh báo Sức khỏe) ⇒ chi tiết không có khối bộ tài liệu, không nút nhận; nút đọc vẫn còn", () => {
    window.localStorage.setItem("sata.an-loi-moi.v1", String(Date.now() + 3_600_000));
    window.history.replaceState(null, "", `/tu-sach#sach-${b4().id}`);
    dung(BO_QUA_TU_SACH);
    expect(document.querySelector(".tsv-btl")).toBeNull();
    expect(screen.queryByRole("button", { name: /Nhận bộ tài liệu/ })).toBeNull();
    expect(document.getElementById(ID_KHOI_NHAN_TAI_LIEU)).toBeNull();
    expect(screen.getByRole("link", { name: /^Nguồn tham khảo/ })).toBeTruthy();
  });
  it("quản trị tắt «30 thử thách» ⇒ không ghi «cho con lớp …», không câu nhóm tuổi; chỉ liệt kê món đang bật", () => {
    const bo: BoQua = { ...BO_QUA_TU_SACH, mon: BO_QUA_TU_SACH.mon.filter((m) => m.id !== "30-thu-thach") };
    window.history.replaceState(null, "", `/tu-sach#sach-${b4().id}`);
    dung(bo);
    const khoi = screen.getByRole("region", { name: "Bộ tài liệu cho con, đi kèm Tủ sách" });
    expect(khoi.textContent).not.toMatch(/nhóm .* tuổi|30 thử thách/);
    expect(khoi.textContent).toContain(`${bo.mon.length} món`);
    expect(screen.queryByRole("button", { name: /Nhận bộ tài liệu lớp/ })).toBeNull();
  });
});
