// @vitest-environment jsdom
/** [GGD-MAIL-UI-*] Khối «ô email + gửi» và lớp gắn vào API gửi tài liệu (fetch và kho trình duyệt được giả). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { KhoiGuiEmail } from "./khoi-gui-email";
import { KhoiGuiTaiLieu } from "./khoi-gui-tai-lieu";
import { KHOA_DA_NHAN } from "@/lib/goc-gia-dinh/dau-da-nhan";
import { KHOA_AN_LOI_MOI } from "@/components/public/suc-khoe/an-loi-moi";

let kho: Map<string, string>;
let fetchMock: ReturnType<typeof vi.fn>;
const res = (status: number, body: unknown) => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

beforeEach(() => {
  kho = new Map();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: { getItem: (k: string) => kho.get(k) ?? null, setItem: (k: string, v: string) => void kho.set(k, v), removeItem: (k: string) => void kho.delete(k) },
  });
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const gõ = (v: string) => fireEvent.change(screen.getByLabelText("Email"), { target: { value: v } });
const bam = async (ten: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: ten }));
  });
};

describe("[GGD-MAIL-UI-KHOI] khối dùng chung", () => {
  it("email sai dạng ⇒ báo ngay, KHÔNG gọi gửi; sửa đúng thì lỗi tự mất", async () => {
    const onGui = vi.fn();
    render(<KhoiGuiEmail tieuDe="T" onGui={onGui} />);
    gõ("abc");
    await bam("Gửi cho tôi");
    expect(screen.getByRole("alert").textContent).toMatch(/chưa đúng dạng/);
    expect(onGui).not.toHaveBeenCalled();
    gõ("a@b.vn");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("da-gui ⇒ nói «đã gửi» + địa chỉ; da-xep-hang ⇒ nói THẬT là chưa gửi đi", async () => {
    const { unmount } = render(<KhoiGuiEmail tieuDe="T" onGui={async () => ({ ok: true, trangThai: "da-gui" })} />);
    gõ(" a@b.vn ");
    await bam("Gửi cho tôi");
    expect(screen.getByText("Đã gửi thư cho ba mẹ.")).toBeTruthy();
    expect(screen.getByText("a@b.vn")).toBeTruthy();
    unmount();

    render(<KhoiGuiEmail tieuDe="T" onGui={async () => ({ ok: true, trangThai: "da-xep-hang" })} />);
    gõ("a@b.vn");
    await bam("Gửi cho tôi");
    expect(screen.queryByText("Đã gửi thư cho ba mẹ.")).toBeNull();
    expect(screen.getByText("Thư đã được xếp hàng, chưa gửi đi.")).toBeTruthy();
  });

  it("gửi lỗi ⇒ báo lỗi, GIỮ email đã gõ, đổi nút thành «Gửi lại», gửi lại được và lần hai thành công", async () => {
    const onGui = vi.fn().mockResolvedValueOnce({ ok: false, thongBao: "Chưa gửi được thư. Kiểm tra email rồi gửi lại.", thuLaiDuoc: true }).mockResolvedValueOnce({ ok: true, trangThai: "da-gui" });
    render(<KhoiGuiEmail tieuDe="T" onGui={onGui} />);
    gõ("a@b.vn");
    await bam("Gửi cho tôi");
    expect(screen.getByRole("alert").textContent).toMatch(/Chưa gửi được thư/);
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("a@b.vn");
    expect(screen.queryByText("Đã gửi thư cho ba mẹ.")).toBeNull();
    // sửa email được ngay, rồi gửi lại
    gõ("a@c.vn");
    await bam("Gửi lại");
    expect(onGui).toHaveBeenLastCalledWith("a@c.vn");
    expect(screen.getByText("Đã gửi thư cho ba mẹ.")).toBeTruthy();
  });

  it("onGui NÉM ⇒ coi như lỗi mạng, không sập, không giả thành công", async () => {
    render(<KhoiGuiEmail tieuDe="T" onGui={async () => { throw new Error("x"); }} />);
    gõ("a@b.vn");
    await bam("Gửi cho tôi");
    expect(screen.getByRole("alert").textContent).toMatch(/kết nối mạng/);
    expect(screen.queryByText("Đã gửi thư cho ba mẹ.")).toBeNull();
  });

  it("bấm đôi khi đang gửi chỉ gọi MỘT lần", async () => {
    let xong!: (v: { ok: true; trangThai: "da-gui" }) => void;
    const onGui = vi.fn(() => new Promise<{ ok: true; trangThai: "da-gui" }>((r) => (xong = r)));
    render(<KhoiGuiEmail tieuDe="T" onGui={onGui} />);
    gõ("a@b.vn");
    const form = screen.getByLabelText("Email").closest("form")!;
    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(onGui).toHaveBeenCalledTimes(1);
    await act(async () => xong({ ok: true, trangThai: "da-gui" }));
  });
});

describe("[GGD-MAIL-UI-GAN] lớp gắn vào API", () => {
  const daNhan = (...n: string[]) => kho.set(KHOA_DA_NHAN, JSON.stringify(n));

  it("máy chưa nhận bộ ⇒ không vẽ gì (Tủ sách: sách giáo khoa công khai không bị chặn bởi khối này)", async () => {
    const { container } = render(<KhoiGuiTaiLieu loai="tu-sach" />);
    await waitFor(() => expect(container.innerHTML).toBe(""));
  });

  it("Tủ sách đã nhận ⇒ gọi đúng API với loại + email; KHÔNG gửi SĐT; thành công nói «đã gửi»", async () => {
    daNhan("tu-sach");
    fetchMock.mockResolvedValue(res(200, { ok: true, trangThai: "da-gui" }));
    render(<KhoiGuiTaiLieu loai="tu-sach" />);
    await screen.findByLabelText("Email");
    gõ("a@b.vn");
    await bam("Gửi cho tôi");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/goc-gia-dinh/gui-tai-lieu");
    const body = JSON.parse((init as RequestInit).body as string);
    expect(body).toEqual({ loai: "tu-sach", email: "a@b.vn", khongCoCanhBao: true });
    expect(screen.getByText("Đã gửi thư cho ba mẹ.")).toBeTruthy();
  });

  it("FA2 W2: có `ketQua` (đầu vào lượt) ⇒ gửi kèm ĐÚNG trong body; không có ⇒ body y như cũ (không khoá `ketQua`)", async () => {
    daNhan("suc-khoe");
    fetchMock.mockResolvedValue(res(200, { ok: true, trangThai: "da-gui" }));
    const dauVao = { ma: "giac-ngu", thang: 108, gt: "", mt: false, tl: { ngu_gio: 8 } };
    // Khối thật dựng qua mốc ẩn lời mời của Sức khỏe: gọi thẳng hàm gắn API để canh hợp đồng body.
    const { guiTaiLieuQuaEmail } = await import("./khoi-gui-tai-lieu");
    await guiTaiLieuQuaEmail("suc-khoe", "a@b.vn", true, dauVao);
    expect(JSON.parse((fetchMock.mock.calls[0]![1] as RequestInit).body as string)).toEqual({ loai: "suc-khoe", email: "a@b.vn", khongCoCanhBao: true, ketQua: dauVao, dongYGuiKetQua: true });
    await guiTaiLieuQuaEmail("tu-sach", "a@b.vn", true);
    expect(JSON.parse((fetchMock.mock.calls[1]![1] as RequestInit).body as string)).toEqual({ loai: "tu-sach", email: "a@b.vn", khongCoCanhBao: true });
  });

  it("máy chủ báo 503 ⇒ thông báo của máy chủ, giữ email, cho gửi lại", async () => {
    daNhan("tu-sach");
    fetchMock.mockResolvedValue(res(503, { ok: false, ma: "CHUA_GUI_DUOC", thongBao: "Chưa gửi được thư. Kiểm tra email rồi gửi lại.", thuLaiDuoc: true }));
    render(<KhoiGuiTaiLieu loai="tu-sach" />);
    await screen.findByLabelText("Email");
    gõ("a@b.vn");
    await bam("Gửi cho tôi");
    expect(screen.getByRole("alert").textContent).toMatch(/Chưa gửi được thư/);
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("a@b.vn");
    expect(screen.getByRole("button", { name: "Gửi lại" })).toBeTruthy();
  });

  it("mất mạng (fetch ném) ⇒ báo lỗi mạng, không giả thành công", async () => {
    daNhan("tu-sach");
    fetchMock.mockRejectedValue(new TypeError("net"));
    render(<KhoiGuiTaiLieu loai="tu-sach" />);
    await screen.findByLabelText("Email");
    gõ("a@b.vn");
    await bam("Gửi cho tôi");
    expect(screen.getByRole("alert").textContent).toMatch(/kết nối mạng/);
  });

  it("Sức khỏe, không cảnh báo, đã nhận ⇒ có khối; thư được khai «không có cảnh báo»", async () => {
    daNhan("suc-khoe");
    fetchMock.mockResolvedValue(res(200, { ok: true, trangThai: "da-gui" }));
    render(<KhoiGuiTaiLieu loai="suc-khoe" khongMoi={false} />);
    await screen.findByLabelText("Email");
    gõ("a@b.vn");
    await bam("Gửi cho tôi");
    expect(JSON.parse((fetchMock.mock.calls[0]![1] as RequestInit).body as string)).toEqual({ loai: "suc-khoe", email: "a@b.vn", khongCoCanhBao: true });
  });

  it("Sức khỏe, ĐANG có cảnh báo ⇒ KHÔNG khối, không quảng bá, không gọi gì", async () => {
    daNhan("suc-khoe");
    const { container } = render(<KhoiGuiTaiLieu loai="suc-khoe" khongMoi />);
    await new Promise((r) => setTimeout(r, 20));
    expect(container.innerHTML).toBe("");
    expect(screen.queryByText(/cẩm nang|quà|Khám phá/i)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Sức khỏe, còn mốc ẩn lời mời 24 giờ (cảnh báo ở tab trước) ⇒ KHÔNG khối", async () => {
    daNhan("suc-khoe");
    kho.set(KHOA_AN_LOI_MOI, String(Date.now() + 3_600_000));
    const { container } = render(<KhoiGuiTaiLieu loai="suc-khoe" khongMoi={false} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(container.innerHTML).toBe("");
  });
});

describe("[GGD-MAIL-UI-THAT] nói thật khi chưa gửi được và không bắt nhập lại", () => {
  const daNhan = (...n: string[]) => kho.set(KHOA_DA_NHAN, JSON.stringify(n));
  const LOI_CHUA_CAU_HINH = "Chưa thể gửi tài liệu qua email lúc này. Tài liệu vẫn mở được ngay trên web, không mất gì.";

  it("TEST chưa có khoá gửi (503, không thử lại) ⇒ «Chưa thể gửi» + lời của máy chủ; KHÔNG bao giờ hiện «Đã gửi»; email giữ nguyên và sửa/gửi lại được", async () => {
    daNhan("tu-sach");
    fetchMock.mockResolvedValue(res(503, { ok: false, ma: "CHUA_GUI_DUOC", thongBao: LOI_CHUA_CAU_HINH, thuLaiDuoc: false }));
    render(<KhoiGuiTaiLieu loai="tu-sach" />);
    await screen.findByLabelText("Email");
    gõ("ba.me@gmail.com");
    await bam("Gửi cho tôi");
    const bao = screen.getByRole("alert");
    expect(bao.textContent).toMatch(/Chưa thể gửi/);
    expect(bao.textContent).toContain(LOI_CHUA_CAU_HINH);
    expect(screen.queryByText(/Đã gửi thư/)).toBeNull();
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("ba.me@gmail.com");
    // Sửa email rồi gửi lại: lần hai vẫn gọi máy chủ (khối không khoá cứng sau lỗi).
    gõ("ba.me.moi@gmail.com");
    await bam(/Gửi/);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse((fetchMock.mock.calls[1]![1] as RequestInit).body as string).email).toBe("ba.me.moi@gmail.com");
    expect(screen.queryByText(/Đã gửi thư/)).toBeNull();
  });

  it("máy chủ trả hỏng không đúng dạng ⇒ vẫn nói THẬT là chưa gửi, không giả thành công", async () => {
    daNhan("suc-khoe");
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => { throw new Error("x"); } } as unknown as Response);
    render(<KhoiGuiTaiLieu loai="suc-khoe" khongMoi={false} />);
    await screen.findByLabelText("Email");
    gõ("a@b.vn");
    await bam("Gửi cho tôi");
    expect(screen.getByRole("alert").textContent).toMatch(/Chưa thể gửi/);
    expect(screen.queryByText(/Đã gửi thư/)).toBeNull();
  });

  it("đã có quyền lợi theo lõi phiên (daCoQuyenLoi) ⇒ vẽ khối dù máy chưa có dấu nhận quà; KHÔNG hỏi SĐT, KHÔNG có ô nào ngoài email", async () => {
    render(<KhoiGuiTaiLieu loai="tu-sach" daCoQuyenLoi />);
    await screen.findByLabelText("Email");
    expect(screen.queryByLabelText(/điện thoại/i)).toBeNull();
    expect(document.querySelectorAll("input").length).toBe(1);
  });

  it("Sức khỏe: daCoQuyenLoi KHÔNG mở cổng khi còn cảnh báo (khongMoi) — an toàn thắng tiện lợi", async () => {
    const { container } = render(<KhoiGuiTaiLieu loai="suc-khoe" khongMoi daCoQuyenLoi />);
    await waitFor(() => expect(container.innerHTML).toBe(""));
  });
});
