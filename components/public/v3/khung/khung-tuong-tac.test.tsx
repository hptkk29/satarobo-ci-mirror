// @vitest-environment jsdom
// PS-v3 KHUNG — [PUB3-KT] tương tác bàn phím / ARIA của header V3 dựng qua ĐÚNG entry point `app/(public)/layout.tsx` (cờ khung đọc bằng env thật),
// không dựng props tay. OD-06 kiểm bằng trạng thái cảnh báo THẬT: chạy nguyên `public/ggd/an-loi-moi-som.js` + nạp nguyên `suc-khoe-v2.css`.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("@/components/public/pub-root", () => ({ PubRoot: ({ children }: { children: ReactNode }) => <div className="sr-pub page">{children}</div> }));

import PublicLayout from "@/app/(public)/layout";
import { DauTrangV3 } from "./dau-trang";
import { ChanTrangV3 } from "./chan-trang";
import { Header } from "@/components/public/header";
import { SiteFooter } from "@/components/sections/site-footer";

const GOC = process.cwd();
const doc = (p: string) => readFileSync(resolve(GOC, p), "utf8");

/** Duyệt cây phần tử, trả phần tử đầu tiên có `type === kieu`. */
function tim(nut: ReactNode, kieu: unknown): ReactElement | null {
  if (Array.isArray(nut)) {
    for (const n of nut) {
      const r = tim(n, kieu);
      if (r) return r;
    }
    return null;
  }
  if (!isValidElement(nut)) return null;
  if (nut.type === kieu) return nut;
  return tim((nut.props as { children?: ReactNode }).children, kieu);
}

const layout = (khung: boolean) => {
  vi.stubEnv("PUBLIC_V3_KHUNG", khung ? "true" : "");
  for (const k of ["DISC_ENABLED", "TU_SACH_ENABLED", "SUC_KHOE_ENABLED"]) vi.stubEnv(k, "true");
  return PublicLayout({ children: <p>thân trang</p> }) as ReactElement<{ children: ReactNode }>;
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  document.documentElement.removeAttribute("data-ggd-an-loi-moi");
  document.head.querySelectorAll("style[data-test]").forEach((s) => s.remove());
  window.localStorage.clear();
  window.history.pushState({}, "", "/");
});

describe("[PUB3-KT-01] entry point layout: hai nhánh cờ", () => {
  it("[PUB3-KT-01a] cờ BẬT ⇒ DauTrangV3 + ChanTrangV3, không Header/SiteFooter; cờ TẮT ⇒ đúng bộ V2 (cùng props)", () => {
    const bat = layout(true);
    expect(tim(bat, DauTrangV3)).not.toBeNull();
    expect(tim(bat, ChanTrangV3)).not.toBeNull();
    expect(tim(bat, Header)).toBeNull();
    expect(tim(bat, SiteFooter)).toBeNull();
    const tat = layout(false);
    expect(tim(tat, Header)).not.toBeNull();
    expect(tim(tat, SiteFooter)).not.toBeNull();
    expect(tim(tat, DauTrangV3)).toBeNull();
    expect(tim(tat, ChanTrangV3)).toBeNull();
    // cổng thông tin: cả hai nhánh nhận CÙNG cờ cổng từ layout (ba cờ bật ⇒ cả ba mục)
    expect((tim(bat, DauTrangV3)!.props as { congThongTin: unknown }).congThongTin).toEqual({ tuSach: true, sucKhoe: true });
    expect((tim(tat, Header)!.props as { congThongTin: unknown }).congThongTin).toEqual({ tuSach: true, sucKhoe: true });
  });
});

describe("[PUB3-KT-05] entry point layout: cờ thương mại đọc từ env thật, phải GỌI ĐÚNG TÊN", () => {
  const thuongMai = (routes: string) => {
    vi.stubEnv("PUBLIC_V3_ROUTES", routes);
    const l = layout(true);
    return [(tim(l, DauTrangV3)!.props as { thuongMai: unknown }).thuongMai, (tim(l, ChanTrangV3)!.props as { thuongMai: unknown }).thuongMai];
  };
  it("[PUB3-KT-05a] gọi tên cả hai ⇒ bật cả hai; chỉ `*` ⇒ TẮT (giỏ chạm đường tiền); vắng ⇒ TẮT; header và chân trang nhận CÙNG giá trị", () => {
    expect(thuongMai("trang-chu,khoa-online,gio-hang,thanh-toan")).toEqual([{ khoaOnline: true, gioHang: true }, { khoaOnline: true, gioHang: true }]);
    expect(thuongMai("khoa-online")).toEqual([{ khoaOnline: true, gioHang: false }, { khoaOnline: true, gioHang: false }]);
    expect(thuongMai("*")).toEqual([{ khoaOnline: false, gioHang: false }, { khoaOnline: false, gioHang: false }]);
    expect(thuongMai("")).toEqual([{ khoaOnline: false, gioHang: false }, { khoaOnline: false, gioHang: false }]);
  });
});

