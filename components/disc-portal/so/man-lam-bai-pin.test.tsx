// @vitest-environment jsdom
/**
 * [SG-UI-PIN] Đặt mã PIN trước khi đưa máy cho bé (Owner 28/12/2026, mục A9). Ô PIN để thoát nằm ở `man-be.test.tsx`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const m = vi.hoisted(() => ({ dat: vi.fn(), phat: vi.fn(), nop: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined, push: m.push }) }));
vi.mock("@/app/(portal)/portal/disc/_actions-so", () => ({
  datPinAction: m.dat,
  phatDeAction: m.phat,
  nopBaiAction: m.nop,
  luuNhapAction: async () => ({ ok: true }),
}));

import { ManLamBai, type NguoiLamBaiVM } from "./man-lam-bai";

const BE: NguoiLamBaiVM = {
  id: "be", ten: "Bé Thử", chu: "BT", phu: "Con · lớp 4", nhanTrangThai: "Chưa làm", chinh: null,
  tuLam: { duoc: true, boDe: "TH" }, gocNhin: { duoc: true, boDe: "QS" }, coNhap: { TU_LAM: false, GOC_NHIN: false }, lichSu: [],
};
const DE = { boDe: "TH", cauDan: "Chọn mức đúng với con", cauMoiMan: 2, thang: [{ gia: 1, nhan: "Ít" }, { gia: 2, nhan: "Nhiều" }], cau: [{ viTri: 0, noiDung: "Câu một" }, { viTri: 1, noiDung: "Câu hai" }], ve: "v.e.x", traLoi: {}, tiepTuc: false };
const dung = (coPin: boolean) => render(<ManLamBai nguoi={[BE]} chonId="be" chonCach="TU_LAM" coPin={coPin} tenChuSo="Mẹ Thử" />);

beforeEach(() => {
  window.scrollTo = vi.fn() as never;
  m.dat.mockReset().mockResolvedValue({ ok: true });
  m.phat.mockReset().mockResolvedValue({ ok: true, de: DE });
  m.nop.mockReset();
  m.push.mockReset();
});
afterEach(cleanup);

describe("[SG-UI-PIN-01] bé tự làm, đã có PIN", () => {
  it("máy chủ báo đã khoá ⇒ nạp lại cả trang, không dựng câu hỏi trong trang của ba mẹ", async () => {
    const thay = vi.fn();
    vi.stubGlobal("location", { ...window.location, replace: thay });
    m.phat.mockResolvedValue({ ok: true, khoaBe: true });
    dung(true);
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu làm bài" }));
    await waitFor(() => expect(thay).toHaveBeenCalledWith("/portal/disc/lam-bai"));
    expect(screen.queryByText("Câu một")).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe("[SG-UI-CR] bài chưa xác định được xu hướng", () => {
  it("ba mẹ vừa mở khoá ⇒ vào thẳng lựa chọn của bài bé làm; bấm lưu mới gửi lệnh lưu", async () => {
    m.nop.mockResolvedValueOnce({ ok: true, baiId: "b", thanhVienId: "be", ten: "Bé Thử", cachLam: "TU_LAM", boDe: "TH", nhan: "x", diem: null, truoc: null, daCoPhanTich: false });
    render(<ManLamBai nguoi={[BE]} chonId="be" chonCach="TU_LAM" coPin tenChuSo="Mẹ Thử" choChon={{ ...DE, traLoi: { "0": 1, "1": 1 } }} />);
    expect(screen.getByTestId("lam-bai-chua-ro")).toBeTruthy();
    expect(m.nop).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Lưu kết quả này" }));
    await screen.findByText(/Đã lưu phần của Bé Thử/);
    expect(m.nop.mock.calls[0]![0]).toMatchObject({ luuChuaRo: true, thanhVienId: "be", traLoi: { "0": 1, "1": 1 } });
    expect(screen.queryByText("Điểm lần này")).toBeNull();
  });
});

describe("[SG-UI-PIN-02] lần đầu, chưa đặt PIN", () => {
  const moDatPin = () => {
    dung(false);
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu làm bài" }));
    fireEvent.change(screen.getByLabelText("Mã PIN 4 số"), { target: { value: "4821" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu mã PIN" }));
  };
  it("lưu xong có báo và nói bước tiếp; bắt đầu làm bài thì hết báo", async () => {
    moDatPin();
    expect((await screen.findByRole("status")).textContent).toContain("Đã lưu mã PIN");
    // Dòng báo hiện trước khi lượt lưu kết thúc: nút còn ghi trạng thái chờ thêm một nhịp.
    fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu làm bài" }));
    await screen.findByText("Câu một");
    expect(screen.queryByText(/Đã lưu mã PIN/)).toBeNull();
  });
  it("lưu hỏng rồi «Quay lại» ⇒ lỗi PIN không theo sang màn chọn người", async () => {
    m.dat.mockResolvedValue({ ok: false, error: "Mã PIN gồm đúng 4 chữ số." });
    moDatPin();
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
