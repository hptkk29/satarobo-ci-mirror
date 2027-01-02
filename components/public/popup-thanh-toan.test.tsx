// @vitest-environment jsdom
/**
 * [TT-POP-*] Popup học thử 1-1 KHÔNG được bật đè giỏ hàng / thanh toán khoá online.
 *
 * Đo trên TEST 15/12/2026: khách đang gõ form `/thanh-toan` thì sau ~20 giây popup phủ kín màn hình và tự đưa con trỏ sang
 * ô «Họ và tên con» của form học thử ⇒ phần chữ gõ tiếp rơi vào popup, đóng popup là mất; hai lượt điền thử liền nhau bị mất
 * sạch dữ liệu. Cùng lý do với `/lien-he`, `/disc`, `/kich-hoat`: đây là trang LÀM VIỆC, popup chặn đúng việc khách đang làm.
 * Kèm đối chứng dương: trang thường vẫn bật, và tiền tố nửa chừng (`/thanh-toan-x`) không bị nuốt.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode }) => <a href={p.href}>{p.children}</a> }));

import { PopupHocThu11 } from "./popup-hoc-thu-1-1";

beforeEach(() => {
  vi.useFakeTimers();
  window.sessionStorage.clear();
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const mo = (p: string) => {
  pathname = p;
  render(<PopupHocThu11 />);
  act(() => {
    vi.advanceTimersByTime(10 * 60_000);
  });
  const el = document.querySelector('[aria-labelledby="popup-hoc-thu-title"]');
  cleanup();
  window.sessionStorage.clear();
  return el;
};

describe("[TT-POP] popup học thử × giỏ hàng / thanh toán", () => {
  it("[TT-POP-01] KHÔNG bật ở /gio-hang, /thanh-toan và trang đơn /thanh-toan/don/<mã>, dù ở lại 10 phút", () => {
    for (const p of ["/gio-hang", "/thanh-toan", "/thanh-toan/don/abc.def"]) {
      expect(mo(p), p).toBeNull();
    }
  });
  it("[TT-POP-02] đối chứng dương: vẫn bật ở trang chủ, /khoa-online và tiền tố nửa chừng /thanh-toan-x", () => {
    for (const p of ["/", "/khoa-online", "/thanh-toan-x"]) {
      expect(mo(p), p).not.toBeNull();
    }
  });
});

describe("[NQ-POP] popup học thử × trang nhượng quyền", () => {
  it("[NQ-POP-01] KHÔNG bật ở /nhuong-quyen (form hồ sơ hợp tác) và trang con của nó, dù ở lại 10 phút", () => {
    for (const p of ["/nhuong-quyen", "/nhuong-quyen/ho-so"]) {
      expect(mo(p), p).toBeNull();
    }
  });
  it("[NQ-POP-02] đối chứng dương: tiền tố nửa chừng /nhuong-quyen-x vẫn bật", () => {
    expect(mo("/nhuong-quyen-x")).not.toBeNull();
  });
});
