// @vitest-environment jsdom
/** [GGD-HOSO-UI-*] Ba trạng thái của món «Hồ sơ Robot» phải nói đúng sự thật (N-06, N-09); tải tệp không ghi gì xuống kho bền. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { KHOA_KET_QUA_V2 } from "@/components/disc/may-v2";
import { hoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";
import { ketQuaMau, type DangMau } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";
import { HoSoRobotView } from "./ho-so-robot-view";
import { taiAnhHoSo } from "./tai-ho-so";

vi.mock("./tai-ho-so", async (goc) => ({ ...(await goc<typeof import("./tai-ho-so")>()), taiAnhHoSo: vi.fn(async () => undefined) }));

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
  vi.clearAllMocks();
});

const datKetQua = (d: DangMau) => window.sessionStorage.setItem(KHOA_KET_QUA_V2, JSON.stringify({ v: 1, ketQua: ketQuaMau(d) }));
const dung = () => render(<HoSoRobotView chung={hoSoRobotChung()} />);

describe("[GGD-HOSO-UI-01] có kết quả của con", () => {
  it("hồ sơ riêng + nút TẢI TỆP đứng trước nội dung, kèm cảnh báo đóng tab là mất; bấm thì tạo tệp tên cố định, không ghi localStorage", async () => {
    datKetQua("don-C");
    const { container } = dung();
    const nut = await screen.findByRole("button", { name: "Tải hồ sơ về máy (ảnh PNG)" });
    expect(container.querySelectorAll(".ggd-trang-in")).toHaveLength(4);
    const nhac = screen.getByTestId("disc-ho-so-nhac-luu").textContent!;
    expect(nhac).toContain("Kết quả chỉ còn trong tab đã làm bài");
    expect(nhac).toContain("tài khoản phụ huynh");
    expect(nut.compareDocumentPosition(container.querySelector(".ggd-trang-in")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Tên gọi của con/), { target: { value: "Bắp" } });
    fireEvent.click(nut);
    await waitFor(() => expect(taiAnhHoSo).toHaveBeenCalledTimes(1));
    const [trang, tenTep] = vi.mocked(taiAnhHoSo).mock.calls[0]!;
    expect(tenTep).toBe("ho-so-robot-satarobo.png");
    expect(JSON.stringify(trang)).toContain("Hồ sơ Robot của Bắp");
    expect(window.localStorage.length).toBe(0);
  });
});

describe("[GGD-HOSO-UI-02] N-09: bài còn trong tab nhưng phần của con chưa đủ kết luận", () => {
  it("nói đúng lý do của engine, dẫn về xem lại câu trả lời; KHÔNG nói mất kết quả, KHÔNG gán Robot", async () => {
    datKetQua("chua-du");
    const { container } = dung();
    const khung = await screen.findByTestId("disc-ho-so-chua-du");
    const k = ketQuaMau("chua-du").hocSinh;
    if (k.ok) throw new Error("mẫu phải là chưa đủ");
    expect(khung.textContent).toContain(k.thongBao);
    expect(screen.getByRole("link", { name: "Xem lại câu trả lời" }).getAttribute("href")).toBe("/disc/bat-dau");
    expect(container.textContent).not.toMatch(/không còn kết quả|đóng tab, hay mở/);
    expect(screen.queryByTestId("disc-ho-so-khong-con")).toBeNull();
    expect(container.querySelectorAll(".ggd-trang-in")).toHaveLength(0);
    expect(screen.queryByTestId("disc-ho-so-tai-anh")).toBeNull();
  });
});

describe("[GGD-HOSO-UI-03] không còn kết quả (tab mới / đã đóng tab)", () => {
  it("nói thật, có lối làm bài lại, chọn Robot thì ra bản CHUNG 1 trang ghi rõ không phải của con và tải được", async () => {
    const { container } = dung();
    const khung = await screen.findByTestId("disc-ho-so-khong-con");
    expect(khung.textContent).toContain("không lưu bài làm trên máy chủ");
    expect(screen.getByRole("link", { name: "Làm bài để có hồ sơ riêng của con" })).toBeTruthy();
    expect(container.querySelectorAll(".ggd-trang-in")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: hoSoRobotChung()[2]!.nhanVat }));
    expect(container.querySelectorAll(".ggd-trang-in")).toHaveLength(1);
    expect(screen.getByTestId("disc-ho-so-chung").textContent).toContain("KHÔNG phải kết quả của con");
    fireEvent.click(screen.getByRole("button", { name: "Tải bản giới thiệu chung (ảnh PNG)" }));
    await waitFor(() => expect(vi.mocked(taiAnhHoSo).mock.calls[0]![1]).toBe("gioi-thieu-robot-satarobo.png"));
  });
});
