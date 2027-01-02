// @vitest-environment jsdom
/**
 * [FA-W5-GD-FORM] Form «Hoàn thiện hồ sơ gia đình» (thuần trình bày, dữ liệu giả).
 *  • Tự điền sửa được; KHÔNG có ô SĐT/email (chỉ chữ «đã xác minh»); tối đa 7 con; tên ≤ 30 ký tự.
 *  • «Lưu và tiếp tục» gọi `luu` với đúng dữ liệu rồi `khiXong`; lỗi từ server hiện ra và KHÔNG chuyển trang.
 *  • «Để sau» là liên kết tới đích đã lọc, không gọi `luu`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HoSoGiaDinh, type KetQuaLuuForm, type KhoiTaoHoSoGiaDinh } from "./ho-so-gia-dinh";

afterEach(cleanup);

const khoi = (over: Partial<KhoiTaoHoSoGiaDinh> = {}): KhoiTaoHoSoGiaDinh => ({
  hoTen: "Nguyễn Thị Lan",
  diaChi: "",
  vaiTro: "me",
  daXacMinhSdt: true,
  daXacMinhEmail: false,
  con: [{ khoa: "hv:1", id: null, hocVienId: "hv1", ten: "Bé An", tuoi: 8, lop: "3", nguon: "hoc-vien" }],
  ...over,
});
const dung = (k = khoi(), luu = vi.fn<(i: unknown) => Promise<KetQuaLuuForm>>(async () => ({ ok: true })), khiXong = vi.fn()) => {
  render(<HoSoGiaDinh khoiTao={k} luu={luu} khiXong={khiXong} boQuaHref="/portal/qua-tang" />);
  return { luu, khiXong };
};

describe("[FA-W5-GD-FORM-01] hiển thị", () => {
  it("tự điền sửa được; có chữ «đã xác minh»; KHÔNG có ô SĐT/email", () => {
    dung();
    expect((screen.getByLabelText("Họ và tên ba/mẹ") as HTMLInputElement).value).toBe("Nguyễn Thị Lan");
    expect((screen.getByLabelText("Tên gọi của con") as HTMLInputElement).value).toBe("Bé An");
    expect(screen.getByTestId("onboarding-da-xac-minh").textContent).toContain("Số điện thoại");
    expect(document.querySelector('input[type="tel"], input[type="email"], input[name*="phone" i], input[name*="email" i]')).toBeNull();
    expect(screen.queryByLabelText(/số điện thoại|email/i)).toBeNull();
  });
  it("tên con giới hạn 30 ký tự ngay ở ô nhập", () => {
    dung();
    expect((screen.getByLabelText("Tên gọi của con") as HTMLInputElement).maxLength).toBe(30);
  });
  it("tối đa 7 con: đủ 7 thì nút «Thêm» biến mất", () => {
    const con = Array.from({ length: 6 }, (_, i) => ({ khoa: `moi:${i}`, id: null, hocVienId: null, ten: `Bé ${i}`, tuoi: 5, lop: null, nguon: "moi" as const }));
    dung(khoi({ con }));
    fireEvent.click(screen.getByText("+ Thêm bạn nhỏ"));
    expect(screen.getAllByTestId("onboarding-dong-con")).toHaveLength(7);
    expect(screen.queryByText("+ Thêm bạn nhỏ")).toBeNull();
  });
  it("«Để sau» là liên kết tới đích, không gọi `luu`", () => {
    const { luu } = dung();
    expect(screen.getByTestId("onboarding-de-sau").getAttribute("href")).toBe("/portal/qua-tang");
    expect(luu).not.toHaveBeenCalled();
  });
});

describe("[FA-W5-GD-FORM-02] gửi", () => {
  it("lưu: gửi đúng dữ liệu (tuổi là số, không gửi SĐT/email) rồi báo xong", async () => {
    const { luu, khiXong } = dung();
    fireEvent.click(screen.getByText("Lưu và tiếp tục"));
    await waitFor(() => expect(khiXong).toHaveBeenCalledTimes(1));
    expect(luu).toHaveBeenCalledWith({
      hoTen: "Nguyễn Thị Lan",
      diaChi: null,
      vaiTro: "me",
      con: [{ khoa: "hv:1", id: null, hocVienId: "hv1", ten: "Bé An", tuoi: 8, lop: "3" }],
    });
    expect(JSON.stringify(luu.mock.calls[0])).not.toMatch(/phone|email/i);
  });
  it("bấm Lưu hai lần: lần 2 gửi id thành viên server vừa trả (cập nhật, không tạo con trùng)", async () => {
    const luu = vi.fn<(i: unknown) => Promise<KetQuaLuuForm>>(async () => ({ ok: true, ids: { "hv:1": "tv-server-1" } }));
    dung(khoi(), luu);
    fireEvent.click(screen.getByText("Lưu và tiếp tục"));
    await waitFor(() => expect(luu).toHaveBeenCalledTimes(1));
    expect((luu.mock.calls[0]![0] as { con: { id: string | null }[] }).con[0]!.id).toBeNull();
    await waitFor(() => expect(screen.queryByText("Đang lưu…")).toBeNull());
    fireEvent.click(screen.getByText("Lưu và tiếp tục"));
    await waitFor(() => expect(luu).toHaveBeenCalledTimes(2));
    expect((luu.mock.calls[1]![0] as { con: { id: string | null; hocVienId: string | null }[] }).con[0]).toMatchObject({ id: "tv-server-1", hocVienId: null });
  });
  it("chưa chọn vai ba/mẹ ⇒ báo lỗi, không gọi `luu`", () => {
    const { luu, khiXong } = dung(khoi({ vaiTro: null }));
    fireEvent.click(screen.getByText("Lưu và tiếp tục"));
    expect(screen.getByTestId("onboarding-ho-so-loi")).toBeTruthy();
    expect(luu).not.toHaveBeenCalled();
    expect(khiXong).not.toHaveBeenCalled();
  });
  it("server từ chối ⇒ hiện lỗi, KHÔNG chuyển trang", async () => {
    const luu = vi.fn<(i: unknown) => Promise<KetQuaLuuForm>>(async () => ({ ok: false, error: "Tối đa 7 con." }));
    const { khiXong } = dung(khoi(), luu);
    fireEvent.click(screen.getByText("Lưu và tiếp tục"));
    await waitFor(() => expect(screen.getByTestId("onboarding-ho-so-loi").textContent).toBe("Tối đa 7 con."));
    expect(khiXong).not.toHaveBeenCalled();
  });
  it("ô tuổi chỉ nhận chữ số", () => {
    dung();
    const o = screen.getByLabelText("Tuổi") as HTMLInputElement;
    fireEvent.change(o, { target: { value: "1a2b3" } });
    expect(o.value).toBe("12");
  });
});
