// @vitest-environment jsdom
/**
 * [PTS-UI-*] «Tủ sách gia đình» ở CỔNG PHỤ HUYNH (dựng THẬT giao diện + view-model; fetch được giả). Kệ, tìm, đọc, bộ quà: `tu-sach-ke-va-doc.test.tsx`.
 *   [PTS-UI-01] dựng được: 20 ebook, 6 chủ đề + «Tất cả», sách giáo khoa theo lớp; tab «Lớp của <con>» mở đúng lớp con khai; mỗi cuốn SGK trỏ ĐÚNG địa chỉ cuốn đó
 *   [PTS-UI-02] «Tải» chạy ngay, màn không hỏi phường/xã, email, SĐT (Owner 29/12/2026) · [PTS-UI-03] nhóm «Cho con», bìa thật
 *   [PTS-UI-04] lỗi tải: chưa có tệp / mạng đứt ⇒ báo bằng lời, không điều hướng
 *   [PTS-UI-05] đầu trang: gợi ý theo lớp con đã khai, không khai ⇒ gợi ý chung, không gán lớp · [PTS-UI-06] cuốn chọn ở trang công khai mở đúng cuốn
 *   [PTS-CSS] `cssSangObject` chuyển chuỗi CSS của thiết kế sang object style của React
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { EBOOKS } from "@/lib/tu-sach/ebook";
import { SGK } from "@/lib/tu-sach/sgk";
import { REVIEW_SACH } from "@/lib/tu-sach/review";
import { ghiSachDaChon, type SachChon } from "@/lib/tu-sach/sach-dang-chon";
import { sachLenKe } from "@/components/public/tu-sach/v2/bia-sach";
import { TuSachCong } from "./tu-sach-cong";
import { cssSangObject } from "./vm";

let fetchMock: ReturnType<typeof vi.fn>;
let assign: ReturnType<typeof vi.fn>;

const dung = (o: { lop?: { ten: string; lop: number }[] } = {}) =>
  render(<TuSachCong lopCuaCon={o.lop ?? []} keSach={[]} boQua={null} />);
const goiTai = () => fetchMock.mock.calls.filter((c) => String(c[0]).startsWith("/api/portal/tu-sach/tai"));

beforeEach(() => {
  fetchMock = vi.fn(async (url: string) => {
    if (String(url).startsWith("/api/portal/tu-sach/tai")) return { ok: true, json: async () => ({ ok: true, url: "https://r2.example/sach.pdf?sig=1" }) } as Response;
    return { ok: true, json: async () => ({ ok: true }) } as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  assign = vi.fn();
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, assign } });
  window.sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("[PTS-UI-01] dựng cả màn", () => {
  it("20 ebook, bộ lọc chủ đề, sách giáo khoa đúng lớp, liên kết đúng cuốn", () => {
    dung({ lop: [{ ten: "Bé An", lop: 3 }, { ten: "Bé Na", lop: 7 }] });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/Tủ sách gia đình/);
    expect(screen.getAllByRole("button", { name: /^Tải / })).toHaveLength(EBOOKS.length);
    expect(screen.getAllByRole("tab").length).toBeGreaterThanOrEqual(7 + 12); // 7 bộ lọc + 12 lớp
    // mở đúng lớp của con đầu tiên (lớp 3)
    const lop3 = SGK.filter((s) => s.lop === 3);
    const linkTrong = (lop: number) => within(screen.getByRole("region", { name: `Sách giáo khoa lớp ${lop}` })).getAllByRole("link", { name: /trang NXB Giáo dục/ });
    const lienKet = linkTrong(3);
    expect(lienKet).toHaveLength(lop3.length);
    expect(lienKet.map((a) => a.getAttribute("href"))).toEqual(lop3.map((s) => s.url));
    expect(lienKet.every((a) => a.getAttribute("target") === "_blank" && /noopener/.test(a.getAttribute("rel") ?? ""))).toBe(true);
    // đổi sang lớp của con thứ hai
    fireEvent.click(screen.getByRole("button", { name: /Lớp của Bé Na \(lớp 7\)/ }));
    expect(linkTrong(7)).toHaveLength(SGK.filter((s) => s.lop === 7).length);
  });
  it("lọc theo chủ đề rồi quay lại «Tất cả»", () => {
    dung();
    const n = EBOOKS.filter((e) => e.chuDe === "Gia đình").length;
    fireEvent.click(screen.getByRole("tab", { name: "Gia đình" }));
    expect(screen.getAllByRole("button", { name: /^Tải / })).toHaveLength(n);
    fireEvent.click(screen.getByRole("tab", { name: "Tất cả" }));
    expect(screen.getAllByRole("button", { name: /^Tải / })).toHaveLength(EBOOKS.length);
  });
});

describe("[PTS-UI-02] tải ngay, không khai thêm gì", () => {
  it("không ô hỏi phường/xã, email hay SĐT; «Tải» xin link ở API cổng phụ huynh rồi chuyển tới link", async () => {
    dung();
    expect(document.body.textContent).not.toMatch(/phường\/xã|số điện thoại|email/i);
    expect(screen.getAllByRole("textbox")).toHaveLength(1); // chỉ ô tìm sách
    fireEvent.click(screen.getByRole("button", { name: `Tải ${EBOOKS[6]!.tieuDe}` }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://r2.example/sach.pdf?sig=1"));
    expect(goiTai()[0]![0]).toBe(`/api/portal/tu-sach/tai/${EBOOKS[6]!.so}`);
  });
});

describe("[PTS-UI-03] sách cho con, bìa thật", () => {
  it("«Cho con» và «Cho ba mẹ» chia trọn 20 cuốn; mỗi thẻ có đúng ảnh bìa của cuốn", () => {
    dung();
    const dem = () => screen.getAllByRole("button", { name: /^Tải / }).length;
    fireEvent.click(screen.getByRole("tab", { name: "Cho con" }));
    const con = dem();
    expect(con).toBe(EBOOKS.filter((e) => e.doiTuong.startsWith("Học sinh")).length);
    expect(document.querySelector('img[src="/tu-sach/bia/8.jpg"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Cho ba mẹ" }));
    expect(dem() + con).toBe(EBOOKS.length);
  });
});

describe("[PTS-UI-04] lỗi khi tải", () => {
  it("chưa có tệp ⇒ báo «đang được cập nhật», không điều hướng", async () => {
    fetchMock.mockImplementation(async () => ({ ok: false, json: async () => ({ ok: false, loi: "CHUA_CO_TEP" }) }) as Response);
    dung();
    fireEvent.click(screen.getByRole("button", { name: `Tải ${EBOOKS[1]!.tieuDe}` }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/đang được cập nhật/));
    expect(assign).not.toHaveBeenCalled();
  });
  it("mạng đứt ⇒ báo bằng lời", async () => {
    fetchMock.mockImplementation(async () => {
      throw new Error("offline");
    });
    dung();
    fireEvent.click(screen.getByRole("button", { name: `Tải ${EBOOKS[1]!.tieuDe}` }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Mạng đang chập chờn/));
  });
});

describe("[PTS-UI-05] gợi ý ở đầu trang", () => {
  it("có lớp khai ⇒ «Hợp với lớp N» cho từng lớp, đúng sách của lớp đó; không gợi ý chung", () => {
    dung({ lop: [{ ten: "Bé An", lop: 3 }, { ten: "Bé Na", lop: 7 }, { ten: "Bé Bo", lop: 3 }] });
    for (const l of [3, 7]) {
      const lk = within(screen.getByRole("region", { name: `Hợp với lớp ${l}` })).getAllByRole("link");
      expect(lk.map((a) => a.getAttribute("href"))).toEqual(sachLenKe(l, 3).map((s) => s.url));
    }
    expect(screen.getAllByRole("region", { name: /^Hợp với lớp/ })).toHaveLength(2);
    expect(screen.queryByRole("region", { name: "Nên mở trước" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Đọc tiếp" })).toBeNull();
  });
  it("không khai lớp ⇒ gợi ý chung, không gán lớp 4; sách giáo khoa hiện mọi lớp, không giấu cuốn nào", () => {
    dung();
    expect(screen.queryByRole("region", { name: /^Hợp với lớp/ })).toBeNull();
    const chung = within(screen.getByRole("region", { name: "Nên mở trước" })).getAllByRole("button");
    expect(chung.map((b) => b.getAttribute("aria-label"))).toEqual(REVIEW_SACH.map((r) => `Mở đọc ${EBOOKS.find((e) => e.so === r.so)!.tieuDe}`));
    expect(screen.getByRole("region", { name: "Sách giáo khoa lớp 1–12" }).textContent).toContain(`${SGK.length} cuốn`);
    expect(screen.getByRole("tab", { name: "Mọi lớp" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getAllByRole("button", { name: /^Tải / })).toHaveLength(EBOOKS.length);
  });
});

describe("[PTS-UI-06] cuốn chọn ở trang công khai", () => {
  const ve = (sachChon: SachChon | null = null) => render(<TuSachCong lopCuaCon={[]} keSach={[]} boQua={null} sachChon={sachChon} />);
  const vuaChon = () => within(screen.getByRole("region", { name: "Cuốn ba mẹ vừa chọn" }));
  const trinhDoc = (so: number) => screen.findByRole("region", { name: `Trình đọc: ${EBOOKS.find((e) => e.so === so)!.tieuDe}` }, { timeout: 10_000 });

  it("ebook nhớ trong tab ⇒ mở đúng cuốn, và chỉ một lần", async () => {
    ghiSachDaChon("4");
    ve();
    await trinhDoc(4);
    expect(vuaChon().getByRole("button", { name: `Mở đọc ${EBOOKS[3]!.tieuDe}` })).toBeTruthy();
    cleanup();
    ve();
    expect(screen.queryByRole("region", { name: "Cuốn ba mẹ vừa chọn" })).toBeNull();
  });
  it("mã trên địa chỉ thắng mã nhớ trong tab, và mã cũ bị bỏ", async () => {
    ghiSachDaChon("4");
    ve({ loai: "ebook", khoa: "11" });
    await trinhDoc(11);
    expect(window.sessionStorage.getItem("sata.tu-sach.sach.v1")).toBeNull();
  });
  it("sách giáo khoa ⇒ đưa đúng cuốn lên đầu với liên kết NXB, không tự mở tab hay trình đọc", () => {
    const s = SGK.find((x) => x.lop === 9)!;
    const mo = vi.spyOn(window, "open");
    ve({ loai: "sgk", khoa: s.id });
    expect(vuaChon().getByRole("link").getAttribute("href")).toBe(s.url);
    expect(screen.queryByRole("region", { name: /^Trình đọc/ })).toBeNull();
    expect(mo).not.toHaveBeenCalled();
  });
  it("không chọn cuốn nào ⇒ không có khối, không mở gì", () => {
    ve();
    expect(screen.queryByRole("region", { name: "Cuốn ba mẹ vừa chọn" })).toBeNull();
  });
});

describe("[PTS-CSS] cssSangObject", () => {
  it("kebab → camel, bỏ ô trống, giữ giá trị có dấu hai chấm/dấu phẩy", () => {
    expect(cssSangObject("flex: none; border-radius: 10px 14px; background: #620c8b; ;")).toEqual({ flex: "none", borderRadius: "10px 14px", background: "#620c8b" });
    expect(cssSangObject("font-family: 'Bitter', Georgia, serif; box-shadow: inset 6px 0 0 rgba(0,0,0,0.18)")).toEqual({ fontFamily: "'Bitter', Georgia, serif", boxShadow: "inset 6px 0 0 rgba(0,0,0,0.18)" });
  });
});
