// @vitest-environment jsdom
/**
 * [GGD-DISC-UI-*] Hành trình DISC V2 — bộ đề THẬT dựng bằng engine ở phía test (như `page.tsx` làm ở máy chủ), điểm chấm bằng đúng
 * `chamCongKhai`. Không mạng, không DB.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { boDeChoKhach, type BoDeChoKhach } from "@/lib/disc/engine";
import { engineThat } from "@/lib/disc/engine-that";
import { chamCongKhai } from "@/lib/disc/ket-qua-cong-khai/cham";
import { KHOA_KET_QUA_V2, KHOA_NHAP_V2, ghiNhapV2 } from "@/components/disc/may-v2";
import { xoaDuLieuDiscTrenMay } from "@/components/disc/xoa-tren-may";
import type { GoiBoDe, GoiLuu } from "@/components/disc/api-client";
import { HanhTrinhDiscV2, type GoiCham } from "./hanh-trinh-v2";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { boQuaDiscDeMoiSauKetQua } from "@/lib/goc-gia-dinh/qua/disc";
import { TRE_TU_CHUYEN_MS } from "./lam-bai";

const NAM = 2026;
const boDePH = boDeChoKhach(engineThat, { vai: "PH", namSinh: NAM - 35, namNay: NAM }) as BoDeChoKhach;
const boCon = (bacHoc: string, namSinh: number) => boDeChoKhach(engineThat, { vai: "HS", bacHoc, namSinh, namNay: NAM }) as BoDeChoKhach;

const layBoDe = vi.fn<GoiBoDe>(async (d) => ({ ok: true, boDe: boCon(d.bacHoc!, d.namSinh) }));
const goiCham = vi.fn<GoiCham>(async (body) => {
  const r = chamCongKhai(body, engineThat, NAM);
  return r.ok ? r : { ok: false, thongBao: r.loi };
});
const goiApi = vi.fn<GoiLuu>();
const gtag = vi.fn();

const dung = () =>
  render(<HanhTrinhDiscV2 boDePH={boDePH} namNay={NAM} boQua={null} layBoDe={layBoDe} goiCham={goiCham} goiApi={goiApi} homNay={new Date("2026-11-01T03:00:00Z")} sinhKhoa={() => "khoa-ngau-nhien-0123456789"} />);

/** Số lần màn đang hiện nói «không có câu nào đúng hay sai» (W2-12: đúng MỘT lần, kể cả chữ của engine). */
const motLanKhongDungSai = () => (screen.getByTestId("disc-v2-lam-bai").textContent!.match(/không có câu nào đúng hay sai/gi) ?? []).length;

beforeEach(() => {
  const map = new Map<string, string>();
  Object.defineProperty(window, "sessionStorage", {
    configurable: true,
    value: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k), clear: () => map.clear() },
  });
  (window as unknown as { gtag: unknown }).gtag = gtag;
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const soCauHien = () => screen.getByTestId("disc-v2-so-cau").textContent;
const muc = () => Array.from(screen.getByTestId("disc-v2-lam-bai").querySelectorAll<HTMLButtonElement>(".dv2-muc"));

async function vaoBai(namSinh = "2016") {
  dung();
  fireEvent.change(screen.getByLabelText("Năm sinh của con"), { target: { value: namSinh } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
  });
  await screen.findByTestId("disc-v2-lam-bai");
}

/** Trả lời cả một phần: mỗi câu chọn một mức xoay vòng rồi chờ tự chuyển. */
async function lamHetPhan(soCau: number) {
  for (let i = 0; i < soCau; i++) {
    fireEvent.click(muc()[(i * 7 + (i % 3)) % muc().length]!);
    if (i < soCau - 1) await act(async () => void vi.advanceTimersByTime(TRE_TU_CHUYEN_MS));
  }
}

