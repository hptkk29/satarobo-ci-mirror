// @vitest-environment jsdom
/** [GGD-DUNG-C] Ba mức gửi đúng lúc: mở ngay · dùng sau 30 giây HIỆN trên màn hình · xem hết khi có dùng VÀ tới cuối. */
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemDungQua } from "./dem-dung-qua";
import { datDongYPhanTich } from "../../../tests/_helpers/dong-y-phan-tich";

let cham: () => void;
const goi = vi.fn(async (_u: string, _i: RequestInit) => new Response(null, { status: 204 }));
const muc = () => goi.mock.calls.map((c) => JSON.parse(String(c[1].body)).muc);
const hien = (v: DocumentVisibilityState) => Object.defineProperty(document, "visibilityState", { configurable: true, value: v });

beforeEach(() => {
  vi.useFakeTimers();
  goi.mockClear();
  hien("visible");
  datDongYPhanTich();
  vi.stubGlobal("fetch", goi);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(f: (x: { isIntersecting: boolean }[]) => void) {
        cham = () => f([{ isIntersecting: true }]);
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const cho = (s: number) => act(() => void vi.advanceTimersByTime(s * 1000));

describe("[GGD-DUNG-C]", () => {
  it("mở ⇒ gửi ngay, thân chỉ có mã bộ + mã món + mức", () => {
    render(<DemDungQua nguon="disc" mon="cam-nang" tuBaoXong={false} />);
    expect(goi.mock.calls[0]![0]).toBe("/api/goc-gia-dinh/qua-su-dung");
    expect(JSON.parse(String(goi.mock.calls[0]![1].body))).toEqual({ nguon: "disc", mon: "cam-nang", muc: "mo" });
  });
  it("cuộn vụt tới cuối trong vài giây CHƯA phải xem hết; đủ 30 giây mới gửi dùng rồi xong, mỗi mức một lần", () => {
    render(<DemDungQua nguon="disc" mon="cam-nang" tuBaoXong={false} />);
    cho(5);
    cham();
    expect(muc()).toEqual(["mo"]);
    cho(25);
    cham();
    cho(60);
    expect(muc()).toEqual(["mo", "dung", "xong"]);
  });
  it("tab ẩn không cộng giờ; chưa tới cuối thì không có «xong»", () => {
    render(<DemDungQua nguon="disc" mon="cam-nang" tuBaoXong={false} />);
    hien("hidden");
    cho(300);
    expect(muc()).toEqual(["mo"]);
    hien("visible");
    cho(30);
    expect(muc()).toEqual(["mo", "dung"]);
  });
  it("trò chơi: cuộn tới cuối không bao giờ thành «xong»", () => {
    render(<DemDungQua nguon="tu-sach" mon="tro-choi-mo-rong" tuBaoXong />);
    cham();
    cho(60);
    expect(muc()).toEqual(["mo", "dung"]);
  });
});
