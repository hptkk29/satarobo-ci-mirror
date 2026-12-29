// @vitest-environment jsdom
/**
 * [TS-UI-*] Trang «Tủ sách gia đình» (dựng THẬT: giao diện sinh từ artifact + view-model + hộp «để lại thông tin»; fetch được giả).
 *   [TS-UI-01] dựng được cả trang: 20 ebook, hero, không còn lời hứa «vở bài tập» mà dữ liệu không có
 *   [TS-UI-02] lọc ebook theo chủ đề
 *   [TS-UI-03] ngăn SGK: 237 cuốn theo lớp; «Đọc» mở trang NXBGD ở thẻ mới (noopener); KHÔNG có nút «Tải»; tìm theo tên
 *   [TS-UI-04] hotfix 02/12: KHÔNG còn nút «Tải PDF» / «Tải toàn bộ» / «Tải phần này»; không gọi /api/tu-sach/tai ở bất kỳ thao tác nào (đã hoặc chưa để lại thông tin)
 *   [TS-UI-05] đọc thử: chưa để lại thông tin ⇒ trang ngoài 1/4 mở hộp; không còn lời hứa «tải» trong chữ của trang
 *   [TS-UI-06] trình đọc: trang bìa → trang kế dùng ảnh thật; zoom 50–400%; hỏi đáp mở/đóng
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DOC_TRON_SACH, EBOOKS, soTrangDocThu } from "@/lib/tu-sach/ebook";
import { SGK } from "@/lib/tu-sach/sgk";
import { TuSachTrang } from "./tu-sach-trang";

const DM = { ok: true, thanhPho: ["Tp Đà Nẵng"], macDinh: "Tp Đà Nẵng", phuong: ["Phường Hải Châu"] };
let fetchMock: ReturnType<typeof vi.fn>;
let assign: ReturnType<typeof vi.fn>;
let open: ReturnType<typeof vi.fn>;

const dung = (daMo = false) => render(<TuSachTrang daMoKhoa={daMo} />);
const goiTai = () => fetchMock.mock.calls.filter((c) => String(c[0]).startsWith("/api/tu-sach/tai"));

beforeEach(() => {
  fetchMock = vi.fn(async (url: string) => {
    if (String(url).includes("/dia-chi")) return { ok: true, json: async () => DM } as Response;
    if (String(url).startsWith("/api/tu-sach/tai")) return { ok: true, json: async () => ({ ok: true, url: "https://r2.example/sach.pdf?sig=1" }) } as Response;
    return { ok: true, json: async () => ({ ok: true }) } as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  assign = vi.fn();
  open = vi.fn();
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, assign } });
  vi.stubGlobal("open", open);
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("[TS-UI-01] dựng cả trang", () => {
  it("20 ebook với bìa + nút đọc thử (không nút tải); tiêu đề trang; không còn lời hứa «sách giáo khoa và vở bài tập»", () => {
    dung();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/Tủ sách gia đình/);
    expect(screen.getAllByRole("button", { name: /^Đọc ebook / })).toHaveLength(20);
    expect(screen.queryAllByRole("button", { name: /Tải/ })).toEqual([]);
    expect(screen.getByAltText(`Bìa ebook “${EBOOKS[0]!.tieuDe}”`).getAttribute("src")).toBe("/tu-sach/bia/1.jpg");
    expect(document.body.textContent).not.toMatch(/sách giáo khoa và vở bài tập|SGK và vở bài tập|vở bài tập theo lớp/i);
  });
});

describe("[TS-UI-02] lọc chủ đề", () => {
  it("chọn «Gia đình» ⇒ chỉ ebook chủ đề đó", () => {
    dung();
    const n = EBOOKS.filter((e) => e.chuDe === "Gia đình").length;
    fireEvent.click(screen.getByRole("button", { name: /^Gia đình/ }));
    expect(screen.getAllByRole("button", { name: /^Đọc ebook / })).toHaveLength(n);
    expect(document.body.textContent).toMatch(new RegExp(`Gia đình · ${n} cuốn`));
    fireEvent.click(screen.getByRole("button", { name: /^Tất cả/ }));
    expect(screen.getAllByRole("button", { name: /^Đọc ebook / })).toHaveLength(20);
  });
});

describe("[TS-UI-03] ngăn sách giáo khoa", () => {
  const sangSgk = () => fireEvent.click(screen.getByRole("tab", { name: /Sách giáo khoa/ }));
  it("mặc định lớp 3: đủ số cuốn của lớp; «Đọc» mở NXBGD thẻ mới; không có nút Tải", () => {
    dung();
    sangSgk();
    const lop3 = SGK.filter((b) => b.lop === 3);
    const nutDoc = screen.getAllByRole("button", { name: /tại Nhà xuất bản Giáo dục Việt Nam$/ });
    expect(nutDoc.length).toBeGreaterThanOrEqual(lop3.length); // mỗi sách: nút bìa + nút «Đọc»
    const danhSach = document.querySelector("ul.ts-books") as HTMLElement;
    expect(danhSach.querySelectorAll("li.ts-book")).toHaveLength(lop3.length);
    expect(Array.from(danhSach.querySelectorAll("button")).filter((b) => /Tải/.test(b.textContent ?? "") || /Tải/.test(b.getAttribute("aria-label") ?? ""))).toEqual([]);
    fireEvent.click(screen.getAllByRole("button", { name: "Đọc" })[0]!);
    expect(open).toHaveBeenCalledTimes(1);
    const [url, , feat] = open.mock.calls[0]!;
    expect(String(url)).toMatch(/^https:\/\/taphuan\.nxbgd\.vn\//);
    expect(feat).toContain("noopener");
  });
  it("đổi lớp ⇒ danh sách đổi theo; tìm «toán» ⇒ chỉ sách Toán; không khớp ⇒ nói rõ", () => {
    dung();
    sangSgk();
    fireEvent.click(screen.getByRole("button", { name: "Lớp 10" }));
    expect(document.body.textContent).toMatch(new RegExp(`${SGK.filter((b) => b.lop === 10).length} cuốn sách giáo khoa`));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "toan" } });
    const lop10Toan = SGK.filter((b) => b.lop === 10 && /toán/i.test(b.ten)).length;
    expect(document.body.textContent).toMatch(new RegExp(`${lop10Toan} cuốn sách giáo khoa khớp`));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzzzqq" } });
    expect(screen.getByText(/Chưa thấy cuốn nào khớp với “zzzzqq”/)).toBeTruthy();
  });
});

describe("[TS-UI-04] không còn đường tải trực tiếp", () => {
  it.each([false, true])("daMoKhoa=%s: không nút «Tải…» nào ở danh sách, trình đọc lẫn bảng các phần; không gọi /api/tu-sach/tai", (daMoKhoa) => {
    dung(daMoKhoa);
    expect(screen.queryAllByRole("button", { name: /Tải/ })).toEqual([]);
    fireEvent.click(screen.getAllByRole("button", { name: /^Đọc ebook / })[4]!);
    expect(screen.queryByRole("button", { name: /Tải/ })).toBeNull();
    // Bảng «Các phần của sách» đã gỡ (Owner 18/12/2026 — đọc trọn sách, không xem theo phần).
    expect(screen.queryByRole("button", { name: "Các phần của sách" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/Tải PDF|Tải toàn bộ|Tải phần này|Tải theo từng phần|· PDF/);
    expect(goiTai()).toHaveLength(0);
    expect(assign).not.toHaveBeenCalled();
  });
});

describe("[TS-UI-05] chữ của trang không hứa «tải»", () => {
  it("hero, hỏi đáp và bước hướng dẫn không còn lời hứa tải về / tải PDF", () => {
    dung(false);
    const chu = document.body.textContent ?? "";
    expect(chu).not.toMatch(/tải về|Tải về|tải PDF|Tải PDF|tải sách|Tải sách|tải được mọi cuốn/);
  });
});

describe("[TS-UI-07] đọc TRỌN sách — không còn cổng đọc thử 1/4 (Owner 18/12/2026)", () => {
  const e2 = EBOOKS[1]!;
  const gioiHan = soTrangDocThu(e2.soTrang);
  const mo = () => fireEvent.click(screen.getAllByRole("button", { name: /^Đọc ebook / })[1]!);
  const sau = () => fireEvent.click(screen.getByRole("button", { name: /Trang sau/i }));
  const anhHienTai = () => (document.querySelector(".reader img[alt^=\"Trang \"]") as HTMLImageElement | null)?.getAttribute("src") ?? null;
  it("hằng DOC_TRON_SACH bật", () => {
    expect(DOC_TRON_SACH).toBe(true);
  });
  it("CHƯA để lại thông tin: lật qua mốc 1/4 tới TRANG CUỐI, không hộp «để lại thông tin»", () => {
    dung(false);
    mo();
    for (let i = 1; i <= gioiHan; i++) sau();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(anhHienTai()).toBe(`/api/tu-sach/trang/2/${gioiHan + 1}`);
    for (let i = gioiHan + 1; i < e2.soTrang + 3; i++) sau();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(anhHienTai()).toBe(`/api/tu-sach/trang/2/${e2.soTrang}`);
  });
  it("trình đọc chỉ vẽ ẢNH trang thật — không còn «trang giả» (thanh màu, dòng kẻ, «Hình minh hoạ») đè lên", () => {
    dung(false);
    mo();
    sau();
    expect(document.querySelector(".rd-page [class^=\"rd-pg-\"]")).toBeNull();
    expect(document.body.textContent).not.toMatch(/Hình minh hoạ|Mở một phần để xem trước/);
  });
});

describe("[TS-UI-06] trình đọc + hỏi đáp", () => {
  it("mở cuốn 2: trang bìa dùng ảnh bìa; sang trang 2 dùng ảnh thật của máy chủ", () => {
    dung();
    fireEvent.click(screen.getAllByRole("button", { name: /^Đọc ebook / })[1]!);
    expect(screen.getByAltText("Trang bìa").getAttribute("src")).toBe("/tu-sach/bia/2.jpg");
    fireEvent.click(screen.getByRole("button", { name: /Trang sau/i }));
    expect((screen.getByAltText(/^Trang 2 — /) as HTMLImageElement).getAttribute("src")).toBe("/api/tu-sach/trang/2/2");
  });
  it("phóng to/thu nhỏ trong khoảng 50–400%, «Vừa khung» về 100%", () => {
    dung();
    const zoomDe = () => document.querySelector(".rd-foot b")!.textContent;
    const nutTo = screen.getByRole("button", { name: /Phóng to/i });
    const nutNho = screen.getByRole("button", { name: /Thu nhỏ/i });
    expect(zoomDe()).toBe("100%");
    fireEvent.click(nutTo);
    expect(zoomDe()).toBe("125%");
    for (let i = 0; i < 20; i++) fireEvent.click(nutTo);
    expect(zoomDe()).toBe("400%");
    for (let i = 0; i < 30; i++) fireEvent.click(nutNho);
    expect(zoomDe()).toBe("50%");
    fireEvent.click(screen.getByRole("button", { name: /Vừa khung/ }));
    expect(zoomDe()).toBe("100%");
  });
  it("hỏi đáp: mở một câu thì đóng câu khác", () => {
    dung();
    const cau = screen.getAllByRole("button", { expanded: false }).filter((b) => /Tủ sách có những sách gì|Đọc trên điện thoại/.test(b.textContent ?? ""));
    fireEvent.click(cau[0]!);
    expect(screen.getByText(/Hai ngăn: 20 ebook/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Đọc trên điện thoại có rõ không/ }));
    expect(screen.queryByText(/Hai ngăn: 20 ebook/)).toBeNull();
    expect(screen.getAllByText(/chụm hai ngón hoặc bấm nút/).length).toBeGreaterThan(0);
  });
});
