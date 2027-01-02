/**
 * [HTK-*] Hộp tìm kiếm nhanh (Figma 311:4252): gõ ≥ 2 chữ mới gọi máy chủ (có chờ), chia tab có đếm, ↑/↓ + Enter, Esc đóng, kết quả là liên kết thật,
 * kết quả cũ đến muộn KHÔNG đè kết quả mới, lỗi máy chủ hiện role=alert.
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ tim: vi.fn() }));
vi.mock("../tim-kiem/_actions", () => ({ timKiemNhanhAction: h.tim }));

import { CHO_GO_MS, HopTimKiem } from "./hop-tim-kiem";

const KQ = [
  { loai: "khoa", id: "khoa-1", tieuDe: "An toàn điện & pin robot", nguCanh: "Quá hạn 5 ngày · 25%", href: "/elearning/hoc/e1" },
  { loai: "bai", id: "bai-1", tieuDe: "Xử lý pin phồng", nguCanh: "An toàn điện · video · đã xong", href: "/elearning/hoc/e1/b1" },
  { loai: "bai", id: "bai-2", tieuDe: "Sạc pin đúng cách", nguCanh: "An toàn điện · bài đọc · chưa học", href: "/elearning/hoc/e1/b2" },
] as const;
const dem = { "tat-ca": 3, khoa: 1, bai: 2, "chung-nhan": 0 };

beforeEach(() => {
  vi.useFakeTimers();
  h.tim.mockReset().mockResolvedValue({ ok: true, q: "pin", ds: [...KQ], dem });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const mo = () => {
  render(<HopTimKiem />);
  fireEvent.click(screen.getByRole("button", { name: "Tìm trong khoá của tôi" }));
  return screen.getByRole("searchbox", { name: "Tìm khoá, bài học, chứng nhận" });
};
const go = async (o: HTMLElement, v: string) => {
  fireEvent.change(o, { target: { value: v } });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(CHO_GO_MS + 5);
  });
};

describe("[HTK-01] gõ và tìm", () => {
  it("dưới 2 chữ ⇒ KHÔNG gọi máy chủ và nói «quá ngắn»; từ 2 chữ ⇒ gọi đúng một lần sau khi ngừng gõ", async () => {
    const o = mo();
    await go(o, "p");
    expect(h.tim).not.toHaveBeenCalled();
    expect(screen.getByText(/Từ khoá quá ngắn/)).toBeTruthy();
    fireEvent.change(o, { target: { value: "pi" } });
    fireEvent.change(o, { target: { value: "pin" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(CHO_GO_MS - 50);
    });
    expect(h.tim).not.toHaveBeenCalled(); // còn trong thời gian chờ ⇒ chưa gọi
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60);
    });
    expect(h.tim).toHaveBeenCalledTimes(1);
    expect(h.tim).toHaveBeenCalledWith({ q: "pin" });
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });
  it("kết quả là LIÊN KẾT THẬT tới đúng địa chỉ, từ khớp được tô đậm", async () => {
    await go(mo(), "pin");
    expect(screen.getByRole("link", { name: /Xử lýs*pins*phồng/ }).getAttribute("href")).toBe("/elearning/hoc/e1/b1");
    expect(document.querySelector("li mark")?.textContent?.toLowerCase()).toBe("pin");
  });
  it("máy chủ báo lỗi ⇒ role=alert, không vẽ kết quả", async () => {
    h.tim.mockResolvedValue({ ok: false, loi: "Chưa đăng nhập" });
    await go(mo(), "pin");
    expect(screen.getByRole("alert").textContent).toBe("Chưa đăng nhập");
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });
  it("0 kết quả ⇒ câu «Không tìm thấy», còn kết quả đến muộn của lần gõ CŨ không đè lần mới", async () => {
    let xongCu: (v: unknown) => void = () => {};
    h.tim.mockImplementationOnce(() => new Promise((r) => (xongCu = r)));
    const o = mo();
    await go(o, "pin"); // lần 1: treo
    h.tim.mockResolvedValue({ ok: true, q: "xyz", ds: [], dem: { "tat-ca": 0, khoa: 0, bai: 0, "chung-nhan": 0 } });
    await go(o, "xyz"); // lần 2: xong ngay, 0 kết quả
    expect(screen.getByText(/Không tìm thấy “xyz”/)).toBeTruthy();
    await act(async () => xongCu({ ok: true, q: "pin", ds: [...KQ], dem })); // lần 1 về muộn
    expect(screen.getByText(/Không tìm thấy “xyz”/)).toBeTruthy();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });
});

describe("[HTK-02] tab", () => {
  it("tab có số đếm; chọn «Bài học» chỉ còn 2 dòng bài; «Khoá» còn 1", async () => {
    await go(mo(), "pin");
    expect(screen.getByRole("tab", { name: /Bài học\s*2/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Bài học/ }));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    fireEvent.click(screen.getByRole("tab", { name: /^Khoá/ }));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("tab", { name: /^Khoá/ }).getAttribute("aria-selected")).toBe("true");
  });
});

describe("[HTK-03] bàn phím", () => {
  it("↓ chuyển dòng chọn, ↑ quay vòng; Enter bấm đúng liên kết đang chọn", async () => {
    const o = mo();
    await go(o, "pin");
    const chon = () => screen.getAllByRole("link", { name: /pin|Pin/ }).filter((a) => a.id.startsWith("hop-tim-")).findIndex((a) => a.getAttribute("aria-current") === "true");
    expect(chon()).toBe(0);
    fireEvent.keyDown(o, { key: "ArrowDown" });
    expect(chon()).toBe(1);
    fireEvent.keyDown(o, { key: "ArrowUp" });
    fireEvent.keyDown(o, { key: "ArrowUp" });
    expect(chon()).toBe(2);
    const bam = vi.fn((e: Event) => e.preventDefault());
    const lk = screen.getByRole("link", { name: /Sạcs*pins*đúng cách/ });
    lk.addEventListener("click", bam);
    fireEvent.keyDown(o, { key: "Enter" });
    expect(bam).toHaveBeenCalledTimes(1);
  });
  it("đóng hộp rồi mở lại ⇒ ô tìm trống, không còn kết quả cũ", async () => {
    const o = mo();
    await go(o, "pin");
    fireEvent.keyDown(o, { key: "Escape" });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    fireEvent.click(screen.getByRole("button", { name: "Tìm trong khoá của tôi" }));
    const o2 = screen.getByRole("searchbox", { name: "Tìm khoá, bài học, chứng nhận" }) as HTMLInputElement;
    expect(o2.value).toBe("");
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });
});

describe("[HTK-04] đường sang trang đầy đủ", () => {
  it("«Xem tất cả kết quả» chỉ hiện khi đủ 2 chữ và mang từ khoá đã mã hoá", async () => {
    const o = mo();
    expect(screen.queryByRole("link", { name: "Xem tất cả kết quả" })).toBeNull();
    await go(o, "pin pin");
    expect(screen.getByRole("link", { name: "Xem tất cả kết quả" }).getAttribute("href")).toBe("/elearning/tim-kiem?q=pin%20pin");
  });
});
