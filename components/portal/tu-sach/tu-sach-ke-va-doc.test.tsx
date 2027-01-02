// @vitest-environment jsdom
/**
 * [PTS-KE-*] Tủ sách trong cổng: tìm chung, lọc môn, kệ của tài khoản, đọc trong cổng, lối vào bộ quà. Trình đọc là bản THẬT của trang công khai; fetch giả.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { BoTrongKho } from "@/lib/portal/kho-qua/hop-dong";
import { EBOOKS } from "@/lib/tu-sach/ebook";
import type { MucKeSach } from "@/lib/tu-sach/ke-sach";
import { SGK } from "@/lib/tu-sach/sgk";
import { TuSachCong } from "./tu-sach-cong";

const API = "/api/portal/tu-sach/ke-sach";
let tra: () => Promise<unknown>;
let fetchMock: ReturnType<typeof vi.fn>;
const daGui = () => fetchMock.mock.calls.filter((c) => c[0] === API).map((c) => JSON.parse(String(c[1].body)));
const ok = async () => ({ ok: true, json: async () => ({ ok: true }) });
const hong = (loi: string) => async () => ({ ok: false, json: async () => ({ ok: false, loi }) });
const E1 = EBOOKS[0]!; // 29 trang
const muc = (o: Partial<MucKeSach>): MucKeSach => ({ loai: "ebook", khoa: "1", yeuThichLuc: null, moLuc: null, trang: null, ...o });
const dung = (o: { ke?: MucKeSach[] | null; boQua?: BoTrongKho | null; lop?: { ten: string; lop: number }[] } = {}) =>
  render(<TuSachCong lopCuaCon={o.lop ?? []} keSach={o.ke === undefined ? [] : o.ke} boQua={o.boQua ?? null} />);
const go = (q: string) => fireEvent.change(screen.getByRole("textbox", { name: /Tìm cẩm nang/ }), { target: { value: q } });
const vung = (ten: string | RegExp) => within(screen.getByRole("region", { name: ten }));
const linkSgk = () => screen.queryAllByRole("link", { name: /trên trang NXB Giáo dục \(tab mới\)/ }).map((a) => a.getAttribute("href"));

beforeEach(() => {
  tra = ok;
  fetchMock = vi.fn(() => tra());
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("[PTS-KE-01] tìm và lọc", () => {
  it("một ô tìm cả hai loại, không phân biệt dấu/hoa thường, bỏ qua lớp đang chọn; số lớp khớp trọn", () => {
    dung();
    go("TOAN 1");
    const mong = SGK.filter((s) => s.mon === "Toán" && s.lop === 1).map((s) => s.url);
    expect(mong.length).toBeGreaterThan(0);
    expect(linkSgk()).toEqual(expect.arrayContaining(mong));
    const lop = linkSgk().map((u) => SGK.find((s) => s.url === u)!.lop);
    expect(new Set(lop)).toEqual(new Set([1]));

    go("cau hoi khoi goi");
    expect(screen.getAllByRole("button", { name: /^Tải / }).map((b) => b.getAttribute("aria-label"))).toEqual([`Tải ${E1.tieuDe}`]);
    expect(screen.queryByRole("region", { name: "Kệ sách của ba mẹ" })).toBeNull();
  });
  it("không khớp ⇒ nói rõ; «Xoá ô tìm» trả lại cả màn", () => {
    dung();
    go("zzzz");
    expect(screen.getByText(/Chưa có cuốn nào khớp/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Xoá ô tìm" })[0]!);
    expect(screen.getByRole("region", { name: "Kệ sách của ba mẹ" })).toBeTruthy();
  });
  it("lọc SGK theo lớp VÀ môn; đổi sang lớp không có môn đó ⇒ về mọi môn; «Mọi lớp» + môn chạy", () => {
    dung();
    const mon = () => screen.getByRole("combobox", { name: "Môn học" });
    const url = (f: (s: (typeof SGK)[number]) => boolean) => SGK.filter(f).map((s) => s.url);
    fireEvent.click(screen.getByRole("tab", { name: "Lớp 10" }));
    fireEvent.change(mon(), { target: { value: "Vật lí" } });
    expect(linkSgk()).toEqual(url((s) => s.lop === 10 && s.mon === "Vật lí"));
    fireEvent.click(screen.getByRole("tab", { name: "Lớp 1" }));
    expect(linkSgk()).toEqual(url((s) => s.lop === 1));
    fireEvent.click(screen.getByRole("tab", { name: "Mọi lớp" }));
    fireEvent.change(mon(), { target: { value: "Toán" } });
    expect(linkSgk()).toEqual(url((s) => s.mon === "Toán"));
    fireEvent.change(mon(), { target: { value: "" } });
    expect(linkSgk()).toHaveLength(48);
    fireEvent.click(screen.getByRole("button", { name: "Xem thêm (261 cuốn)" }));
    expect(linkSgk()).toHaveLength(96);
  });
});

describe("[PTS-KE-02] yêu thích", () => {
  const nut = () => screen.getAllByRole("button", { name: `Yêu thích ${E1.tieuDe}` })[0]!;
  it("bấm ⇒ lên kệ ngay, khoá nút khi đang lưu (không gửi hai lần), gửi đúng thao tác", async () => {
    let xong!: (v: unknown) => void;
    tra = () => new Promise((r) => (xong = r));
    dung();
    fireEvent.click(nut());
    expect(vung("Kệ sách của ba mẹ").getByText("Yêu thích (1)")).toBeTruthy();
    expect(nut().getAttribute("aria-busy")).toBe("true");
    fireEvent.click(nut());
    await act(async () => xong(await ok()));
    expect(daGui()).toEqual([{ viec: "yeu-thich", loai: "ebook", khoa: "1", bat: true }]);
    expect(nut().getAttribute("aria-pressed")).toBe("true");
  });
  it.each([
    ["mạng đứt", async () => Promise.reject(new Error("offline")), /Chưa lưu được vào yêu thích/],
    ["kệ đầy", hong("KE_DAY"), /đã đầy/],
  ])("%s ⇒ trả lại như cũ và nói rõ", async (_t, t, chu) => {
    tra = t;
    dung();
    fireEvent.click(nut());
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(chu));
    expect(nut().getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByText(/Kệ còn trống/)).toBeTruthy();
  });
  it("bỏ yêu thích hỏng ⇒ cuốn vẫn ở trên kệ", async () => {
    tra = hong("CHUA_LUU_DUOC");
    dung({ ke: [muc({ yeuThichLuc: "2026-12-27T01:00:00.000Z" })] });
    fireEvent.click(nut());
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/vẫn còn trên kệ/));
    expect(screen.getByText("Yêu thích (1)")).toBeTruthy();
  });
  it("không đọc được kệ ⇒ không có nút tim, nói rõ, tìm/đọc/tải vẫn còn", () => {
    dung({ ke: null });
    expect(screen.queryByRole("button", { name: /^Yêu thích/ })).toBeNull();
    expect(screen.getByText(/Lượt này chưa mở được mục yêu thích/)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Tải / })).toHaveLength(EBOOKS.length);
  });
});

describe("[PTS-KE-03] sách giáo khoa: chỉ ghi «đã mở»", () => {
  const s = SGK.find((x) => x.lop === 4)!;
  const link = () => within(screen.getByRole("region", { name: "Sách giáo khoa lớp 4" })).getAllByRole("link", { name: /tab mới/ })[0]!;
  const dungLop4 = () => dung({ lop: [{ ten: "Bé An", lop: 4 }] });
  it("bấm liên kết ⇒ ghi mở; lưu xong mới hiện «Đã mở», không nói «đã đọc»", async () => {
    dungLop4();
    fireEvent.click(link());
    await waitFor(() => expect(screen.getByRole("heading", { name: "Đã mở gần đây" })).toBeTruthy());
    expect(daGui()).toEqual([{ viec: "mo", loai: "sgk", khoa: s.id }]);
    expect(document.body.textContent).toMatch(/Đã mở ngày \d\d\/\d\d/);
    expect(document.body.textContent).not.toMatch(/đã đọc/i);
  });
  it("ghi hỏng ⇒ không hiện vào mục đã mở, báo bằng lời", async () => {
    tra = hong("CHUA_LUU_DUOC");
    dungLop4();
    fireEvent.click(link());
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/chưa ghi được/));
    expect(screen.queryByRole("heading", { name: "Đã mở gần đây" })).toBeNull();
  });
});

describe("[PTS-KE-04] đọc ebook trong cổng", () => {
  const sau = () => fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
  const trinhDoc = () => screen.findByRole("region", { name: `Trình đọc: ${E1.tieuDe}` }, { timeout: 10_000 });
  it("«Đọc tiếp» mở đúng trang đã lưu, không đòi phường/xã; lật nhiều trang gom thành một lượt lưu; đóng sách gửi nốt", async () => {
    dung({ ke: [muc({ moLuc: "2026-12-27T01:00:00.000Z", trang: 12 })] });
    fireEvent.click(screen.getAllByRole("button", { name: `Đọc tiếp ${E1.tieuDe}, trang 12` })[0]!);
    await trinhDoc();
    expect(screen.getByAltText(`Trang 12 — ${E1.tieuDe}`).getAttribute("src")).toBe("/api/tu-sach/trang/1/12");
    await waitFor(() => expect(daGui()).toEqual([{ viec: "mo", loai: "ebook", khoa: "1", trang: 12 }]));
    vi.useFakeTimers();
    sau();
    sau();
    await act(() => vi.advanceTimersByTimeAsync(1600));
    expect(daGui().map((x) => x.trang)).toEqual([12, 14]);
    expect(screen.getByTestId("trang-thai-luu-trang").textContent).toMatch(/Đã lưu trang 14/);
    sau();
    fireEvent.click(screen.getByRole("button", { name: "Đóng sách" }));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(daGui().map((x) => x.trang)).toEqual([12, 14, 15]);
    expect(screen.queryByRole("region", { name: /Trình đọc/ })).toBeNull();
    expect(screen.getAllByText("Đang đọc trang 15/29").length).toBeGreaterThan(0);
  });
  it("lưu trang hỏng ⇒ vẫn đọc được, nói chưa lưu, nhãn «đang đọc» giữ trang cũ; «Lưu lại» gửi lại", async () => {
    tra = hong("CHUA_LUU_DUOC");
    dung({ ke: [muc({ moLuc: "2026-12-27T01:00:00.000Z", trang: 5 })] });
    fireEvent.click(screen.getAllByRole("button", { name: /^Đọc tiếp/ })[0]!);
    await trinhDoc();
    sau();
    await waitFor(() => expect(screen.getByText("Chưa lưu được trang đang đọc.")).toBeTruthy(), { timeout: 4000 });
    expect(screen.getAllByText("Đang đọc trang 5/29").length).toBeGreaterThan(0);
    await waitFor(() => expect(daGui().at(-1).trang).toBe(6), { timeout: 4000 });
    tra = ok;
    fireEvent.click(await screen.findByRole("button", { name: "Lưu lại" }));
    await waitFor(() => expect(screen.getByText(/Đã lưu trang 6/)).toBeTruthy());
  });
});

describe("[PTS-KE-06] «Đọc tiếp» ở đầu trang", () => {
  const dau = () => screen.queryByRole("region", { name: "Đọc tiếp" });
  it("chỉ cuốn có trang đang đọc thật; mới đọc đứng trước, tối đa hai cuốn", () => {
    const luc = (n: number) => `2026-12-2${n}T01:00:00.000Z`;
    dung({
      ke: [
        muc({ khoa: "1", moLuc: luc(1), trang: 12 }),
        muc({ khoa: "2", moLuc: luc(3), trang: 5 }),
        muc({ khoa: "3", moLuc: luc(4), trang: 1 }),
        muc({ khoa: "4", moLuc: luc(2), trang: 7 }),
        muc({ khoa: "5", yeuThichLuc: luc(5), trang: null }),
      ],
    });
    const nut = within(dau()!).getAllByRole("button");
    expect(nut.map((b) => b.getAttribute("aria-label"))).toEqual([`Đọc tiếp ${EBOOKS[1]!.tieuDe}, trang 5`, `Đọc tiếp ${EBOOKS[3]!.tieuDe}, trang 7`]);
    expect(dau()!.textContent).toContain(`Đang ở trang 5 trên ${EBOOKS[1]!.soTrang}`);
  });
  it("kệ trống hoặc chỉ có yêu thích ⇒ không khối «Đọc tiếp», không lịch sử giả; kệ có hướng dẫn", () => {
    dung();
    expect(dau()).toBeNull();
    expect(screen.getByText(/Kệ còn trống. Bấm hình trái tim/)).toBeTruthy();
    cleanup();
    dung({ ke: [muc({ yeuThichLuc: "2026-12-27T01:00:00.000Z" })] });
    expect(dau()).toBeNull();
    expect(screen.queryByRole("heading", { name: "Đã mở gần đây" })).toBeNull();
    expect(daGui()).toEqual([]);
  });
});

describe("[PTS-KE-05] lối vào bộ quà Tủ sách", () => {
  const bo = (o: Partial<BoTrongKho>): BoTrongKho => ({
    nguon: "tu-sach",
    ten: "Nhà phát minh nhí",
    moTa: "m",
    duocCap: true,
    mon: [{ id: "tro-choi-mo-rong", ten: "Màn Robot nâng cao", moTa: "", loai: "choi", quyMo: "5 màn", href: "/portal/qua-tang/tu-sach/tro-choi-mo-rong" }],
    duongNhan: null,
    ...o,
  });
  const v = () => vung(/Câu đố và trò chơi/);
  it("đã nhận ⇒ mở thẳng món, nói rõ tiến độ chơi ở trình duyệt, không có con số tiến độ", () => {
    dung({ boQua: bo({}) });
    expect(v().getByText("Đã nhận")).toBeTruthy();
    expect(v().getByRole("link", { name: /Màn Robot nâng cao/ }).getAttribute("href")).toBe("/portal/qua-tang/tu-sach/tro-choi-mo-rong");
    expect(v().getByText(/nhớ trên trình duyệt đang dùng/)).toBeTruthy();
  });
  it("chưa nhận ⇒ món không phải liên kết, dẫn tới kho; kho không bày bộ ⇒ không vẽ gì", () => {
    dung({ boQua: bo({ duocCap: false, duongNhan: "/x" }) });
    expect(v().getByText("Chưa nhận")).toBeTruthy();
    expect(v().getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["Nhận trong kho quà", "/portal/qua-tang"]]);
    cleanup();
    dung();
    expect(screen.queryByRole("region", { name: /Câu đố và trò chơi/ })).toBeNull();
  });
});
