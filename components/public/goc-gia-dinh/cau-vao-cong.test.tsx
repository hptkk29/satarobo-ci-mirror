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
import { CAU_DANG_NHAP_GOOGLE, VAN_BAN_NHAN_BANG_TAI_KHOAN } from "@/lib/goc-gia-dinh/qua-tai-khoan-hop-dong";
import { danhDauVuaBam, dichVaoCong, layDauVuaBam, layDuongVe, type QuaVaoCong } from "@/lib/goc-gia-dinh/vao-cong";
import { ghiSachDaChon, laySachDaChon } from "@/lib/tu-sach/sach-dang-chon";
import { CauVaoCong } from "./cau-vao-cong";
import { CungCapTaiKhoan } from "./tai-khoan-context";
import { VaoCongGoogle } from "./vao-cong-google";

const PH: TaiKhoanTrang = { kieu: "phu-huynh", daCo: [], conThe: false };
const KHACH: TaiKhoanTrang = { kieu: "khach", google: { kieu: "gui" }, email: true };
let sang: ReturnType<typeof vi.fn>;
const datHost = (hostname: string) => Object.defineProperty(window, "location", { configurable: true, value: { hostname, pathname: "/tu-sach", search: "", origin: `https://${hostname}`, href: `https://${hostname}/`, replace: sang } });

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

const cau = (tk: TaiKhoanTrang, qua: QuaVaoCong = "tu-sach") =>
  render(
    <CungCapTaiKhoan giaTri={tk}>
      <CauVaoCong qua={qua}>
        <p>trang giới thiệu</p>
      </CauVaoCong>
    </CungCapTaiKhoan>,
  );

describe("[VCG-SACH] cuốn đang chọn trước khi đăng nhập", () => {
  it("nằm trong tab ⇒ gắn vào đích, đọc một lần; chỉ Tủ sách dùng", async () => {
    ghiSachDaChon("7");
    cau(PH, "suc-khoe");
    await waitFor(() => expect(sang).toHaveBeenCalledWith("https://hocvien.satarobo.vn/suc-khoe"));
    cleanup();
    cau(PH);
    await waitFor(() => expect(sang).toHaveBeenCalledWith("https://hocvien.satarobo.vn/tu-sach?sach=7"));
    expect(laySachDaChon()).toBeNull();
  });
});

describe("[VCG-01] chặng chuyển tiếp", () => {
  it.each([
    ["satarobo.vn", "tu-sach", "https://hocvien.satarobo.vn/tu-sach"],
    ["satarobo.vn", "suc-khoe", "https://hocvien.satarobo.vn/suc-khoe"],
    ["test.satarobo.vn", "suc-khoe", "https://test.satarobo.vn/portal/suc-khoe"],
    ["localhost", "tu-sach", "/portal/tu-sach"],
    ["satarobo.vn", "disc", "https://hocvien.satarobo.vn/disc"],
    ["test.satarobo.vn", "disc", "https://test.satarobo.vn/portal/disc"],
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
  it.each([
    ["satarobo.vn", "12", "https://hocvien.satarobo.vn/tu-sach?sach=12"],
    ["localhost", "12", "/portal/tu-sach?sach=12"],
    ["satarobo.vn", "12&vao=x", "https://hocvien.satarobo.vn/tu-sach"],
    ["satarobo.vn", "//la.vn", "https://hocvien.satarobo.vn/tu-sach"],
    ["satarobo.vn", "3030400028", "https://hocvien.satarobo.vn/tu-sach?sach=3030400028"],
  ])("%s · mã sách «%s» ⇒ %s (chỉ chữ số đi tiếp)", async (host, sach, dich) => {
    datHost(host);
    h.qs = new URLSearchParams({ vao: "cong", sach }).toString();
    cau(PH);
    await waitFor(() => expect(sang).toHaveBeenCalledWith(dich));
  });
  it("đích sau đăng nhập mang mã sách; giá trị lạ bị bỏ", () => {
    expect(dichVaoCong("tu-sach", { sach: 7 })).toBe("/tu-sach?vao=cong&sach=7");
    for (const la of ["7a", "-1", "1234567890123", " 7", null, undefined]) expect(dichVaoCong("tu-sach", { sach: la })).toBe("/tu-sach?vao=cong");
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
    // Câu Owner chốt nguyên văn 31/12/2026.
    expect(CAU_DANG_NHAP_GOOGLE).toBe("Đăng nhập để lưu bộ quà và tiếp tục khám phá Góc gia đình. SataRobo ghi nhận tên, email và số điện thoại (nếu có) trên tài khoản của ba mẹ để quản lý bộ quà.");
    expect(screen.getByText(CAU_DANG_NHAP_GOOGLE)).toBeTruthy();
    fireEvent.click(screen.getByText("Hoàn toàn miễn phí"));
    expect(h.suKien).not.toHaveBeenCalled();
    bam(screen.getByRole("button", { name: /Khám phá toàn bộ Tủ sách với Google/ }));
    expect(h.suKien.mock.calls).toEqual([["portal_cta_click", { tinhNang: "tu-sach" }], ["auth_start", { tinhNang: "tu-sach" }]]);
    expect(layDauVuaBam("tu-sach")).toBe(true);
    expect(layDuongVe()).toBe("/tu-sach");
  });
  it("Điều khoản / Chính sách ⇒ không đo, không đánh dấu; lối email ⇒ vẫn ghi quà sau đăng nhập nhưng không tính là bấm Google", () => {
    nut(KHACH);
    bam(screen.getByRole("link", { name: "Điều khoản" }));
    bam(screen.getByRole("link", { name: "Chính sách bảo mật" }));
    expect(layDauVuaBam("tu-sach")).toBe(false);
    bam(screen.getByRole("link", { name: /Tiếp tục bằng email/ }));
    expect(h.suKien.mock.calls).toEqual([["portal_cta_click", { tinhNang: "tu-sach" }]]);
    expect(layDuongVe()).toBeNull();
    expect(layDauVuaBam("tu-sach")).toBe(true);
  });
  it("chưa bật Google ⇒ nút chính dẫn tới đăng nhập vẫn tính là bấm đăng nhập", () => {
    nut({ kieu: "khach", google: null, email: true });
    bam(screen.getByRole("link", { name: "Khám phá toàn bộ Tủ sách" }));
    expect(h.suKien.mock.calls).toEqual([["portal_cta_click", { tinhNang: "tu-sach" }], ["auth_start", { tinhNang: "tu-sach" }]]);
  });
  it("không mời quà ⇒ không in câu, không đánh dấu (không tự ghi gì vào tài khoản)", () => {
    nut(KHACH, false);
    expect(screen.queryByText(CAU_DANG_NHAP_GOOGLE)).toBeNull();
    bam(screen.getByRole("button", { name: /với Google/ }));
    expect(layDauVuaBam("tu-sach")).toBe(false);
  });
  it("đã đăng nhập ⇒ không tính là một lần bấm đăng nhập; câu dùng dữ liệu bỏ vế «Đăng nhập để…»", () => {
    nut(PH);
    expect(screen.getByText(VAN_BAN_NHAN_BANG_TAI_KHOAN.xuLy)).toBeTruthy();
    expect(screen.queryByText(CAU_DANG_NHAP_GOOGLE)).toBeNull();
    bam(screen.getByRole("link", { name: "Mở Tủ sách của gia đình" }));
    expect(h.suKien.mock.calls).toEqual([["portal_cta_click", { tinhNang: "tu-sach" }]]);
    expect(layDuongVe()).toBeNull();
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
