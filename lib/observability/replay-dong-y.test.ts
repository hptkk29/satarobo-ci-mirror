// @vitest-environment jsdom
/** [RPL] Sentry Replay: ghi phiên chỉ khi đồng ý phân tích; khu DISC / sức khỏe bị chặn nội dung. */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { acceptAll, clearConsent, rejectAll } from "@/lib/cookie-consent";
import { canhDongYReplay, laThaoTacManRiengTu, tyLeGhiPhien } from "./replay-dong-y";

afterEach(() => {
  clearConsent();
  document.body.innerHTML = "";
});

describe("[RPL]", () => {
  it("[RPL-01] tỉ lệ ghi phiên: chưa chọn / từ chối ⇒ 0; đồng ý ⇒ 0.1", () => {
    expect(tyLeGhiPhien()).toBe(0);
    rejectAll();
    expect(tyLeGhiPhien()).toBe(0);
    acceptAll();
    expect(tyLeGhiPhien()).toBe(0.1);
  });

  it("[RPL-02] phiên cũ được nối tiếp khi không đồng ý ⇒ dừng ngay; rút giữa chừng ⇒ dừng; bản đệm lỗi ⇒ giữ", () => {
    const tao = (che: "session" | "buffer") => ({ getRecordingMode: () => che, stop: vi.fn(async () => {}) });
    const cu = tao("session");
    canhDongYReplay(() => cu);
    expect(cu.stop).toHaveBeenCalledTimes(1);
    acceptAll();
    const moi = tao("session");
    const dem = tao("buffer");
    canhDongYReplay(() => moi);
    canhDongYReplay(() => dem);
    expect(moi.stop).not.toHaveBeenCalled();
    rejectAll();
    expect(moi.stop).toHaveBeenCalledTimes(1);
    expect(dem.stop).not.toHaveBeenCalled();
    expect(() => canhDongYReplay(() => undefined)).not.toThrow();
  });

  it("[RPL-03] chỉ bỏ breadcrumb ui.* và chỉ khi khu bị chặn đang mở", () => {
    const bam = { data: { tag: "breadcrumb", payload: { category: "ui.click", message: "button[aria-label=x]" } } };
    expect(laThaoTacManRiengTu(bam)).toBe(false);
    document.body.innerHTML = '<div data-sentry-block=""></div>';
    expect(laThaoTacManRiengTu(bam)).toBe(true);
    expect(laThaoTacManRiengTu({ data: { tag: "breadcrumb", payload: { category: "navigation" } } })).toBe(false);
    expect(laThaoTacManRiengTu({ data: { tag: "performanceSpan", payload: {} } })).toBe(false);
    expect(laThaoTacManRiengTu({})).toBe(false);
  });

  it("[RPL-04] bốn layout gắn bộ chọn mà SDK đang cài chặn sẵn; cấu hình Sentry dùng tỉ lệ theo đồng ý", () => {
    for (const f of ["app/(public)/disc", "app/(public)/suc-khoe", "app/(portal)/portal/disc", "app/(portal)/portal/suc-khoe"]) expect(readFileSync(`${f}/layout.tsx`, "utf8")).toMatch(/<div[^>]* data-sentry-block=""[^>]*>\{children\}<\/div>/);
    const ma = readFileSync("instrumentation-client.ts", "utf8");
    expect(ma).toContain("replaysSessionSampleRate: tyLeGhiPhien(),");
    expect(ma.indexOf("canhDongYReplay(() => Sentry.getReplay())")).toBeGreaterThan(ma.indexOf("Sentry.init("));
  });
});
