// @vitest-environment jsdom
/**
 * [HS-CL-*] «Bé đang chọn» từ hồ sơ — phần CLIENT: lựa chọn trực tiếp thắng hồ sơ, không mạng, storage bị chặn ⇒ im lặng.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { batGiuLau } from "@/components/public/suc-khoe/kho-bai-do";
import { docBe, ghiBe } from "@/lib/goc-gia-dinh/be-dang-chon";
import { GhiBeTuHoSo } from "./be-tu-ho-so-client";

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("[HS-CL-01] ghi / không ghi đè", () => {
  it("chưa có bé ⇒ ghi {lop, nguon:'ho-so'} và render rỗng", () => {
    const { container } = render(<GhiBeTuHoSo lop={10} />);
    expect(container.innerHTML).toBe("");
    const be = docBe();
    expect(be?.lop).toBe(10);
    expect(be?.nguon).toBe("ho-so");
    expect(be?.uocTinh).toBeUndefined(); // lớp hồ sơ không bị coi là «ước tính»
  });
  it("đã có bé trong tab (khách/PH chọn trực tiếp) ⇒ KHÔNG ghi đè", () => {
    ghiBe({ lop: 3, nguon: "disc" });
    render(<GhiBeTuHoSo lop={10} />);
    const be = docBe();
    expect(be?.lop).toBe(3);
    expect(be?.nguon).toBe("disc");
  });
  it("chỉ có bản GIỮ LÂU hợp lệ trên máy (tab trống) cũng tính là «đã có bé» ⇒ không ghi đè", () => {
    batGiuLau(); // khách đã đồng ý «giữ 30 ngày»
    ghiBe({ lop: 6, nguon: "tu-sach" });
    window.sessionStorage.clear(); // tab mới: chỉ còn bản trên máy
    render(<GhiBeTuHoSo lop={10} />);
    const be = docBe();
    expect(be?.lop).toBe(6);
    expect(be?.nguon).toBe("tu-sach");
  });
  it("lớp ngoài 1..12 ⇒ không ghi gì", () => {
    render(<GhiBeTuHoSo lop={13} />);
    expect(docBe()).toBeNull();
    cleanup();
    render(<GhiBeTuHoSo lop={0} />);
    expect(docBe()).toBeNull();
  });
});

describe("[HS-CL-02] im lặng khi storage bị chặn · không mạng", () => {
  it("sessionStorage ném lỗi ⇒ không ném, không vỡ render", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => render(<GhiBeTuHoSo lop={10} />)).not.toThrow();
  });
  it("không gọi fetch / sendBeacon", () => {
    const f = vi.fn();
    const b = vi.fn();
    vi.stubGlobal("fetch", f);
    Object.defineProperty(window.navigator, "sendBeacon", { value: b, configurable: true });
    render(<GhiBeTuHoSo lop={10} />);
    expect(f).not.toHaveBeenCalled();
    expect(b).not.toHaveBeenCalled();
  });
});
