// @vitest-environment jsdom
// [GGD-XGT] Mốc «đã xem giá trị»: không đếm lúc vừa mở trang, đếm đúng một lần, bám theo mốc khi đổi báo cáo Lan / Minh.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ghi = vi.hoisted(() => vi.fn());
vi.mock("@/lib/goc-gia-dinh/su-kien", () => ({ ghiSuKien: ghi }));
import { CHO_XEM_MS, useXemGiaTri } from "./dung-xem-gia-tri";

let dang: { o: Element; cb: (ds: { isIntersecting: boolean }[]) => void }[] = [];
const thay = (co: boolean) => act(() => dang.forEach((d) => d.cb([{ isIntersecting: co }])));
const cuonToi = (y: number) => {
  Object.defineProperty(window, "scrollY", { value: y, configurable: true });
  act(() => void window.dispatchEvent(new Event("scroll")));
};
function Trang({ be }: { be: string }) {
  const moc = useXemGiaTri("suc-khoe");
  return (
    <section key={be}>
      <div ref={moc} data-be={be} />
    </section>
  );
}
beforeEach(() => {
  vi.useFakeTimers();
  dang = [];
  ghi.mockReset();
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      cb: (ds: { isIntersecting: boolean }[]) => void;
      constructor(cb: (ds: { isIntersecting: boolean }[]) => void) {
        this.cb = cb;
      }
      observe(o: Element) {
        dang.push({ o, cb: this.cb });
      }
      disconnect() {
        dang = dang.filter((d) => d.cb !== this.cb);
      }
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("[GGD-XGT]", () => {
  it("mốc nằm sẵn trong màn lớn: vừa mở chưa tính; cuộn hoặc để yên đủ lâu mới tính, một lần", () => {
    render(<Trang be="Lan" />);
    thay(true);
    expect(ghi).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(CHO_XEM_MS - 1));
    expect(ghi).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(ghi.mock.calls).toEqual([["value_view", { tinhNang: "suc-khoe" }]]);
    cuonToi(300);
    expect(ghi).toHaveBeenCalledTimes(1);
  });
  it("thấy mốc rồi cuộn ⇒ tính ngay", () => {
    render(<Trang be="Lan" />);
    thay(true);
    cuonToi(10);
    expect(ghi).toHaveBeenCalledTimes(1);
  });
  it("chưa thấy mốc thì cuộn hay chờ bao lâu cũng không tính", () => {
    render(<Trang be="Lan" />);
    thay(false);
    cuonToi(200);
    act(() => void vi.advanceTimersByTime(CHO_XEM_MS * 3));
    expect(ghi).not.toHaveBeenCalled();
  });
  it("đổi sang bé khác TRƯỚC khi cuộn tới ⇒ vẫn đếm, đổi đi đổi lại vẫn một lần", () => {
    const { rerender } = render(<Trang be="Lan" />);
    rerender(<Trang be="Minh" />);
    expect(dang.map((d) => d.o.getAttribute("data-be"))).toEqual(["Minh"]);
    cuonToi(500);
    thay(true);
    expect(ghi).toHaveBeenCalledTimes(1);
    rerender(<Trang be="Lan" />);
    thay(true);
    expect(ghi).toHaveBeenCalledTimes(1);
  });
});