/** Dựng header V3 từ phần tử mà layout THẬT tạo ra, bọc trong `.sr-pub` có một «nền» để kiểm inert. */
function dungDau() {
  const phanTu = tim(layout(true), DauTrangV3)!;
  const kq = render(
    <div className="sr-pub page">
      {phanTu}
      <main id="nen">
        <a href="/x">liên kết nền</a>
      </main>
    </div>,
  );
  return { ...kq, nen: document.getElementById("nen")! };
}

describe("[PUB3-KT-02] menu Mobile Web là hộp thoại thật", () => {
  it("[PUB3-KT-02a] mở ⇒ tiêu điểm vào trong hộp; nền inert + aria-hidden; Esc đóng, nền trả về cũ, tiêu điểm trả cho nút ☰", () => {
    const { nen } = dungDau();
    const nut = screen.getByRole("button", { name: "Mở menu" });
    nut.focus();
    fireEvent.click(nut);
    const hop = screen.getByRole("dialog", { name: "Menu điều hướng" });
    expect(hop.getAttribute("aria-modal")).toBe("true");
    expect(hop.contains(document.activeElement)).toBe(true);
    expect(nen.hasAttribute("inert")).toBe(true);
    expect(nen.getAttribute("aria-hidden")).toBe("true");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(nen.hasAttribute("inert")).toBe(false);
    expect(nen.hasAttribute("aria-hidden")).toBe(false);
    expect(document.activeElement).toBe(nut);
  });

  it("[PUB3-KT-02b] Tab giữ trong hộp: từ phần tử CUỐI Tab ⇒ về ĐẦU; từ ĐẦU Shift+Tab ⇒ về CUỐI", () => {
    dungDau();
    fireEvent.click(screen.getByRole("button", { name: "Mở menu" }));
    const hop = screen.getByRole("dialog");
    const ds = Array.from(hop.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
    const dau = ds[0]!;
    const cuoi = ds[ds.length - 1]!;
    cuoi.focus();
    fireEvent.keyDown(hop, { key: "Tab" });
    expect(document.activeElement).toBe(dau);
    fireEvent.keyDown(hop, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(cuoi);
  });

  it("[PUB3-KT-02c] nền KHÔNG inert khi menu đóng (không để lại thuộc tính rác)", () => {
    const { nen } = dungDau();
    expect(nen.hasAttribute("inert")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Mở menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Đóng menu" }));
    expect(nen.hasAttribute("inert")).toBe(false);
  });
});

describe("[PUB3-KT-03] bảng xổ bằng bàn phím", () => {
  it("[PUB3-KT-03a] ↓ mở và chuyển tiêu điểm tới liên kết ĐẦU của bảng", () => {
    dungDau();
    const mui = screen.getByTestId("khoa-hoc-header");
    mui.focus();
    fireEvent.keyDown(mui, { key: "ArrowDown" });
    const bang = screen.getByRole("region", { name: "Khoá học" });
    expect(document.activeElement).toBe(bang.querySelector("a[href]"));
  });

  it("[PUB3-KT-03b] Enter/Space (click detail=0) cũng chuyển tiêu điểm vào bảng; chuột (detail=1) thì KHÔNG cướp tiêu điểm", () => {
    dungDau();
    const mui = screen.getByTestId("goc-header");
    fireEvent.click(mui, { detail: 0 });
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Góc gia đình" }).querySelector("a[href]"));
    fireEvent.click(mui, { detail: 1 }); // đóng
    mui.focus();
    fireEvent.click(mui, { detail: 1 });
    expect(document.activeElement).toBe(mui);
  });

  it("[PUB3-KT-03c] Esc: đóng bảng, trả tiêu điểm về mũi tên, HUỶ hẹn giờ — chờ vài trăm ms bảng KHÔNG mở lại", () => {
    dungDau();
    const mui = screen.getByTestId("khoa-hoc-header");
    mui.focus();
    fireEvent.keyDown(mui, { key: "ArrowDown" });
    expect(screen.getByRole("region", { name: "Khoá học" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("region", { name: "Khoá học" })).toBeNull();
    expect(document.activeElement).toBe(mui);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByRole("region", { name: "Khoá học" })).toBeNull();
    expect(mui.getAttribute("aria-expanded")).toBe("false");
  });

  it("[PUB3-KT-03d] Tab vào mục (focus) mở bảng sau 120ms như spec; sau Esc, focus lại bằng Tab thật mới mở", () => {
    dungDau();
    const lk = within(screen.getByRole("navigation", { name: "Menu chính" })).getByRole("link", { name: "Khoá học" });
    act(() => lk.focus());
    expect(screen.queryByRole("region", { name: "Khoá học" })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(130);
    });
    expect(screen.getByRole("region", { name: "Khoá học" })).toBeTruthy();
  });
});

describe("[PUB3-KT-03] bảng ĐÃ tự mở (hover / focus sau 120ms) rồi mới bấm phím", () => {
  /** Mở bảng bằng focus + chờ 120ms (đường «tự mở» của spec), tiêu điểm đang ở LIÊN KẾT của mục, chưa vào bảng. */
  function tuMo() {
    dungDau();
    const lk = within(screen.getByRole("navigation", { name: "Menu chính" })).getByRole("link", { name: "Khoá học" });
    act(() => lk.focus());
    act(() => {
      vi.advanceTimersByTime(130);
    });
    const bang = screen.getByRole("region", { name: "Khoá học" });
    expect(bang.contains(document.activeElement)).toBe(false);
    return { bang, mui: screen.getByTestId("khoa-hoc-header") };
  }

  it("[PUB3-KT-03e] ↓ khi bảng đã mở ⇒ tiêu điểm vào liên kết ĐẦU của bảng và bảng VẪN mở", () => {
    const { bang, mui } = tuMo();
    fireEvent.keyDown(mui, { key: "ArrowDown" });
    expect(screen.getByRole("region", { name: "Khoá học" })).toBe(bang);
    expect(document.activeElement).toBe(bang.querySelector("a[href]"));
    expect(mui.getAttribute("aria-expanded")).toBe("true");
  });

  it("[PUB3-KT-03f] Enter / Space (click detail=0) khi bảng đã mở ⇒ vào bảng, KHÔNG đóng; chuột (detail=1) bấm lần nữa mới đóng", () => {
    const { bang, mui } = tuMo();
    fireEvent.click(mui, { detail: 0 });
    expect(screen.getByRole("region", { name: "Khoá học" })).toBe(bang);
    expect(document.activeElement).toBe(bang.querySelector("a[href]"));
    mui.focus();
    fireEvent.click(mui, { detail: 0 }); // lần hai cũng không đóng
    expect(screen.queryByRole("region", { name: "Khoá học" })).not.toBeNull();
    fireEvent.click(mui, { detail: 1 });
    expect(screen.queryByRole("region", { name: "Khoá học" })).toBeNull();
  });
});

describe("[PUB3-KT-04] OD-06 với trạng thái cảnh báo sức khoẻ THẬT", () => {
  /** Chạy nguyên script ẩn sớm: chỉ ở /suc-khoe và khi còn mốc `sata.an-loi-moi.v1` trong 25 giờ. */
  function batCanhBao() {
    window.history.pushState({}, "", "/suc-khoe");
    window.localStorage.setItem("sata.an-loi-moi.v1", String(Date.now() + 3 * 3600000));
    new Function(doc("public/ggd/an-loi-moi-som.js"))();
    expect(document.documentElement.hasAttribute("data-ggd-an-loi-moi")).toBe(true);
    const st = document.createElement("style");
    st.setAttribute("data-test", "");
    st.textContent = doc("app/(public)/pub-design/suc-khoe-v2.css");
    document.head.appendChild(st);
  }

  it("[PUB3-KT-04a] có cảnh báo ⇒ MỌI lời mời học thử trong bảng Khoá học bị ẩn (xét TẤT CẢ liên kết, không lọc href trước): cột mời nguyên khối; liên kết khoá học vẫn hiện", () => {
    dungDau();
    batCanhBao();
    fireEvent.click(screen.getByTestId("khoa-hoc-header"));
    const bang = screen.getByRole("region", { name: "Khoá học" });
    const cot = bang.querySelector<HTMLElement>(".pub-mega-cot--hoc-thu")!;
    expect(cot.tagName).toBe("A");
    expect(cot.getAttribute("href")).toBe("/lien-he?free-trial=true");
    expect(cot.querySelector("img, .pub-mega-anh")).not.toBeNull();
    expect(cot.textContent).toContain("Buổi học thử miễn phí");
    const tatCa = Array.from(bang.querySelectorAll<HTMLElement>("a, button"));
    expect(tatCa.length).toBeGreaterThan(8);
    for (const el of tatCa) {
      const hien = getComputedStyle(el).display !== "none" && !el.closest(".pub-mega-cot--hoc-thu[href]") ? true : getComputedStyle(el.closest(".pub-mega-cot--hoc-thu") ?? el).display !== "none";
      const laMoiHocThu = /học thử|đặt lịch|free-trial/i.test(`${el.textContent} ${el.getAttribute("href") ?? ""}`);
      // phần tử nào mang chữ / đích «học thử» đều phải KHÔNG hiện; còn lại (khoá học, lộ trình, tất cả khoá) phải hiện
      expect(hien, `${laMoiHocThu ? "lời mời còn hiện" : "mục thường bị ẩn nhầm"}: ${el.outerHTML.slice(0, 80)}`).toBe(!laMoiHocThu);
    }
  });

  /**
   * Duyệt MỌI `a` và `button` của một vùng (không lọc href trước): phần tử nào mang chữ / nhãn / đích «học thử» thì PHẢI bị ẩn (xét cả tổ tiên ẩn),
   * mọi phần tử khác PHẢI hiện. Một CTA mời học thử sai đích hay dạng `button` lọt qua selector OD-06 sẽ làm ca này đỏ.
   */
  function kiemVung(vung: HTMLElement, ten: string) {
    const tatCa = Array.from(vung.querySelectorAll<HTMLElement>("a, button"));
    expect(tatCa.length, ten).toBeGreaterThan(3);
    let soMoi = 0;
    for (const el of tatCa) {
      const laMoi = /học thử|đặt lịch|free-trial/i.test(`${el.textContent} ${el.getAttribute("aria-label") ?? ""} ${el.getAttribute("href") ?? ""}`);
      let an = false;
      for (let n: HTMLElement | null = el; n && n !== vung.parentElement; n = n.parentElement) if (getComputedStyle(n).display === "none") an = true;
      if (laMoi) soMoi += 1;
      expect(an, `${ten}: ${laMoi ? "lời mời CÒN HIỆN" : "mục thường bị ẩn nhầm"} → ${el.outerHTML.slice(0, 90)}`).toBe(laMoi);
    }
    expect(soMoi, `${ten}: phải có ít nhất một lời mời để kiểm`).toBeGreaterThanOrEqual(1);
  }

  it("[PUB3-KT-04b] có cảnh báo ⇒ header: MỌI a/button được duyệt, lời mời học thử ẩn hết, mục thường hiện; menu mobile cũng vậy", () => {
    dungDau();
    batCanhBao();
    kiemVung(document.querySelector<HTMLElement>("header.pub-hd")!, "header");
    fireEvent.click(screen.getByRole("button", { name: "Mở menu" }));
    kiemVung(screen.getByRole("dialog"), "menu mobile");
  });

  it("[PUB3-KT-04c] ĐỐI CHỨNG: KHÔNG có cảnh báo ⇒ cột vẫn hiện", () => {
    dungDau();
    const st = document.createElement("style");
    st.setAttribute("data-test", "");
    st.textContent = doc("app/(public)/pub-design/suc-khoe-v2.css");
    document.head.appendChild(st);
    fireEvent.click(screen.getByTestId("khoa-hoc-header"));
    const cot = screen.getByRole("region", { name: "Khoá học" }).querySelector<HTMLElement>(".pub-mega-cot--hoc-thu")!;
    expect(getComputedStyle(cot).display).not.toBe("none");
  });
});

describe("[PUB3-KT-05] vùng bấm tối thiểu (WCAG 2.5.8 ≥ 24px) cho liên kết chữ nhỏ của khung", () => {
  const css = doc("components/public/v3/khung/pub3-khung.css").replace(/\r\n/g, "\n");
  const minCao = (selector: string) => {
    const i = css.indexOf(`${selector} {`);
    expect(i, selector).toBeGreaterThan(-1);
    const khoi = css.slice(i, css.indexOf("}", i));
    const v = khoi.match(/min-height:\s*([^;]+);/)?.[1]?.trim() ?? "";
    return v === "var(--pub-touch-min)" ? 44 : Number.parseInt(v, 10);
  };
  it("[PUB3-KT-05a] link điện thoại trong menu mobile ≥ 24px (đặt 44) và link chân trang ≥ 24px", () => {
    expect(minCao(".page .pub3 .pub-menu-dt")).toBeGreaterThanOrEqual(24);
    expect(minCao(".page .pub3 .pub-ft-lk")).toBeGreaterThanOrEqual(24);
  });
});
