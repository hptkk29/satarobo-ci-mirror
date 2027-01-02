// @vitest-environment jsdom
/**
 * [FCTA-*] Thanh đáy điện thoại + cụm nút nổi (QA TEST 06/12, 375px):
 * - Banner cookie nằm SÂU trong cây (không phải con trực tiếp của <body>) vẫn phải được đo ⇒ `--nang-banner` > 0 (trước đây luôn 0 ⇒ thanh đáy đè nút cookie).
 * - Form gửi phiếu (`form[data-form-lead]`) đang hiện ⇒ thanh đáy + cụm nổi mang `data-nhuong-form` (CSS ẩn ở ≤860px) — không che ô nhập.
 * - /nhuong-quyen: nút chính là «Đăng ký hợp tác» tới form trên trang, KHÔNG mời học thử; trang khác giữ «Đặt học thử miễn phí».
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

let path = "/";
vi.mock("next/navigation", () => ({ usePathname: () => path }));
import { FloatingCta } from "./floating-cta";

const DU_CHATBOT = { coSo: [{ code: "CS1", name: "Cơ sở 1", address: "211 Nguyễn Hữu Thọ" }], khoaQuanTam: ["Sata3"] };
const TAT_CA = { tuSach: true, sucKhoe: true };
const ve = () => render(<FloatingCta discEnabled congThongTin={TAT_CA} chatbot={DU_CHATBOT} />);
const mbar = () => document.querySelector<HTMLElement>(".mbar")!;
const fab = () => document.querySelector<HTMLElement>(".fab")!;
const choDom = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

/** IntersectionObserver giả: test tự báo form vào/ra màn hình. */
class IOGia {
  static tatCa: IOGia[] = [];
  theo = new Set<Element>();
  constructor(private readonly cb: IntersectionObserverCallback) {
    IOGia.tatCa.push(this);
  }
  observe(el: Element) { this.theo.add(el); }
  unobserve(el: Element) { this.theo.delete(el); }
  disconnect() { this.theo.clear(); }
  bao(el: Element, isIntersecting: boolean) {
    this.cb([{ target: el, isIntersecting } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
}

beforeEach(() => {
  path = "/";
  window.sessionStorage.clear();
  IOGia.tatCa = [];
  vi.stubGlobal("IntersectionObserver", IOGia);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("[FCTA-01] banner cookie nằm sâu trong cây vẫn nâng thanh đáy", () => {
  it("banner chèn SAU khi mount, lồng trong 2 lớp div ⇒ --nang-banner = chiều cao banner; gỡ banner ⇒ về 0", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const cao = this.getAttribute("aria-labelledby") === "cookie-consent-title" ? 243 : 0;
      return { height: cao, width: 375, top: 0, left: 0, right: 375, bottom: cao, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
    });
    ve();
    expect(mbar().style.getPropertyValue("--nang-banner")).toBe("0px");
    const vo = document.createElement("div");
    vo.className = "sr-pub";
    const trong = document.createElement("div");
    const banner = document.createElement("div");
    banner.setAttribute("aria-labelledby", "cookie-consent-title");
    trong.appendChild(banner);
    vo.appendChild(trong);
    document.body.appendChild(vo);
    // Đối chứng cấu trúc: banner KHÔNG là con trực tiếp của <body> (đúng như trang thật).
    expect(banner.parentElement).not.toBe(document.body);
    await choDom();
    expect(mbar().style.getPropertyValue("--nang-banner")).toBe("243px");
    expect(fab().style.getPropertyValue("--nang-banner")).toBe("243px");
    banner.remove();
    await choDom();
    expect(mbar().style.getPropertyValue("--nang-banner")).toBe("0px");
  });
});

describe("[FCTA-02] form gửi phiếu đang hiện ⇒ thanh đáy + cụm nổi nhường chỗ", () => {
  it("form vào màn hình ⇒ cả hai mang data-nhuong-form; ra khỏi màn hình ⇒ bỏ; form KHÔNG đánh dấu ⇒ không theo dõi", async () => {
    const form = document.createElement("form");
    form.setAttribute("data-form-lead", "");
    const formTim = document.createElement("form"); // ô tìm kiếm… không phải form gửi phiếu
    document.body.append(form, formTim);
    ve();
    await choDom();
    const io = IOGia.tatCa.at(-1)!;
    expect(io.theo.has(form)).toBe(true);
    expect(io.theo.has(formTim)).toBe(false);
    expect(mbar().hasAttribute("data-nhuong-form")).toBe(false);
    await act(async () => io.bao(form, true));
    expect(mbar().hasAttribute("data-nhuong-form")).toBe(true);
    expect(fab().hasAttribute("data-nhuong-form")).toBe(true);
    await act(async () => io.bao(form, false));
    expect(mbar().hasAttribute("data-nhuong-form")).toBe(false);
    expect(fab().hasAttribute("data-nhuong-form")).toBe(false);
  });

  it("form chèn SAU khi mount (popup, ISR) vẫn được theo; form bị gỡ khi đang hiện ⇒ thanh trở lại", async () => {
    ve();
    await choDom();
    const form = document.createElement("form");
    form.setAttribute("data-form-lead", "");
    const vo = document.createElement("div");
    vo.appendChild(form);
    document.body.appendChild(vo);
    await choDom();
    const io = IOGia.tatCa.at(-1)!;
    expect(io.theo.has(form)).toBe(true);
    await act(async () => io.bao(form, true));
    expect(mbar().hasAttribute("data-nhuong-form")).toBe(true);
    vo.remove();
    await choDom();
    expect(mbar().hasAttribute("data-nhuong-form")).toBe(false);
  });

  it("CSS: chỉ ẩn ở ≤860px, bằng visibility + pointer-events (không đổi luật ẩn OD-06 / Góc gia đình)", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const css = readFileSync(resolve(process.cwd(), "components/public/pub-design/phan-bo-sung.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toContain("@media (max-width:860px){.page .fab[data-nhuong-form],.page .mbar[data-nhuong-form]{visibility:hidden;pointer-events:none}}");
  });
});

describe("[FCTA-03] nút chính thanh đáy theo ngữ cảnh trang", () => {
  it("/dau-tu ⇒ «Đăng ký gặp 1-1» tới #dang-ky, KHÔNG mời học thử", () => {
    path = "/dau-tu";
    ve();
    expect(mbar().querySelector('a[href="#dang-ky"]')?.textContent).toBe("Đăng ký gặp 1-1");
    expect(mbar().textContent).not.toContain("Đặt học thử");
  });

  it("/nhuong-quyen ⇒ «Đăng ký hợp tác» tới #dang-ky, KHÔNG có «Đặt học thử»; «Gọi ngay» vẫn còn", () => {
    path = "/nhuong-quyen";
    ve();
    const nut = [...mbar().querySelectorAll("a")];
    expect(nut.map((a) => a.textContent?.trim())).toEqual(["Gọi ngay", "Đăng ký hợp tác"]);
    expect(nut[1]!.getAttribute("href")).toBe("#dang-ky");
    expect(mbar().textContent).not.toMatch(/học thử/i);
  });

  it("đối chứng: trang khác (/ và /lien-he) giữ «Đặt học thử miễn phí» → /lien-he?free-trial=true", () => {
    for (const p of ["/", "/lien-he"]) {
      path = p;
      ve();
      const a = [...mbar().querySelectorAll("a")].find((x) => /Đặt học thử miễn phí/.test(x.textContent ?? ""));
      expect(a?.getAttribute("href"), p).toBe("/lien-he?free-trial=true");
      cleanup();
    }
  });
});
