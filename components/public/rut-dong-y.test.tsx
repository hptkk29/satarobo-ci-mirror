// @vitest-environment jsdom
/** [RDY] Rút / chưa đồng ý cookie ⇒ GA4, Meta Pixel và sự kiện của form ngừng ngay; đồng ý lại không gửi bù. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { clearConsent, CONSENT_STORAGE_KEY, rejectAll, writeConsent } from "@/lib/cookie-consent";
import { guiGa, guiMeta } from "@/lib/public/gui-su-kien";

let duong = "/";
vi.mock("next/navigation", () => ({ usePathname: () => duong }));
vi.mock("next/script", () => ({ default: () => null }));

import { GA4 } from "./ga4";
import { MetaPixel } from "./meta-pixel";

const W = window as unknown as Record<string, unknown>;
const TAT = "ga-disable-G-TEST123";
const chon = (analytics: boolean, marketing: boolean) => act(() => void writeConsent({ necessary: true, analytics, marketing }));
const toi = (p: string) => {
  window.history.pushState({}, "", p);
  duong = p;
};
let fbq: ReturnType<typeof vi.fn>;
let gtag: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_GA4_ID", "G-TEST123");
  vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "111");
  W.fbq = fbq = vi.fn();
  W.gtag = gtag = vi.fn();
  delete W[TAT];
  toi("/");
});
afterEach(() => {
  cleanup();
  clearConsent();
  vi.unstubAllEnvs();
});

describe("[RDY-01] Meta Pixel", () => {
  it("rút ⇒ revoke ngay; đổi trang khi đã rút ⇒ không grant, không PageView; đồng ý lại ⇒ chỉ grant, không gửi bù", () => {
    chon(false, true);
    const r = render(<MetaPixel />);
    expect(fbq).not.toHaveBeenCalled();
    chon(false, false);
    expect(fbq.mock.calls).toEqual([["consent", "revoke"]]);
    fbq.mockClear();
    toi("/khoa-hoc");
    r.rerender(<MetaPixel />);
    expect(fbq.mock.calls.every((c) => c[1] === "revoke")).toBe(true);
    fbq.mockClear();
    chon(false, true);
    expect(fbq.mock.calls).toEqual([["consent", "grant"]]);
  });
  it("rút khi đang ở đường riêng tư rồi sang trang thường ⇒ không grant", () => {
    chon(false, true);
    const r = render(<MetaPixel />);
    toi("/portal/suc-khoe");
    r.rerender(<MetaPixel />);
    act(() => void rejectAll());
    toi("/");
    r.rerender(<MetaPixel />);
    expect(fbq).toHaveBeenCalled();
    expect(fbq.mock.calls.every((c) => c[1] === "revoke")).toBe(true);
  });
  it("rút ở TAB KHÁC (sự kiện storage) ⇒ revoke", () => {
    chon(false, true);
    render(<MetaPixel />);
    act(() => {
      window.localStorage.removeItem(CONSENT_STORAGE_KEY);
      window.dispatchEvent(new StorageEvent("storage", { key: CONSENT_STORAGE_KEY }));
    });
    expect(fbq.mock.calls).toEqual([["consent", "revoke"]]);
  });
});

describe("[RDY-02] GA4", () => {
  it("chưa chọn ⇒ tắt; đồng ý ⇒ mở; rút ⇒ tắt ngay", () => {
    render(<GA4 />);
    expect(W[TAT]).toBe(true);
    chon(true, false);
    expect(W[TAT]).toBe(false);
    chon(false, true);
    expect(W[TAT]).toBe(true);
    expect(gtag).not.toHaveBeenCalled();
  });
});

describe("[RDY-03] sự kiện của form", () => {
  const gui = () => {
    guiMeta("track", "Lead");
    guiGa("event", "generate_lead");
    const kq = [fbq.mock.calls.length, gtag.mock.calls.length];
    fbq.mockClear();
    gtag.mockClear();
    return kq;
  };
  it("chưa chọn, từ chối, từng loại, rút lại; đường riêng tư; chưa nạp hàm ⇒ không ném", () => {
    expect(gui()).toEqual([0, 0]);
    chon(false, false);
    expect(gui()).toEqual([0, 0]);
    chon(true, false);
    expect(gui()).toEqual([0, 1]);
    chon(false, true);
    expect(gui()).toEqual([1, 0]);
    chon(true, true);
    expect(gui()).toEqual([1, 1]);
    toi("/disc/bat-dau");
    expect(gui()).toEqual([0, 0]);
    toi("/");
    act(() => clearConsent());
    expect(gui()).toEqual([0, 0]);
    chon(true, true);
    delete W.fbq;
    delete W.gtag;
    expect(() => gui()).not.toThrow();
  });
});
