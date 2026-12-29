// @vitest-environment jsdom
/**
 * [VCG-*] Đường «xem giá trị → Google → vào thẳng module trong Cổng» của Tủ sách / Sức khỏe (Owner 29/12/2026, AUTH-01).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ qs: "", nhan: vi.fn(), suKien: vi.fn() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(h.qs) }));
vi.mock("@/lib/goc-gia-dinh/dung-qua-tai-khoan", () => ({ nhanQuaVaoTaiKhoan: h.nhan }));
vi.mock("@/lib/goc-gia-dinh/su-kien", () => ({ ghiSuKien: h.suKien }));

import type { TaiKhoanTrang } from "@/lib/goc-gia-dinh/tai-khoan-trang";
import { VAN_BAN_NHAN_BANG_TAI_KHOAN } from "@/lib/goc-gia-dinh/qua-tai-khoan-hop-dong";
import { danhDauVuaBam, layDauVuaBam } from "@/lib/goc-gia-dinh/vao-cong";
import { CauVaoCong } from "./cau-vao-cong";
import { CungCapTaiKhoan } from "./tai-khoan-context";
import { VaoCongGoogle } from "./vao-cong-google";

const PH: TaiKhoanTrang = { kieu: "phu-huynh", daCo: [], conThe: false };
const KHACH: TaiKhoanTrang = { kieu: "khach", google: { kieu: "gui" }, email: true };
let sang: ReturnType<typeof vi.fn>;
const datHost = (hostname: string) => Object.defineProperty(window, "location", { configurable: true, value: { hostname, origin: `https://${hostname}`, href: `https://${hostname}/`, replace: sang } });

beforeEach(() => {
  h.qs = "vao=cong";
  h.nhan.mockReset().mockResolvedValue({ ok: true });
  h.suKien.mockReset();
  window.sessionStorage.clear();
  sang = vi.fn();
  datHost("satarobo.vn");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const cau = (tk: TaiKhoanTrang, qua: "tu-sach" | "suc-khoe" = "tu-sach") =>
  render(
    <CungCapTaiKhoan giaTri={tk}>
      <CauVaoCong qua={qua}>
        <p>trang giới thiệu</p>
      </CauVaoCong>
    </CungCapTaiKhoan>,
  );

describe("[VCG-01] chặng chuyển tiếp", () => {
  it.each([
    ["satarobo.vn", "tu-sach", "https://hocvien.satarobo.vn/tu-sach"],
    ["satarobo.vn", "suc-khoe", "https://hocvien.satarobo.vn/suc-khoe"],
    ["test.satarobo.vn", "suc-khoe", "https://test.satarobo.vn/portal/suc-khoe"],
    ["localhost", "tu-sach", "/portal/tu-sach"],
  ] as const)("%s · %s ⇒ %s, không vẽ lại trang giới thiệu, không ghi quà khi tab này chưa bấm nút", async (host, qua, dich) => {
    datHost(host);
    cau(PH, qua);
    expect(screen.queryByText("trang giới thiệu")).toBeNull();
    await waitFor(() => expect(sang).toHaveBeenCalledWith(dich));
    expect(h.nhan).not.toHaveBeenCalled();
    expect(h.suKien).toHaveBeenCalledWith("module_enter", { tinhNang: qua });
  });
  it("vừa bấm nút ở tab này ⇒ ghi ĐÚNG bộ quà một lần rồi mới sang; mở lại lần nữa không ghi", async () => {
    danhDauVuaBam("suc-khoe");
    cau(PH, "suc-khoe");
    await waitFor(() => expect(sang).toHaveBeenCalledTimes(1));
    expect(h.nhan.mock.calls).toEqual([["suc-khoe"]]);
    cleanup();
    cau(PH, "suc-khoe");
    await waitFor(() => expect(sang).toHaveBeenCalledTimes(2));
    expect(h.nhan).toHaveBeenCalledTimes(1);
  });
  it("ghi quà treo ⇒ sau 2,5 giây vẫn sang Cổng, chỉ sang một lần", async () => {
    vi.useFakeTimers();
    h.nhan.mockReturnValue(new Promise(() => {}));
    danhDauVuaBam("tu-sach");
    cau(PH);
    expect(sang).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2600);
    expect(sang).toHaveBeenCalledTimes(1);
  });
  it("chưa đăng nhập, hoặc không có `vao=cong` ⇒ trang giới thiệu như thường", () => {
    cau(KHACH);
    expect(screen.getByText("trang giới thiệu")).toBeTruthy();
    cleanup();
    h.qs = "";
    cau(PH);
    expect(screen.getByText("trang giới thiệu")).toBeTruthy();
    expect(sang).not.toHaveBeenCalled();
  });
  it("dấu của quà này không dùng cho quà khác, quá 30 phút thì bỏ", () => {
    danhDauVuaBam("tu-sach");
    expect(layDauVuaBam("suc-khoe")).toBe(false);
    danhDauVuaBam("tu-sach", 1_000);
    expect(layDauVuaBam("tu-sach", 1_000 + 31 * 60_000)).toBe(false);
  });
});

describe("[VCG-02] nút", () => {
  const nut = (tk: TaiKhoanTrang, coQua = true) =>
    render(
      <CungCapTaiKhoan giaTri={tk}>
        <VaoCongGoogle qua="tu-sach" nut="Khám phá toàn bộ Tủ sách với Google" nutDaVao="Mở Tủ sách của gia đình" coQua={coQua} />
      </CungCapTaiKhoan>,
    );
  const bam = (e: Element) => {
    e.addEventListener("click", (x) => x.preventDefault());
    fireEvent.click(e);
  };
  it("đang mời quà ⇒ in câu dùng dữ liệu cạnh nút, bấm thì đánh dấu; bấm vào chữ thì không", () => {
    nut(KHACH);
    expect(screen.getByText(VAN_BAN_NHAN_BANG_TAI_KHOAN.xuLy)).toBeTruthy();
    fireEvent.click(screen.getByText("Hoàn toàn miễn phí"));
    expect(h.suKien).not.toHaveBeenCalled();
    bam(screen.getByRole("button", { name: /Khám phá toàn bộ Tủ sách với Google/ }));
    expect(h.suKien.mock.calls).toEqual([["auth_start", { tinhNang: "tu-sach" }]]);
    expect(layDauVuaBam("tu-sach")).toBe(true);
  });
  it("không mời quà ⇒ không in câu, không đánh dấu (không tự ghi gì vào tài khoản)", () => {
    nut(KHACH, false);
    expect(screen.queryByText(VAN_BAN_NHAN_BANG_TAI_KHOAN.xuLy)).toBeNull();
    bam(screen.getByRole("button", { name: /với Google/ }));
    expect(layDauVuaBam("tu-sach")).toBe(false);
  });
  it("đã đăng nhập ⇒ không tính là một lần bấm đăng nhập", () => {
    nut(PH);
    bam(screen.getByRole("link", { name: "Mở Tủ sách của gia đình" }));
    expect(h.suKien).not.toHaveBeenCalled();
  });
  it("host không gửi được Google (www) ⇒ về đúng trang này ở host gốc, không rơi vào trang đăng nhập mất đích", () => {
    nut({ kieu: "khach", google: { kieu: "lien-ket", href: "https://satarobo.vn/login" }, email: true });
    expect(screen.getByRole("link", { name: /với Google/ }).getAttribute("href")).toBe("https://satarobo.vn/tu-sach?vao=cong");
  });
  it("lối email giữ đúng đích", () => {
    nut(KHACH);
    const u = new URL(screen.getByRole("link", { name: /Tiếp tục bằng email/ }).getAttribute("href")!, "https://satarobo.vn");
    expect([u.pathname, u.searchParams.get("callbackUrl"), u.searchParams.get("dang-ky")]).toEqual(["/kich-hoat", "/tu-sach?vao=cong", "1"]);
  });
});
