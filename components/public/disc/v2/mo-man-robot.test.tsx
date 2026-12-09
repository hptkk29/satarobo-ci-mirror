// @vitest-environment jsdom
/**
 * [GGD-DISC-LO] Màn lộ diện Robot đi theo ĐIỂM: tên = đúng `neuTen` của màn kết quả; không gọi được tên nào (phổ đều, dưới giữa thang,
 * phần của con chưa kết luận) thì không mở màn. Không có tên bé, không có lời hứa tải ảnh.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { engineThat } from "@/lib/disc/engine-that";
import { docTheoDiem } from "@/lib/disc/chu-theo-diem";
import { chamCongKhai } from "@/lib/disc/ket-qua-cong-khai/cham";
import type { KetQuaCongKhai, MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { doCau, NAM_MAU, traLoi } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";
import { MO_MAN_MS, boQuaMoMan } from "./mo-man-robot";
import { MoManRobot as MoManRobotTomTat, coMoMan as coMoManTomTat } from "./mo-man-robot";
import { rutTomTat } from "@/lib/disc/ket-qua-cong-khai/tom-tat";
import type { KetQuaCongKhai as KQDayDu } from "@/lib/disc/ket-qua-cong-khai/kieu";

// HF4 (W1): màn lộ diện nhận bản TÓM TẮT (máy chủ rút bằng `rutTomTat`, đúng đường `/api/disc/ket-qua`). Test vẫn chấm bằng engine thật rồi rút như máy chủ.
const coMoMan = (k: KQDayDu) => coMoManTomTat(rutTomTat(k));
const MoManRobot = ({ ketQua, onXem }: { ketQua: KQDayDu; onXem: () => void }) => <MoManRobotTomTat ketQua={rutTomTat(ketQua)} onXem={onXem} />;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const CON = { namSinh: NAM_MAU - 4, bacHoc: "MN" } as const;
const NHOM: readonly MaNhom[] = ["D", "I", "S", "C"];

/** Mức trả lời (1–5) cho từng xu hướng của bài con. */
function cham(muc: Record<MaNhom, number>): KetQuaCongKhai {
  const boPH = engineThat.chonBoDe({ vai: "PH", namSinh: NAM_MAU - 35, namNay: NAM_MAU })!;
  const boHS = engineThat.chonBoDe({ vai: "HS", ...CON, namNay: NAM_MAU })!;
  const dap = (ma: string, m: Record<MaNhom, number>) => {
    const { max } = doCau(ma);
    return traLoi(ma, (t) => Math.max(1, Math.min(max, m[t as MaNhom])));
  };
  const r = chamCongKhai({ con: CON, bai: { phuHuynh: { maBoDe: boPH.ma, traLoi: dap(boPH.ma, { D: 5, I: 4, S: 2, C: 1 }) }, hocSinh: { maBoDe: boHS.ma, traLoi: dap(boHS.ma, muc) } } }, engineThat, NAM_MAU);
  if (!r.ok) throw new Error("không chấm được");
  return r.ketQua;
}

describe("[GGD-DISC-LO-01] có mở màn hay không", () => {
  it.each<[string, Record<MaNhom, number>, number]>([
    ["một đỉnh rõ", { D: 5, I: 1, S: 1, C: 1 }, 1],
    ["hai đỉnh bằng nhau", { D: 5, I: 5, S: 1, C: 1 }, 2],
    ["đứng đầu vẫn dưới giữa thang", { D: 2, I: 1, S: 1, C: 1 }, 0],
    ["bốn xu hướng bằng nhau", { D: 5, I: 5, S: 5, C: 5 }, 0],
  ])("%s", (_ten, muc, soRobot) => {
    const kq = cham(muc);
    const con = kq.hocSinh;
    const neuTen = con.ok ? docTheoDiem(con, kq.nhom).neuTen : [];
    expect(neuTen).toHaveLength(soRobot); // đối chứng: đúng dạng điểm muốn thử
    expect(coMoMan(kq)).toBe(soRobot > 0);
    if (soRobot === 0) return;
    render(<MoManRobot ketQua={kq} onXem={() => {}} />);
    const man = screen.getByTestId("disc-v2-mo-man");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(neuTen.map((n) => n.nhanVat).join(" + "));
    expect(man.querySelectorAll(".g2-robot")).toHaveLength(soRobot);
    for (const n of NHOM.filter((m) => !neuTen.some((x) => x.ma === m))) expect(man.textContent).not.toContain(kq.nhom.find((x) => x.ma === n)!.nhanVat);
    expect(man.textContent).toContain("không phải chẩn đoán tâm lý");
    expect(man.textContent).not.toMatch(/\bBin\b|Lưu ảnh|Zalo/);
  });
});

describe("[GGD-DISC-LO-02] hai lối đều sang kết quả", () => {
  it("«Xem kết quả của con» và «Bỏ qua hiệu ứng» gọi cùng một việc", () => {
    const onXem = vi.fn();
    render(<MoManRobot ketQua={cham({ D: 5, I: 1, S: 1, C: 1 })} onXem={onXem} />);
    fireEvent.click(screen.getByRole("button", { name: "Xem kết quả của con" }));
    fireEvent.click(screen.getByRole("button", { name: "Bỏ qua hiệu ứng" }));
    expect(onXem).toHaveBeenCalledTimes(2);
  });
});

describe("[GGD-DISC-LO-03] không bắt chờ, không bắt bấm", () => {
  const kq = () => cham({ D: 5, I: 1, S: 1, C: 1 });

  it("không bấm gì ⇒ tự qua, trong trần 1,2 giây, đúng MỘT lần (nơi gọi dựng lại không làm đồng hồ chạy lại)", () => {
    vi.useFakeTimers();
    expect(MO_MAN_MS).toBeLessThanOrEqual(1200);
    const dau = vi.fn();
    const sau = vi.fn();
    const k = kq();
    const { rerender } = render(<MoManRobot ketQua={k} onXem={dau} />);
    act(() => void vi.advanceTimersByTime(MO_MAN_MS - 100));
    expect(dau).not.toHaveBeenCalled();
    rerender(<MoManRobot ketQua={k} onXem={sau} />);
    act(() => void vi.advanceTimersByTime(100));
    expect(sau).toHaveBeenCalledTimes(1);
    expect(dau).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(5000));
    expect(sau).toHaveBeenCalledTimes(1);
  });

  it("rời màn trước hạn thì đồng hồ bị huỷ", () => {
    vi.useFakeTimers();
    const onXem = vi.fn();
    const { unmount } = render(<MoManRobot ketQua={kq()} onXem={onXem} />);
    unmount();
    act(() => void vi.advanceTimersByTime(5000));
    expect(onXem).not.toHaveBeenCalled();
  });

  it("hai nút bật ngay từ khung hình đầu", () => {
    render(<MoManRobot ketQua={kq()} onXem={() => {}} />);
    for (const ten of ["Xem kết quả của con", "Bỏ qua hiệu ứng"]) expect((screen.getByRole("button", { name: ten }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("giảm chuyển động ⇒ bỏ qua màn; đối chứng: không chọn thì không bỏ qua", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q === "(prefers-reduced-motion: reduce)" }));
    expect(boQuaMoMan()).toBe(true);
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(boQuaMoMan()).toBe(false);
  });
});
