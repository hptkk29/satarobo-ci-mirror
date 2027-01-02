// @vitest-environment jsdom
/**
 * [QTK-UI-*] Khối nhận quà theo trạng thái tài khoản (máy chủ truyền qua `CungCapTaiKhoan`). Dựng thật; fetch + điều hướng giả.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { DUONG_DAN_API_QUA_TAI_KHOAN, LOI_MOI_TAI_KHOAN } from "@/lib/goc-gia-dinh/qua-tai-khoan-hop-dong";
import type { TaiKhoanTrang } from "@/lib/goc-gia-dinh/tai-khoan-trang";
import { layDuongVe } from "@/lib/goc-gia-dinh/vao-cong";
const doDem = vi.hoisted(() => vi.fn());
vi.mock("@/lib/goc-gia-dinh/su-kien", () => ({ ghiSuKien: doDem }));
import { KhoiNhanQua } from "./khoi-nhan-qua";
import { CungCapTaiKhoan } from "./tai-khoan-context";

const BO: BoQua = { nguon: "tu-sach", ten: "Bộ thử", moTa: "Mô tả bộ.", phienBan: "1", mon: [{ id: "a", ten: "Món A", moTa: "a", loai: "xem", quyMo: "12 trang", bat: true }] };
const PH = (o: Partial<Extract<TaiKhoanTrang, { kieu: "phu-huynh" }>> = {}): TaiKhoanTrang => ({ kieu: "phu-huynh", daCo: [], conThe: false, ...o });
const KHACH = (o: Partial<Extract<TaiKhoanTrang, { kieu: "khach" }>> = {}): TaiKhoanTrang => ({ kieu: "khach", google: { kieu: "gui" }, email: true, ...o });

let goi: ReturnType<typeof vi.fn>;
let chuyen: ReturnType<typeof vi.fn>;
const datHost = (hostname: string) => Object.defineProperty(window, "location", { configurable: true, value: { assign: chuyen, hostname, pathname: "/goc-gia-dinh/qua/tu-sach", search: "", href: `https://${hostname}/`, origin: `https://${hostname}` } });
const tra = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body }) as Response;
const dung = (giaTri: TaiKhoanTrang | null, them: { khiThanhCong?: () => void; trangRieng?: boolean; boQua?: BoQua } = {}) =>
  render(
    <CungCapTaiKhoan giaTri={giaTri}>
      <KhoiNhanQua nguCanh="ket-qua" {...them} boQua={them.boQua ?? BO} />
    </CungCapTaiKhoan>,
  );
const nut = () => screen.getByRole("button", { name: /Nhận quà vào tài khoản/ });
const coPhieu = () => screen.queryByRole("button", { name: /Đồng ý và nhận quà/ }) !== null;

beforeEach(() => {
  chuyen = vi.fn();
  doDem.mockClear();
  localStorage.clear();
  datHost("satarobo.vn");
  goi = vi.fn(async () => tra(200, { ok: true }));
  vi.stubGlobal("fetch", goi);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("[QTK-UI-01] phụ huynh đang đăng nhập", () => {
  it("không còn phiếu SĐT; một lần bấm (bấm dồn vẫn một yêu cầu, chỉ mang mã bộ) ⇒ kho quà trong Cổng", async () => {
    dung(PH());
    expect(coPhieu()).toBe(false);
    expect(document.querySelector("input")).toBeNull();
    expect(goi).not.toHaveBeenCalled();
    fireEvent.click(nut());
    fireEvent.click(screen.getByRole("button", { name: /Đang mở quà/ }));
    await waitFor(() => expect(chuyen).toHaveBeenCalledExactlyOnceWith("https://hocvien.satarobo.vn/qua-tang"));
    expect(goi).toHaveBeenCalledTimes(1);
    expect(goi.mock.calls[0]![0]).toBe(DUONG_DAN_API_QUA_TAI_KHOAN);
    expect(JSON.parse((goi.mock.calls[0]![1] as RequestInit).body as string)).toEqual({ viec: "nhan", loai: "tu-sach" });
  });
  it("host không có cổng riêng ⇒ kho quà cùng host", async () => {
    datHost("localhost");
    dung(PH());
    await act(async () => void fireEvent.click(nut()));
    expect(chuyen).toHaveBeenCalledWith("/portal/qua-tang");
  });
  it("bộ đã có trong tài khoản ⇒ mở thẳng kho, không gọi lại", () => {
    dung(PH({ daCo: ["tu-sach"] }));
    fireEvent.click(screen.getByRole("button", { name: /Mở kho quà/ }));
    expect(goi).not.toHaveBeenCalled();
    expect(chuyen).toHaveBeenCalledTimes(1);
  });
  it("phiên hết hạn ⇒ quay về phiếu SĐT; máy chủ bận ⇒ báo lỗi, bấm lại được, không nói «đã nhận»", async () => {
    goi.mockResolvedValueOnce(tra(503, { ok: false, ma: "CHUA_GHI_DUOC", thongBao: "Hệ thống đang bận." }));
    dung(PH());
    await act(async () => void fireEvent.click(nut()));
    expect(screen.getByRole("alert").textContent).toContain("Hệ thống đang bận.");
    goi.mockResolvedValueOnce(tra(401, { ok: false, ma: "CHUA_DANG_NHAP", thongBao: "x" }));
    await act(async () => void fireEvent.click(nut()));
    expect(coPhieu()).toBe(true);
    expect(chuyen).not.toHaveBeenCalled();
  });
  it("máy còn thẻ chưa gắn ⇒ gắn ngầm đúng một lần; không còn ⇒ không gọi mạng", () => {
    const r = dung(PH({ conThe: true }));
    r.rerender(<CungCapTaiKhoan giaTri={PH({ conThe: true })}>x</CungCapTaiKhoan>);
    expect(goi).toHaveBeenCalledTimes(1);
    expect(JSON.parse((goi.mock.calls[0]![1] as RequestInit).body as string)).toEqual({ viec: "gan-the" });
  });
});

/** Tên các mốc phễu đã phát, bỏ mốc nhìn thấy khối. */
const moc = () => doDem.mock.calls.map((c) => c[0] as string).filter((t) => t !== "gift_offer_view" && t !== "gift_preview_view");

