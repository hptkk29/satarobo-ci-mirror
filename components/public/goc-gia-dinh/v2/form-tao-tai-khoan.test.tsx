// @vitest-environment jsdom
/**
 * [FA2-FORM] Form «Tạo tài khoản gia đình»: chống bấm đúp, ô bẫy, lời chung, trạng thái lỗi, không lộ dữ liệu qua URL/storage.
 * (jsdom khởi động chậm/treo lúc máy bận; lõi logic cũng có test node ở `lib/parents/gui-yeu-cau-tao-tai-khoan.test.ts`.)
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const xin = vi.hoisted(() => vi.fn());
vi.mock("@/app/(public)/goc-gia-dinh/xac-nhan-tai-khoan/_actions/actions", () => ({ xinCapTaiKhoanGiaDinhAction: xin }));

import { TB_DA_NHAN_YEU_CAU } from "@/lib/parents/cap-tai-khoan-thong-bao";
import { FormTaoTaiKhoanGiaDinh } from "./form-tao-tai-khoan";

beforeEach(() => xin.mockReset());
afterEach(cleanup);

function dien({ dongY = true, sdt = "0900000401", email = "ba@example.com" } = {}) {
  fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: sdt } });
  fireEvent.change(screen.getByLabelText(/Email nhận thư/), { target: { value: email } });
  if (dongY) fireEvent.click(screen.getByLabelText(/Tôi đồng ý tạo tài khoản gia đình/));
}
const nutGui = () => screen.getByRole("button", { name: /Gửi email xác nhận|Đang xử lý/ });

describe("[FA2-FORM-01] hiển thị", () => {
  it("có SĐT, email, ô đồng ý riêng MẶC ĐỊNH BỎ TÍCH, văn bản đồng ý đủ, liên kết đăng nhập + quên mật khẩu", () => {
    render(<FormTaoTaiKhoanGiaDinh />);
    expect((screen.getByLabelText(/Tôi đồng ý tạo tài khoản gia đình/) as HTMLInputElement).checked).toBe(false);
    expect(screen.getByText(/Đồng ý này tách biệt với việc nhận tin/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Đăng nhập" }).getAttribute("href")).toBe("/login");
    expect(screen.getByRole("link", { name: "Quên mật khẩu" }).getAttribute("href")).toBe("/quen-mat-khau");
  });
  it("ô bẫy bị ẩn khỏi trình đọc màn hình và bàn phím", () => {
    const { container } = render(<FormTaoTaiKhoanGiaDinh />);
    const bay = container.querySelector('input[name="website"]') as HTMLInputElement;
    expect(bay.tabIndex).toBe(-1);
    expect(bay.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});

describe("[FA2-FORM-02] kiểm tra phía client — không gọi máy chủ khi thiếu", () => {
  it("chưa tích đồng ý ⇒ báo lỗi, KHÔNG gọi action", async () => {
    render(<FormTaoTaiKhoanGiaDinh />);
    dien({ dongY: false });
    fireEvent.click(nutGui());
    expect((await screen.findByTestId("tao-tk-loi")).textContent).toContain("đồng ý");
    expect(xin).not.toHaveBeenCalled();
  });
  it("thiếu SĐT/email ⇒ báo lỗi, KHÔNG gọi action", async () => {
    render(<FormTaoTaiKhoanGiaDinh />);
    fireEvent.click(nutGui());
    expect((await screen.findByTestId("tao-tk-loi")).textContent).toContain("số điện thoại");
    expect(xin).not.toHaveBeenCalled();
  });
});

describe("[FA2-FORM-03] gửi", () => {
  it("gửi đúng SĐT/email/đồng ý/ô bẫy; thành công ⇒ LỜI CHUNG (không nói «đã gửi tới …» hay «đã có tài khoản»)", async () => {
    xin.mockResolvedValue({ ok: true });
    render(<FormTaoTaiKhoanGiaDinh />);
    dien();
    fireEvent.click(nutGui());
    const kq = await screen.findByTestId("tao-tk-da-nhan");
    expect(xin).toHaveBeenCalledWith({ sdt: "0900000401", email: "ba@example.com", dongY: true, bay: "" });
    expect(kq.textContent).toContain(TB_DA_NHAN_YEU_CAU);
    expect(kq.textContent).not.toContain("ba@example.com");
    expect(kq.textContent).not.toContain("0900000401");
  });
  it("[FA2-FORM-03b] ô bẫy có giá trị ⇒ vẫn được chuyển nguyên cho máy chủ (máy chủ quyết định)", async () => {
    xin.mockResolvedValue({ ok: true });
    const { container } = render(<FormTaoTaiKhoanGiaDinh />);
    dien();
    fireEvent.change(container.querySelector('input[name="website"]') as HTMLInputElement, { target: { value: "http://spam" } });
    fireEvent.click(nutGui());
    await screen.findByTestId("tao-tk-da-nhan");
    expect(xin.mock.calls[0][0].bay).toBe("http://spam");
  });
  it("[FA2-FORM-04] BẤM ĐÚP / hai lượt submit liên tiếp ⇒ action chỉ được gọi ĐÚNG MỘT LẦN", async () => {
    let xong!: (v: { ok: true }) => void;
    xin.mockReturnValue(new Promise((r) => (xong = r)));
    render(<FormTaoTaiKhoanGiaDinh />);
    dien();
    const form = screen.getByTestId("tao-tk-form");
    fireEvent.submit(form);
    fireEvent.submit(form);
    fireEvent.click(nutGui());
    expect(xin).toHaveBeenCalledTimes(1);
    expect((nutGui() as HTMLButtonElement).disabled).toBe(true);
    await act(async () => xong({ ok: true }));
    await screen.findByTestId("tao-tk-da-nhan");
    expect(xin).toHaveBeenCalledTimes(1);
  });
  it("[FA2-FORM-05] máy chủ từ chối (CHUA_THE_GUI / QUA_NHIEU / KHONG_HOP_LE) ⇒ hiện đúng lời máy chủ, form còn nguyên để thử lại", async () => {
    xin.mockResolvedValueOnce({ ok: false, loi: "CHUA_THE_GUI", thongBao: "Chưa thể gửi email lúc này. Vui lòng thử lại sau." });
    render(<FormTaoTaiKhoanGiaDinh />);
    dien();
    fireEvent.click(nutGui());
    expect((await screen.findByTestId("tao-tk-loi")).textContent).toBe("Chưa thể gửi email lúc này. Vui lòng thử lại sau.");
    expect((screen.getByLabelText(/Số điện thoại/) as HTMLInputElement).value).toBe("0900000401");
    xin.mockResolvedValueOnce({ ok: false, loi: "QUA_NHIEU", thongBao: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau." });
    fireEvent.click(nutGui());
    await waitFor(() => expect(screen.getByTestId("tao-tk-loi").textContent).toContain("quá nhiều lần"));
    expect(xin).toHaveBeenCalledTimes(2); // lượt đầu thất bại KHÔNG giữ khoá
  });
  it("[FA2-FORM-06] action ném lỗi ⇒ lời lỗi chung, không lộ nội dung lỗi, khoá được nhả", async () => {
    xin.mockRejectedValueOnce(new Error("secret db detail"));
    render(<FormTaoTaiKhoanGiaDinh />);
    dien();
    fireEvent.click(nutGui());
    const loi = await screen.findByTestId("tao-tk-loi");
    expect(loi.textContent).not.toContain("secret");
    expect((nutGui() as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("[FA2-FORM-08] không lộ dữ liệu ra ngoài form", () => {
  it("không ghi localStorage/sessionStorage, không đổi URL khi gửi", async () => {
    const ls = vi.spyOn(Storage.prototype, "setItem");
    const url = window.location.href;
    xin.mockResolvedValue({ ok: true });
    render(<FormTaoTaiKhoanGiaDinh />);
    dien();
    fireEvent.click(nutGui());
    await screen.findByTestId("tao-tk-da-nhan");
    expect(ls).not.toHaveBeenCalled();
    expect(window.location.href).toBe(url);
    ls.mockRestore();
  });
});
