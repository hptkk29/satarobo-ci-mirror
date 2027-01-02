// @vitest-environment jsdom
/**
 * [FX-BOOT] public/pub/fx.js KHÔNG được che trang bằng màn khởi động giả (OD-05, 29/11/2026).
 *
 * Trước bản vá, lượt mở đầu tiên của mỗi tab phủ kín trang đã vẽ xong bằng lớp «SATA-OS khởi động…» ~1,35s (+0,45s mờ),
 * chặn bấm. Test CHẠY THẬT fx.js trong jsdom rồi soi DOM; kèm đối chứng dương (lượt thứ hai vẫn có hiệu ứng chuyển trang)
 * để chắc script có chạy tới đúng đoạn đó — «không thấy lớp phủ» một mình thì đúng cả khi script chết ngay dòng đầu.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const MA = readFileSync(resolve(process.cwd(), "public/pub/fx.js"), "utf8");

function chayFx() {
  // IIFE của site: chạy trong phạm vi toàn cục của jsdom y như thẻ <script>.
  new Function(MA).call(window);
}

describe("[FX-BOOT] không còn màn khởi động giả", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    // fx.js tự thoát nếu đã chạy trong cùng `window`. Và ép «không phải máy yếu»: chế độ nhẹ thoát trước đoạn boot,
    // khi đó ca «không thấy lớp phủ» xanh mà chẳng kiểm gì.
    const w = window as unknown as Record<string, unknown>;
    delete w.__sataFx;
    delete w.__noBoot;
    w.__sataLite = false;
    document.head.innerHTML = "";
    document.body.innerHTML = "<main><h1>Nội dung đã sẵn sàng</h1></main>";
    vi.stubGlobal(
      "matchMedia",
      (q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} }),
    );
    vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  });
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("[FX-BOOT-01] lượt mở ĐẦU của tab: không lớp phủ, không chữ khởi động", () => {
    chayFx();
    expect(document.querySelector(".fx-boot")).toBeNull();
    expect(document.body.textContent).not.toContain("SATA-OS");
    expect(document.querySelector("h1")?.textContent).toBe("Nội dung đã sẵn sàng");
    // Script đã chạy tới đoạn boot: nó chèn CSS và đánh dấu tab đã vào.
    expect(document.getElementById("sata-fx")).not.toBeNull();
    expect(sessionStorage.getItem("sata-boot")).toBe("1");
  });

  it("[FX-BOOT-02] ĐỐI CHỨNG: lượt sau của cùng tab vẫn có hiệu ứng chuyển trang ngắn, tự gỡ ≤ 650ms", () => {
    sessionStorage.setItem("sata-boot", "1");
    chayFx();
    expect(document.querySelector(".fx-wipe")).not.toBeNull();
    vi.advanceTimersByTime(651);
    expect(document.querySelector(".fx-wipe")).toBeNull();
  });

  it("[FX-BOOT-03] mã không còn lớp phủ khởi động (CSS lẫn phần dựng DOM)", () => {
    expect(MA).not.toContain("fx-boot");
    expect(MA).not.toContain("SATA-OS");
  });
});