describe("[GGD-DISC-UI-01] trước câu 1 chỉ hỏi năm sinh + lớp của con", () => {
  it("không có ô tên / SĐT / vai trò; lớp tự điền từ năm sinh", async () => {
    dung();
    const form = screen.getByTestId("disc-v2-chon");
    expect(form.querySelectorAll("input")).toHaveLength(1);
    expect(form.textContent).not.toMatch(/Họ và tên|Số điện thoại \(|Bạn là/);
    fireEvent.change(screen.getByLabelText("Năm sinh của con"), { target: { value: "2016" } });
    expect(screen.getByRole("button", { name: "Lớp 5" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("[GGD-DISC-UI-02] làm bài: đủ câu, tự chuyển ≤ 300ms, câu cuối không tự nộp", () => {
  it("chạy trọn hai phần ra kết quả ngay, không hỏi SĐT", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    expect(TRE_TU_CHUYEN_MS).toBeLessThanOrEqual(300);
    await vaoBai();
    const nHS = boCon("5", 2016).cauHoi.length;
    const tong = boDePH.cauHoi.length + nHS;
    const nPH = boDePH.cauHoi.length;
    expect(soCauHien()).toBe(`Câu 1/${nPH}`);
    expect(screen.getByTestId("disc-v2-phan").textContent).toBe("Phần 1/2 · ba/mẹ");
    // Thanh tiến độ vẫn đo TOÀN bài (hai đoạn).
    expect(screen.getByRole("progressbar").getAttribute("aria-valuemax")).toBe(String(tong));
    expect(motLanKhongDungSai()).toBe(1);
    fireEvent.click(muc()[0]!);
    expect(soCauHien()).toBe(`Câu 1/${nPH}`);
    await act(async () => void vi.advanceTimersByTime(TRE_TU_CHUYEN_MS));
    expect(soCauHien()).toBe(`Câu 2/${nPH}`);
    // Quay lại sửa được, và chạm lại đúng ô đã chọn vẫn đi tiếp.
    fireEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    expect(muc()[0]!.getAttribute("aria-pressed")).toBe("true");
    await lamHetPhan(boDePH.cauHoi.length);
    expect(goiCham).not.toHaveBeenCalled();
    await act(async () => void vi.advanceTimersByTime(2000));
    expect(soCauHien()).toBe(`Câu ${nPH}/${nPH}`);
    fireEvent.click(screen.getByTestId("disc-v2-xong-phan"));
    expect(screen.getByTestId("disc-v2-phan").textContent).toBe("Phần 2/2 · con");
    expect(soCauHien()).toBe(`Câu 1/${nHS}`);
    expect(screen.getByTestId("disc-v2-loi-dau").textContent).toContain("Phần 1 đã xong và được giữ trong tab này.");
    // W2-12 cho cả phần của con: câu dẫn bộ tiểu học đã nói thì lời giao diện không nói lại.
    expect(motLanKhongDungSai()).toBe(1);
    await lamHetPhan(nHS);
    await act(async () => void vi.advanceTimersByTime(2000));
    expect(goiCham).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByTestId("disc-v2-xong-phan"));
    });
    await screen.findByTestId("disc-v2-ket-qua");

    // Đủ câu của cả hai bộ đi tới đường chấm.
    const body = goiCham.mock.calls[0]![0] as { con: unknown; bai: { phuHuynh: { traLoi: object }; hocSinh: { traLoi: object } } };
    expect(Object.keys(body.bai.phuHuynh.traLoi)).toHaveLength(boDePH.cauHoi.length);
    expect(Object.keys(body.bai.hocSinh.traLoi)).toHaveLength(nHS);
    expect(Object.keys(body.con as object).sort()).toEqual(["bacHoc", "namSinh"]);
    expect(document.body.textContent).toContain("không phải chẩn đoán tâm lý");
    expect(goiApi).not.toHaveBeenCalled();

    // Đo lường: chỉ tên mốc, feature, số thứ tự câu.
    const ten = gtag.mock.calls.map((c) => c[1]);
    for (const t of ["experience_start", "experience_step", "experience_complete", "result_view"]) expect(ten).toContain(t);
    for (const c of gtag.mock.calls) {
      for (const k of Object.keys(c[2] as object)) expect(["feature", "step"]).toContain(k);
    }
    expect(gtag.mock.calls.filter((c) => c[1] === "experience_step")).toHaveLength(tong);

    // Kết quả giữ trên máy, không tên/SĐT; nút xoá dọn sạch cả nháp lẫn kết quả.
    expect(window.sessionStorage.getItem(KHOA_KET_QUA_V2)).toBeTruthy();
    const nhap = window.sessionStorage.getItem(KHOA_NHAP_V2)!;
    expect(nhap).not.toMatch(/hoTen|soDienThoai|email/);
    // Khoá lưu nằm trong nháp: tải lại trang rồi lưu lại vẫn là MỘT bản ghi.
    expect((JSON.parse(nhap) as { idempotencyKey?: string }).idempotencyKey).toBe("khoa-ngau-nhien-0123456789");
    fireEvent.click(screen.getByTestId("disc-v2-xoa"));
    expect(window.sessionStorage.getItem(KHOA_KET_QUA_V2)).toBeNull();
    expect(window.sessionStorage.getItem(KHOA_NHAP_V2)).toBeNull();
    expect(screen.getByTestId("disc-v2-chon")).toBeTruthy();
  }, 20_000);
});

/** Chạy trọn hai phần; `mucCon` chọn mức cho từng câu của con. Trả về khi màn kết quả đã hiện. */
async function chayToiKetQua(mucCon: (i: number, soMuc: number) => number) {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  render(<HanhTrinhDiscV2 boDePH={boDePH} namNay={NAM} boQua={boQuaDangBat("disc")} layBoDe={layBoDe} goiCham={goiCham} goiApi={goiApi} homNay={new Date("2026-11-01T03:00:00Z")} sinhKhoa={() => "khoa-ngau-nhien-0123456789"} />);
  fireEvent.change(screen.getByLabelText("Năm sinh của con"), { target: { value: "2016" } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
  });
  await screen.findByTestId("disc-v2-lam-bai");
  await lamHetPhan(boDePH.cauHoi.length);
  await act(async () => void vi.advanceTimersByTime(2000));
  fireEvent.click(screen.getByTestId("disc-v2-xong-phan"));
  const nHS = boCon("5", 2016).cauHoi.length;
  for (let i = 0; i < nHS; i++) {
    fireEvent.click(muc()[mucCon(i, muc().length)]!);
    if (i < nHS - 1) await act(async () => void vi.advanceTimersByTime(TRE_TU_CHUYEN_MS));
  }
  await act(async () => void vi.advanceTimersByTime(2000));
  await act(async () => {
    fireEvent.click(screen.getByTestId("disc-v2-xong-phan"));
  });
  await screen.findByTestId("disc-v2-ket-qua");
  const cham = await goiCham.mock.results.at(-1)!.value;
  return (cham as { ketQua: { hocSinh: { ok: boolean } } }).ketQua.hocSinh.ok;
}

describe("[GGD-W2-09] lời mời sau kết quả chỉ hứa thứ lượt này thật sự nhận được", () => {
  const tenHoSo = boQuaDangBat("disc")!.mon.find((m) => m.id === "ho-so-robot")!.ten;
  const khoiMoi = () => screen.getByTestId("khoi-nhan-qua").textContent ?? "";

  it("phần của con toàn mức giữa (engine không kết luận) ⇒ không nhắc Hồ sơ Robot; các món khác vẫn mời", async () => {
    expect(await chayToiKetQua((_i, so) => Math.floor(so / 2))).toBe(false);
    expect(khoiMoi()).not.toContain(tenHoSo);
    expect(khoiMoi()).not.toMatch(/Hồ sơ riêng|3–4 trang/);
    expect(khoiMoi()).toContain(boQuaDangBat("disc")!.mon.find((m) => m.id === "cam-nang")!.ten);
  }, 20_000);

  it("đối chứng dương: lượt kết luận được ⇒ lời mời có Hồ sơ Robot", async () => {
    expect(await chayToiKetQua((i, so) => (i * 7 + (i % 3)) % so)).toBe(true);
    expect(khoiMoi()).toContain(tenHoSo);
  }, 20_000);

  it("hàm thuần: bộ chỉ còn món hồ sơ mà không kết luận được ⇒ không mời", () => {
    const bo = boQuaDangBat("disc")!;
    const chiHoSo = { ...bo, mon: bo.mon.filter((m) => m.id === "ho-so-robot") };
    expect(boQuaDiscDeMoiSauKetQua(chiHoSo, false)).toBeNull();
    expect(boQuaDiscDeMoiSauKetQua(chiHoSo, true)).toBe(chiHoSo);
    expect(boQuaDiscDeMoiSauKetQua(null, true)).toBeNull();
  });
});

describe("[GGD-DISC-UI-03] quay lại làm tiếp + xoá dữ liệu trên máy", () => {
  const bo = boCon("5", 2016);
  const nhap = () =>
    ghiNhapV2(
      window.sessionStorage,
      { con: { namSinh: 2016, bacHoc: "5" }, maBoDe: { PH: boDePH.ma, HS: bo.ma }, phan: "PH", traLoi: { PH: { [boDePH.cauHoi[0]!.id]: 2 }, HS: {} }, cau: { PH: 1, HS: 0 }, hoTen: "Tên Lọt" } as never,
      Date.now(),
    );

  it("nháp không nhận trường lạ; làm tiếp đúng câu đang dở", async () => {
    nhap();
    expect(window.sessionStorage.getItem(KHOA_NHAP_V2)).not.toContain("Tên Lọt");
    dung();
    await act(async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Làm tiếp" }));
    });
    await waitFor(() => expect(soCauHien()).toBe(`Câu 2/${boDePH.cauHoi.length}`));
    expect(gtag.mock.calls.map((c) => c[1])).toContain("experience_resume");
  });

  it("nút «Xoá dữ liệu DISC trên máy này» xoá cả khoá V2", () => {
    nhap();
    window.sessionStorage.setItem(KHOA_KET_QUA_V2, "{}");
    expect(xoaDuLieuDiscTrenMay()).toBe(true);
    expect(window.sessionStorage.getItem(KHOA_NHAP_V2)).toBeNull();
    expect(window.sessionStorage.getItem(KHOA_KET_QUA_V2)).toBeNull();
  });
});