describe("[QTK-UI-04] phễu không thiếu người đăng nhập", () => {
  it("nhận được: bấm → thành công → có quà; hỏng: bấm → hỏng; đã có sẵn thì mở kho, không đếm là nhận", async () => {
    dung(PH());
    await act(async () => void fireEvent.click(nut()));
    expect(moc()).toEqual(["gift_claim_click", "lead_submit_success", "gift_granted"]);
    expect(doDem.mock.calls.every((c) => (c[1] as { tinhNang: string }).tinhNang === "tu-sach")).toBe(true);
    cleanup();
    doDem.mockClear();
    goi.mockResolvedValueOnce(tra(503, { ok: false, ma: "CHUA_GHI_DUOC", thongBao: "Bận." }));
    dung(PH());
    await act(async () => void fireEvent.click(nut()));
    expect(moc()).toEqual(["gift_claim_click", "lead_submit_failure"]);
    cleanup();
    doDem.mockClear();
    dung(PH({ daCo: ["tu-sach"] }));
    fireEvent.click(screen.getByRole("button", { name: /Mở kho quà/ }));
    expect(moc()).toEqual([]);
  });
  it("khách bấm Google ⇒ auth_start + nhớ trang đang đứng; bấm lối email hoặc bấm vào chữ thì không", () => {
    dung(KHACH(), { trangRieng: true });
    fireEvent.click(screen.getByText(LOI_MOI_TAI_KHOAN));
    expect(moc()).toEqual(["lead_form_open"]);
    fireEvent.click(screen.getByRole("link", { name: "Tiếp tục bằng email" }));
    expect(moc()).toEqual(["lead_form_open"]);
    expect(layDuongVe()).toBeNull();
    const g = screen.getByRole("button", { name: /Google/ });
    g.closest("form")!.addEventListener("submit", (e) => e.preventDefault());
    fireEvent.click(g);
    expect(moc()).toEqual(["lead_form_open", "portal_cta_click", "auth_start"]);
    expect(layDuongVe()).toBe("/goc-gia-dinh/qua/tu-sach");
  });
  it("DISC: nút «Đăng nhập để cả nhà cùng làm» cũng là bấm đăng nhập", () => {
    dung(KHACH(), { trangRieng: true, boQua: { ...BO, nguon: "disc" } });
    fireEvent.click(screen.getByRole("link", { name: /Đăng nhập để cả nhà cùng làm/ }));
    expect(moc()).toEqual(["lead_form_open", "portal_cta_click", "auth_start"]);
  });
});

