// @vitest-environment jsdom
/**
 * [SG-UI-PIN] Thông báo mã PIN ở chế độ trẻ em (Owner 28/12/2026, mục A9): báo sai hiện MỘT chỗ, mất khi gõ lại hoặc đóng ô PIN; đặt PIN xong có báo.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const m = vi.hoisted(() => ({ dat: vi.fn(), xacNhan: vi.fn(), phat: vi.fn(), nop: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined, push: m.push }) }));
vi.mock("@/app/(portal)/portal/disc/_actions-so", () => ({
  datPinAction: m.dat,
  xacNhanPinAction: m.xacNhan,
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
  m.xacNhan.mockReset().mockResolvedValue({ ok: false, error: "Mã PIN chưa đúng. Còn 4 lần thử." });
  m.phat.mockReset().mockResolvedValue({ ok: true, de: DE });
  m.nop.mockReset();
  m.push.mockReset();
});
afterEach(cleanup);

async function vaoBaiVaNhapSai() {
  dung(true);
  fireEvent.click(screen.getByRole("button", { name: "Bắt đầu làm bài" }));
  fireEvent.click(await screen.findByRole("button", { name: /Thoát/ }));
  fireEvent.change(screen.getByLabelText("Mã PIN"), { target: { value: "0000" } });
  fireEvent.click(screen.getByRole("button", { name: "Mở khoá" }));
  await waitFor(() => expect(screen.getAllByRole("alert").length).toBeGreaterThan(0));
}

describe("[SG-UI-PIN-01] nhập sai khi bé đang làm bài", () => {
  it("báo đúng MỘT chỗ; gõ lại thì hết báo", async () => {
    await vaoBaiVaNhapSai();
    expect(screen.getAllByRole("alert").map((x) => x.textContent)).toEqual(["Mã PIN chưa đúng. Còn 4 lần thử."]);
    fireEvent.change(screen.getByLabelText("Mã PIN"), { target: { value: "1" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("«Ở lại làm bài» ⇒ bé không còn thấy báo lỗi PIN dưới câu hỏi; mở lại ô PIN thì trống", async () => {
    await vaoBaiVaNhapSai();
    fireEvent.click(screen.getByRole("button", { name: "Ở lại làm bài" }));
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Thoát/ }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect((screen.getByLabelText("Mã PIN") as HTMLInputElement).value).toBe("");
  });
  it("đúng PIN ⇒ rời màn làm bài", async () => {
    m.xacNhan.mockResolvedValue({ ok: true });
    dung(true);
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu làm bài" }));
    fireEvent.click(await screen.findByRole("button", { name: /Thoát/ }));
    fireEvent.change(screen.getByLabelText("Mã PIN"), { target: { value: "4821" } });
    fireEvent.click(screen.getByRole("button", { name: "Mở khoá" }));
    await waitFor(() => expect(m.push).toHaveBeenCalledWith("/portal/disc"));
  });
});

describe("[SG-UI-CR] bài chưa xác định được xu hướng", () => {
  it("bé nộp ⇒ bé chỉ thấy lời cảm ơn; người lớn mở khoá mới thấy lựa chọn; bấm lưu mới gửi lệnh lưu", async () => {
    m.xacNhan.mockResolvedValue({ ok: true });
    m.nop.mockResolvedValueOnce({ ok: false, loi: "CHUA_RO", error: "x" }).mockResolvedValueOnce({ ok: true, baiId: "b", thanhVienId: "be", ten: "Bé Thử", cachLam: "TU_LAM", boDe: "TH", nhan: "x", diem: null, truoc: null, daCoPhanTich: false });
    dung(true);
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu làm bài" }));
    await screen.findByText("Câu một");
    for (const r of screen.getAllByRole("radio", { name: "Ít" })) fireEvent.click(r);
    fireEvent.click(screen.getByRole("button", { name: "Nộp bài" }));
    await screen.findByText(/Cảm ơn Bé Thử/);
    expect(screen.queryByTestId("lam-bai-chua-ro")).toBeNull();
    fireEvent.change(screen.getByLabelText("Mã PIN"), { target: { value: "4821" } });
    fireEvent.click(screen.getByRole("button", { name: "Mở khoá" }));
    await screen.findByTestId("lam-bai-chua-ro");
    expect(m.nop).toHaveBeenCalledTimes(1);
    expect(m.nop.mock.calls[0]![0]).not.toHaveProperty("luuChuaRo");
    // Màn này hiện trước khi lượt mở khoá kết thúc: nút còn ghi trạng thái chờ thêm một nhịp.
    fireEvent.click(await screen.findByRole("button", { name: "Lưu kết quả này" }));
    await screen.findByText(/Đã lưu phần của Bé Thử/);
    expect(m.nop.mock.calls[1]![0]).toMatchObject({ luuChuaRo: true });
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
