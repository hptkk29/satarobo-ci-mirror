// @vitest-environment jsdom
/**
 * [GGD-TS-*] Tủ sách V2.
 *   [GGD-TS-01] hai lối vào; mở trang chưa dựng game; danh sách ebook rút gọn 6 cuốn, mở được đủ 20
 *   [GGD-TS-02] ô tìm bỏ dấu dùng chung ebook + SGK; số khớp trọn («1» không ra lớp 10–12)
 *   [GGD-TS-03] SGK là liên kết NXBGD thẻ mới, rel noopener noreferrer, không mở hộp xin SĐT; đo `external_book_open` KHÔNG kèm tên sách
 *   [GGD-TS-04] cổng tải ebook giữ nguyên
 *   [GGD-TS-05] chơi màn 1 bằng nút bấm / bàn phím ⇒ thắng, nhớ tiến độ, đo game_start/game_complete
 *   [GGD-TS-06] lời mời quà: có bộ quà thì hiện MỘT khối ở khu khám phá; không có thì không
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { SGK } from "@/lib/tu-sach/sgk";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { MAN_CHOI } from "@/lib/goc-gia-dinh/tro-choi/man";
import { timSach } from "../tim";
import { TuSachV2 } from "./tu-sach-v2";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({
  KhoiNhanQua: ({ nguCanh }: { nguCanh: string }) => <div data-testid="khoi-nhan-qua">{nguCanh}</div>,
}));

const BO_QUA: BoQua = { nguon: "tu-sach", ten: "x", moTa: "x", phienBan: "1", mon: [{ id: "a-b", ten: "a", moTa: "a", loai: "in", quyMo: "1", bat: true }] };
let gtag: ReturnType<typeof vi.fn>;
const suKien = (ten: string) => gtag.mock.calls.filter((c) => c[1] === ten).map((c) => c[2]);

beforeEach(() => {
  gtag = vi.fn();
  (window as unknown as { gtag: unknown }).gtag = gtag;
  window.localStorage.clear();
  window.history.replaceState(null, "", "/tu-sach");
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ ok: true, thanhPho: [], macDinh: "", phuong: [] }) }) as Response));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const dung = (boQua: BoQua | null = null) => render(<TuSachV2 daMoKhoa={false} boQua={boQua} />);
const moKhamPha = () => fireEvent.click(screen.getByRole("tab", { name: /Kho khám phá SataRobo/ }));
const tim = (v: string) => fireEvent.change(screen.getByRole("searchbox"), { target: { value: v } });

describe("[GGD-TS-01] hai khu", () => {
  it("mở trang: khu tìm sách, chưa dựng game; 6 ebook rồi mở đủ 20; không còn lời hứa «vở bài tập»", () => {
    dung();
    expect(screen.getByRole("tab", { name: /^Tìm sách/ }).getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByTestId("tro-choi-robot")).toBeNull();
    expect(screen.getAllByRole("button", { name: /^Tải PDF / })).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: "Xem cả 20 cuốn" }));
    expect(screen.getAllByRole("button", { name: /^Tải PDF / })).toHaveLength(20);
    expect(document.body.textContent).not.toMatch(/vở bài tập/i);
    expect(suKien("family_feature_view")).toEqual([{ feature: "tu-sach" }]);
  });
  it("bấm lối «Kho khám phá» là thấy game ngay; URL #kham-pha mở thẳng khu đó", () => {
    dung();
    moKhamPha();
    expect(screen.getByTestId("tro-choi-robot")).toBeTruthy();
    expect(window.location.hash).toBe("#kham-pha");
    cleanup();
    window.history.replaceState(null, "", "/tu-sach#kham-pha");
    dung();
    expect(screen.getByTestId("tro-choi-robot")).toBeTruthy();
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
    fireEvent.click(screen.getByRole("button", { name: /^Học tập/ }));
    const ky = timSach("tu duy");
    expect(ky.ebook.length).toBeGreaterThan(0);
    tim("tu duy");
    expect(screen.getAllByRole("button", { name: /^Tải PDF / })).toHaveLength(ky.ebook.length);
    tim("toan 3");
    expect(document.body.textContent).toContain(`${timSach("toan 3").sgk.length} sách giáo khoa khớp`);
    tim("zzzzqq");
    expect(screen.getByText(/Chưa thấy cuốn nào/)).toBeTruthy();
  });
  it("không có bộ lọc «bộ sách» (dữ liệu không có trường đó)", () => {
    dung();
    fireEvent.click(screen.getByRole("tab", { name: /Sách giáo khoa/ }));
    expect(screen.queryByLabelText(/bộ sách/i)).toBeNull();
  });
});

describe("[GGD-TS-03] sách giáo khoa mở ra ngoài", () => {
  const lienKet = () => screen.getAllByRole("link", { name: /Nhà xuất bản Giáo dục Việt Nam/ });
  it("chọn lớp + môn như cũ; liên kết thật, đúng URL dữ liệu, rel an toàn", () => {
    dung();
    fireEvent.click(screen.getByRole("tab", { name: /Sách giáo khoa/ }));
    fireEvent.click(screen.getByRole("button", { name: "Lớp 10" }));
    expect(document.body.textContent).toContain(`Lớp 10: ${SGK.filter((b) => b.lop === 10).length} cuốn sách giáo khoa`);
    fireEvent.change(screen.getByRole("combobox", { name: "Môn" }), { target: { value: "Toán" } });
    const toan = SGK.filter((b) => b.lop === 10 && b.mon === "Toán");
    expect(lienKet().map((a) => a.getAttribute("href"))).toEqual(toan.map((b) => b.url));
    for (const a of lienKet()) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    }
    expect(document.body.textContent).toMatch(/không cần số điện thoại/);
  });
  it("«Xem thêm» đưa ra đủ mọi cuốn của lớp", () => {
    dung();
    fireEvent.click(screen.getByRole("tab", { name: /Sách giáo khoa/ }));
    const n = SGK.filter((b) => b.lop === 3).length;
    while (screen.queryByRole("button", { name: /Xem thêm sách giáo khoa/ })) fireEvent.click(screen.getByRole("button", { name: /Xem thêm sách giáo khoa/ }));
    expect(lienKet()).toHaveLength(n);
  });
  it("đo external_book_open chỉ có `feature`; không mở hộp xin thông tin", () => {
    dung();
    tim("toan 3");
    const a = lienKet()[0]!;
    a.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(a);
    expect(suKien("external_book_open")).toEqual([{ feature: "tu-sach" }]);
    expect(screen.queryByTestId("hop-de-lai-thong-tin")).toBeNull();
  });
});

describe("[GGD-TS-04] cổng tải giữ nguyên", () => {
  it("chưa để lại thông tin ⇒ «Tải PDF» mở hộp; trình đọc chỉ hiện khi bấm «Đọc thử»", async () => {
    dung();
    expect(document.getElementById("trinh-doc")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: /^Đọc thử / })[0]!);
    expect(document.getElementById("trinh-doc")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Đóng sách" }));
    expect(document.getElementById("trinh-doc")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: /^Tải PDF / })[0]!);
    expect(await screen.findByTestId("hop-de-lai-thong-tin")).toBeTruthy();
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
    moKhamPha();
    for (let i = 0; i < 3; i++) fireEvent.click(nut("Tiến"));
    fireEvent.click(screen.getByRole("button", { name: "▶ Chạy" }));
    chayHet();
    expect(document.body.textContent).toContain("Robot đã tới trạm năng lượng!");
    expect(suKien("game_start")).toEqual([{ feature: "tu-sach", step: 1, tool_id: "robot-nang-luong" }]);
    expect(suKien("game_complete")).toEqual([{ feature: "tu-sach", step: 1, tool_id: "robot-nang-luong" }]);
    expect(JSON.parse(window.localStorage.getItem("sr-tro-choi-robot")!)).toEqual({ xong: [1], dang: 1 });
    cleanup();
    dung();
    moKhamPha();
    expect(screen.getByRole("button", { name: /^Màn 1: .*\(đã qua\)$/ })).toBeTruthy();
  });
  it("thiếu lệnh ⇒ nói lý do dễ hiểu, không ghi hoàn thành; phím mũi tên thêm khối, Backspace xoá", () => {
    vi.useFakeTimers();
    dung();
    moKhamPha();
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
    moKhamPha();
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
    moKhamPha();
    expect(screen.getByTestId("tro-choi-robot")).toBeTruthy();
    spy.mockRestore();
  });
});

describe("[GGD-TS-08] điểm chạm ở màn đầu (WOW01)", () => {
  const the = () => screen.getByTestId("tsv-moi-choi");
  const xemTruoc = () => within(the()).getByTestId("tc-xem-truoc");
  const nutChoi = (ten = "Chơi màn 1 ngay") => within(the()).getByRole("button", { name: ten });

  it("bàn chơi THẬT của màn 1 + Robot chính thức; xem trước không dựng trò chơi; ô tìm đứng TRƯỚC thẻ", () => {
    dung();
    const man1 = MAN_CHOI[0]!;
    expect(xemTruoc().querySelectorAll(".tc-o")).toHaveLength(man1.ban.length * man1.ban[0]!.length);
    expect(xemTruoc().querySelectorAll(".tc-o.tram")).toHaveLength(1);
    expect(xemTruoc().querySelector("img")!.getAttribute("src")).toBe("/portal/sticker/chao.webp");
    expect(screen.queryByTestId("tro-choi-robot")).toBeNull();
    expect(screen.getByRole("searchbox").compareDocumentPosition(the()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Vẫn còn nguyên đường tới sách ngay dưới thẻ.
    expect(screen.getByRole("tablist", { name: "Ngăn sách" })).toBeTruthy();
  });

  it("MỘT nút vào màn 1: sang khu khám phá, dựng trò chơi, đưa bàn chơi vào tầm mắt, tiêu điểm vào tiêu đề", () => {
    const cuon = vi.fn(function (this: Element) {
      return this.className;
    });
    window.HTMLElement.prototype.scrollIntoView = cuon as unknown as Element["scrollIntoView"];
    dung();
    fireEvent.click(nutChoi());
    expect(screen.getByRole("tab", { name: /Kho khám phá SataRobo/ }).getAttribute("aria-selected")).toBe("true");
    expect(window.location.hash).toBe("#kham-pha");
    expect(screen.getByRole("button", { name: /^Màn 1: / }).getAttribute("aria-current")).toBe("step");
    expect(document.activeElement?.id).toBe("tsv-game");
    expect(cuon.mock.results.map((r) => r.value)).toContain("tc");
  });

  it("chạm vào BÀN CHƠI cũng vào trò chơi (jsdom không dựng bố cục: vị trí chạm thật đo trên trình duyệt)", () => {
    dung();
    fireEvent.click(xemTruoc().querySelector(".tc-o")!);
    expect(screen.getByRole("tab", { name: /Kho khám phá SataRobo/ }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("tro-choi-robot")).toBeTruthy();
  });

  it("người đã chơi dở: nút và bàn xem trước nói đúng màn sẽ mở", () => {
    window.localStorage.setItem("sr-tro-choi-robot", JSON.stringify({ xong: [1, 2], dang: 3 }));
    dung();
    expect(within(the()).queryByRole("button", { name: "Chơi màn 1 ngay" })).toBeNull();
    expect(xemTruoc().getAttribute("aria-label")).toContain("màn 3");
    fireEvent.click(nutChoi("Chơi tiếp màn 3"));
    expect(screen.getByRole("button", { name: /^Màn 3: / }).getAttribute("aria-current")).toBe("step");
  });

  it("đang gõ tìm thì thẻ nhường chỗ: kết quả đứng ngay dưới ô tìm; xoá chữ thì thẻ trở lại", () => {
    dung();
    tim("toan 3");
    expect(screen.queryByTestId("tsv-moi-choi")).toBeNull();
    tim("");
    expect(the()).toBeTruthy();
  });
});

describe("[GGD-TS-09] W2-14: ở khu «Tìm sách» đã biết có bộ quà", () => {
  it("có bộ quà ⇒ một dòng lối vào nêu đúng tên và số món đang bật; bấm là sang Kho khám phá, không phiếu, không hộp", () => {
    dung({ ...BO_QUA, ten: "Nhà phát minh nhí", mon: [...BO_QUA.mon, { ...BO_QUA.mon[0]!, id: "tat", bat: false }] });
    const dong = within(screen.getByTestId("tsv-moi-choi")).getByRole("button", { name: /Kho khám phá/ });
    expect(dong.textContent).toContain("bộ quà «Nhà phát minh nhí» (1 món)");
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
    fireEvent.click(dong);
    expect(screen.getByRole("tab", { name: /Kho khám phá SataRobo/ }).getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getAllByTestId("khoi-nhan-qua")).toHaveLength(1);
  });
  it("không có bộ quà ⇒ không nhắc quà", () => {
    dung(null);
    expect(screen.getByTestId("tsv-moi-choi").textContent).not.toMatch(/quà/i);
  });
});

describe("[GGD-TS-10] W2-06: thắng màn thì ô báo và nút «Sang màn» vào tầm mắt", () => {
  const thangMan1 = () => {
    moKhamPha();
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
    moKhamPha();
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
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
    moKhamPha();
    expect(screen.getAllByTestId("khoi-nhan-qua").map((e) => e.textContent)).toEqual(["sau-tro-choi"]);
  });
  it("không có món nào bật ⇒ không render", () => {
    dung(null);
    moKhamPha();
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
  });
});