describe("[QTK-UI-02] khách", () => {
  it("ngoài trang phiếu riêng, khối KHÔNG tự mời tài khoản (màn chứa nó đặt lời mời, tránh hai lời mời)", () => {
    dung(KHACH());
    expect(coPhieu()).toBe(true);
    expect(screen.queryByTestId("moi-tai-khoan")).toBeNull();
  });
  it.each([
    ["suc-khoe", "Kết quả Sức khỏe hiện chỉ nằm trên máy này; tài khoản giữ bộ quà."],
    ["tu-sach", "Kết quả chơi ở Tủ sách hiện chỉ nằm trên máy này; tài khoản giữ bộ quà."],
    ["disc", "Bài DISC chỉ nằm trong tab vừa làm bài. Ba mẹ đăng nhập xong ngay trong tab đó rồi bấm «Lưu vào Sổ gia đình» ở màn kết quả là giữ được, không phải làm lại. Đóng tab, để quá 2 giờ, hoặc mở liên kết trong thư ở tab khác thì bài không theo sang."],
  ] as const)("%s: ngay dưới câu Owner là câu nói thật về nơi giữ kết quả", (nguon, cau) => {
    dung(KHACH(), { trangRieng: true, boQua: { ...BO, nguon } });
    expect(screen.getByTestId("noi-that-ket-qua").textContent).toBe(cau);
    expect(screen.getByText(LOI_MOI_TAI_KHOAN).nextElementSibling).toBe(screen.getByTestId("noi-that-ket-qua"));
  });
  it("câu Owner nguyên văn đứng TRÊN phiếu SĐT; hai lối mang đích về trang quà của đúng bộ", () => {
    dung(KHACH(), { trangRieng: true });
    expect(LOI_MOI_TAI_KHOAN).toBe(
      "Hành trình cùng con chỉ mới bắt đầu. SataRobo dành tặng gia đình bạn một tài khoản miễn phí để lưu giữ những kết quả này và tiếp tục đồng hành cùng con mỗi ngày.",
    );
    const moi = screen.getByTestId("moi-tai-khoan");
    expect(moi.textContent).toContain(LOI_MOI_TAI_KHOAN);
    const phieu = screen.getByRole("button", { name: /Đồng ý và nhận quà/ }).closest("form")!;
    expect(moi.compareDocumentPosition(phieu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("button", { name: /Tiếp tục với Google/ }).closest("form")!.getAttribute("action")).toBe("/api/dang-nhap-google?callbackUrl=%2Fgoc-gia-dinh%2Fqua%2Ftu-sach");
    expect(screen.getByRole("link", { name: "Tiếp tục bằng email" }).getAttribute("href")).toBe("/kich-hoat?dang-ky=1&callbackUrl=%2Fgoc-gia-dinh%2Fqua%2Ftu-sach");
    expect(goi).not.toHaveBeenCalled();
  });
  it("máy chủ nói Google chưa đủ cờ + khoá ⇒ không vẽ nút Google; đăng ký tắt ⇒ không có lối email", () => {
    dung(KHACH({ google: null }), { trangRieng: true });
    expect(screen.queryByRole("button", { name: /Google/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Tiếp tục bằng email" })).toBeTruthy();
    cleanup();
    dung(KHACH({ email: false }), { trangRieng: true });
    expect(screen.queryByRole("link", { name: "Tiếp tục bằng email" })).toBeNull();
    expect(screen.getByRole("button", { name: /Google/ })).toBeTruthy();
  });
});

describe("[QTK-UI-03] không đổi hành vi cũ", () => {
  it("không biết trạng thái tài khoản ⇒ HTML y hệt khối đứng một mình", () => {
    // Mã `useId` đổi theo vị trí trong cây, không phải nội dung.
    const html = (r: { container: HTMLElement }) => r.container.innerHTML.replace(/_r_\w+_|:r\w+:/g, "ID");
    const a = html(dung(null));
    cleanup();
    expect(a).toBe(html(render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />)));
    expect(coPhieu()).toBe(true);
  });
  it("DISC (`khiThanhCong`) · phụ huynh đăng nhập ⇒ một lần bấm, Ở LẠI màn, KHÔNG gọi hàm của phiếu SĐT (không có phiên SĐT để lưu bài)", async () => {
    const xong = vi.fn();
    dung(PH(), { khiThanhCong: xong, boQua: { ...BO, nguon: "disc" } });
    expect(document.querySelector("input")).toBeNull();
    expect(screen.getByTestId("hai-viec-disc").textContent).toContain("Gửi hồ sơ Robot của lượt làm bài về email là việc riêng");
    await act(async () => void fireEvent.click(nut()));
    expect(JSON.parse((goi.mock.calls[0]![1] as RequestInit).body as string)).toEqual({ viec: "nhan", loai: "disc" });
    expect(xong).not.toHaveBeenCalled();
    expect(chuyen).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("đã có trong tài khoản");
    fireEvent.click(screen.getByRole("button", { name: /Mở kho quà/ }));
    expect(goi).toHaveBeenCalledTimes(1);
    expect(chuyen).toHaveBeenCalledWith("https://hocvien.satarobo.vn/qua-tang");
  });
  it("DISC (`khiThanhCong`) · khách ⇒ vẫn đúng phiếu cũ, khối không tự mời; gửi xong gọi hàm của người gọi", async () => {
    const xong = vi.fn();
    dung(KHACH(), { khiThanhCong: xong });
    expect(screen.queryByTestId("moi-tai-khoan")).toBeNull();
    expect(screen.queryByTestId("nhan-bang-tai-khoan")).toBeNull();
    fireEvent.change(document.querySelector("input[type=tel]")!, { target: { value: "0905123456" } });
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: /Đồng ý và nhận quà/ })));
    expect(xong).toHaveBeenCalledTimes(1);
    expect(chuyen).not.toHaveBeenCalled();
  });
});
