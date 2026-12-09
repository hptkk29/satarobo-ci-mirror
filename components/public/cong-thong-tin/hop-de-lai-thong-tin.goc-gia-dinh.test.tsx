// @vitest-environment jsdom
/** [GGD-HOP-*] Hộp «để lại thông tin» khi máy chủ báo bản tách ô (cờ Góc gia đình V2). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CongThongTinProvider, useCongThongTin } from "./hop-de-lai-thong-tin";

const CAU_HINH = { tieuDe: "t", moTa: "m", nut: "Lưu và tải về", okMoTa: "ok", okNut: "Tải sách" };
function Nut() {
  const { yeuCau } = useCongThongTin();
  return (
    <button type="button" onClick={() => yeuCau(() => undefined)}>
      TAI
    </button>
  );
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("[GGD-HOP-01]", () => {
  it("ô bắt buộc không còn «và tư vấn»; ô tư vấn riêng KHÔNG tích sẵn; gửi đúng lựa chọn", async () => {
    const f = vi.fn(async (url: string) => ({
      ok: true,
      json: async () => (String(url).includes("dia-chi") ? { ok: true, thanhPho: ["Tp Đà Nẵng"], macDinh: "Tp Đà Nẵng", phuong: ["Phường Hải Châu"], gocGiaDinhV2: true } : { ok: true }),
    }));
    vi.stubGlobal("fetch", f);
    render(
      <CongThongTinProvider nguon="tu-sach" daMoKhoaBanDau={false} cauHinh={CAU_HINH}>
        <Nut />
      </CongThongTinProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "TAI" }));
    const tuVan = (await screen.findByTestId("lg-tu-van")) as HTMLInputElement;
    expect(tuVan.checked).toBe(false);
    expect(screen.queryByText(/để gửi tài liệu và tư vấn/)).toBeNull();
    fireEvent.change(screen.getByLabelText(/Họ và tên/), { target: { value: "Nguyễn Thị Lan" } });
    fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: "0905123456" } });
    fireEvent.change(screen.getByLabelText(/Phường \/ Xã/), { target: { value: "Phường Hải Châu" } });
    fireEvent.click(screen.getByLabelText(/để gửi tài liệu\./));
    fireEvent.click(screen.getByRole("button", { name: /Lưu và tải về/ }));
    await waitFor(() => expect(f.mock.calls.some((c) => String(c[0]).includes("de-lai"))).toBe(true));
    const goi = f.mock.calls.find((c) => String(c[0]).includes("de-lai")) as unknown as [string, RequestInit];
    expect(JSON.parse(String(goi[1].body)).dongY).toEqual({ xuLyHoSo: true, tiepThi: false, tuVan: false });
  });
});

describe("[GGD-HOP-02] W2-18: bản V2 chỉ bắt buộc SĐT + đồng ý", () => {
  const giaMang = (danhMucHong = false) =>
    vi.fn(async (url: string) => {
      if (String(url).includes("dia-chi")) {
        if (danhMucHong) return { ok: false, json: async () => ({}) };
        return { ok: true, json: async () => ({ ok: true, thanhPho: ["Tp Đà Nẵng"], macDinh: "Tp Đà Nẵng", phuong: ["Phường Hải Châu"], gocGiaDinhV2: true }) };
      }
      return { ok: true, json: async () => ({ ok: true }) };
    });
  const moHopV2 = async (f: ReturnType<typeof giaMang>) => {
    vi.stubGlobal("fetch", f);
    window.localStorage.clear();
    render(
      <CongThongTinProvider nguon="tu-sach" daMoKhoaBanDau={false} cauHinh={CAU_HINH} lienHeToiThieu>
        <Nut />
      </CongThongTinProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "TAI" }));
    await screen.findByTestId("hop-de-lai-thong-tin");
    await waitFor(() => expect(f).toHaveBeenCalled());
  };
  const than = (f: ReturnType<typeof giaMang>) => {
    const goi = f.mock.calls.find((c) => String(c[0]).includes("de-lai")) as unknown as [string, RequestInit] | undefined;
    return goi ? (JSON.parse(String(goi[1].body)) as Record<string, unknown>) : null;
  };
  const dienSdtVaDongY = () => {
    fireEvent.change(screen.getByLabelText(/^Số điện thoại/), { target: { value: "0905 123 456" } });
    fireEvent.click(screen.getByLabelText(/để gửi tài liệu\./));
  };
  const gui = () => fireEvent.click(screen.getByRole("button", { name: /Lưu và tải về/ }));

  it("SĐT đứng đầu và được đặt tiêu điểm; họ tên + khu vực gập, ghi «không bắt buộc», không dấu bắt buộc, không ô nào tích sẵn", async () => {
    await moHopV2(giaMang());
    const sdt = screen.getByLabelText(/^Số điện thoại/);
    expect(document.activeElement).toBe(sdt);
    const them = document.querySelector<HTMLDetailsElement>("details.lg-them")!;
    expect(them.open).toBe(false);
    expect(them.querySelector("summary")!.textContent).toContain("không bắt buộc");
    for (const id of ["lg-ten", "lg-tinh", "lg-phuong", "lg-dc"]) expect(them.querySelector(`#${id}`), id).not.toBeNull();
    expect(them.querySelector(".lg-bb")).toBeNull();
    expect(sdt.compareDocumentPosition(them) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(Array.from(document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).filter((o) => o.checked)).toEqual([]);
  });

  it("chỉ SĐT + đồng ý ⇒ gửi được; lời cảm ơn không cụt; ô «Nhớ» ẩn khi chưa gõ tên", async () => {
    const f = giaMang();
    await moHopV2(f);
    expect(screen.queryByTestId("lg-nho")).toBeNull();
    dienSdtVaDongY();
    gui();
    await waitFor(() => expect(than(f)).not.toBeNull());
    expect(than(f)).toMatchObject({ hoTen: "", soDienThoai: "0905123456", phuong: "", dongY: { xuLyHoSo: true, tiepThi: false, tuVan: false } });
    expect((await screen.findByRole("status")).textContent).toContain("Cảm ơn anh chị.");
  });

  it("không tích đồng ý ⇒ không gửi", async () => {
    const f = giaMang();
    await moHopV2(f);
    fireEvent.change(screen.getByLabelText(/^Số điện thoại/), { target: { value: "0905123456" } });
    gui();
    expect(await screen.findByText("Anh chị cần đồng ý để Sata Robo gửi kết quả.")).toBeTruthy();
    expect(than(f)).toBeNull();
  });

  it("gõ dở phường mà chưa chọn ⇒ nói ra (không lặng lẽ bỏ), mục gập tự mở", async () => {
    const f = giaMang();
    await moHopV2(f);
    await act(async () => {});
    fireEvent.change(screen.getByLabelText(/Phường \/ Xã/), { target: { value: "hai" } });
    dienSdtVaDongY();
    gui();
    expect(await screen.findByText("Chọn phường/xã trong danh sách, hoặc xoá ô này để bỏ qua.")).toBeTruthy();
    expect(document.querySelector<HTMLDetailsElement>("details.lg-them")!.open).toBe(true);
    expect(than(f)).toBeNull();
  });

  it("danh mục địa chỉ tải HỎNG vẫn gửi được bằng SĐT + đồng ý", async () => {
    const f = giaMang(true);
    await moHopV2(f);
    dienSdtVaDongY();
    gui();
    await waitFor(() => expect(than(f)).not.toBeNull());
    expect(than(f)).toMatchObject({ phuong: "", dongY: { xuLyHoSo: true, tuVan: false } });
  });
});

describe("[GGD-HOP-03] máy chủ từ chối ô khu vực ⇒ câu lỗi phải HIỆN (chỉ bản V2)", () => {
  const CAU = { thanhPho: "Câu lỗi tỉnh của máy chủ.", soNha: "Câu lỗi số nhà của máy chủ." } as const;
  const chay = async (v2: boolean, truong: keyof typeof CAU) => {
    const f = vi.fn(async (url: string) =>
      String(url).includes("dia-chi")
        ? { ok: true, json: async () => ({ ok: true, thanhPho: ["Tp Đà Nẵng"], macDinh: "Tp Đà Nẵng", phuong: ["Phường Hải Châu"], gocGiaDinhV2: v2 }) }
        : { ok: false, json: async () => ({ ok: false, loi: [{ truong, thongBao: CAU[truong] }] }) },
    );
    vi.stubGlobal("fetch", f);
    window.localStorage.clear();
    render(
      <CongThongTinProvider nguon="tu-sach" daMoKhoaBanDau={false} cauHinh={CAU_HINH} lienHeToiThieu={v2}>
        <Nut />
      </CongThongTinProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "TAI" }));
    await waitFor(() => expect(document.querySelector("#lg-phuong")).not.toBeNull());
    await waitFor(() => expect(f).toHaveBeenCalled());
    await act(async () => {});
    fireEvent.change(screen.getByLabelText(/Họ và tên/), { target: { value: "Nguyễn Thị Lan" } });
    fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: "0905123456" } });
    fireEvent.change(screen.getByLabelText(/Phường \/ Xã/), { target: { value: "Phường Hải Châu" } });
    fireEvent.click(screen.getByLabelText(v2 ? /để gửi tài liệu\./ : /để gửi tài liệu và tư vấn/));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Lưu và tải về/ }));
    });
    expect(f.mock.calls.some((c) => String(c[0]).includes("de-lai")), "đối chứng: phiếu đã gửi tới máy chủ").toBe(true);
  };

  it.each([
    ["thanhPho", "#lg-tinh"],
    ["soNha", "#lg-dc"],
  ] as const)("V2, lỗi ở %s ⇒ hiện câu, ô được đánh dấu sai, khối «không bắt buộc» mở", async (truong, o) => {
    await chay(true, truong);
    expect(screen.getByText(CAU[truong]).getAttribute("role")).toBe("alert");
    expect(document.querySelector(o)!.getAttribute("aria-invalid")).toBe("true");
    expect(document.querySelector<HTMLDetailsElement>("details.lg-them")!.open).toBe(true);
  });

  it.each(["thanhPho", "soNha"] as const)("bản cờ TẮT, lỗi ở %s ⇒ giữ nguyên như trước: không thêm câu, không thêm thuộc tính", async (truong) => {
    await chay(false, truong);
    expect(screen.queryByText(CAU[truong])).toBeNull();
    for (const o of ["#lg-tinh", "#lg-dc"]) expect(document.querySelector(o)!.hasAttribute("aria-invalid"), o).toBe(false);
  });
});
