// @vitest-environment jsdom
/**
 * [SK-SOM] QA L7-04: trên máy còn mốc «đã hiện cảnh báo», nút «học thử» ở đầu trang là liên kết SỐNG cho tới khi JS chạy. Lớp ẩn sớm là
 * một tệp tĩnh chạy trước header. Ca này canh: tệp đồng ý với luật mốc của React, không ném, không ghi / gửi gì; HTML máy chủ mang thẻ
 * script thường; hydrate không sinh lỗi hay cảnh báo; bàn giao không hở khung nào và không ẩn mãi; cờ tắt thì không có gì.
 * KHÔNG canh được ở đây: khung hình đầu trên trình duyệt thật (QA đo trên bản dựng).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ duong: "/suc-khoe" }));
vi.mock("next/navigation", async (goc) => ({ ...(await goc<object>()), usePathname: () => h.duong }));
vi.mock("@/components/public/pub-root", () => ({ PubRoot: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/lib/goc-gia-dinh/qua-da-nhan", () => ({ cacBoQuaMoLaiDuoc: async () => ["suc-khoe"] }));

import { conAnLoiMoi, KHOA_AN_LOI_MOI, THUOC_TINH_AN_SOM } from "./an-loi-moi";
import { AnLoiMoiSom, TEP_AN_SOM } from "./an-loi-moi-som";
import { TrangCongCu } from "./v2/trang-cong-cu";
import { SoGiaDinh } from "./v2/so-gia-dinh";
import { Header } from "@/components/public/header";
import { FloatingCta } from "@/components/public/floating-cta";
import { ThanhQuaDaNhan } from "@/components/public/goc-gia-dinh/thanh-qua-da-nhan";
import { duLieuChatbot } from "@/lib/chatbot/loi-dan";

const doc = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const MA_TEP = doc(`public${TEP_AN_SOM}`);
const chayTep = () => new Function(MA_TEP)();
const gan = () => document.documentElement.hasAttribute(THUOC_TINH_AN_SOM);
const GIO = 3_600_000;

let kho: Map<string, string>;
let ghi: string[];
const datKho = (chan = false) => {
  const nem = () => {
    throw new Error("SecurityError");
  };
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    get: chan
      ? nem
      : () => ({
          getItem: (k: string) => kho.get(k) ?? null,
          setItem: (k: string, v: string) => (ghi.push(k), void kho.set(k, v)),
          removeItem: (k: string) => (ghi.push(k), void kho.delete(k)),
          key: (i: number) => [...kho.keys()][i] ?? null,
          get length() {
            return kho.size;
          },
        }),
  });
};

let loiConsole: unknown[];
beforeEach(() => {
  kho = new Map();
  ghi = [];
  loiConsole = [];
  datKho();
  h.duong = "/suc-khoe";
  window.history.pushState({}, "", "/suc-khoe");
  for (const ten of ["error", "warn"] as const) vi.spyOn(console, ten).mockImplementation((...a) => void loiConsole.push(a));
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  document.documentElement.removeAttribute(THUOC_TINH_AN_SOM);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("[SK-SOM-01] tệp tĩnh", () => {
  it.each([
    ["không có mốc", null, false],
    ["mốc không phải số", "abc", false],
    ["đã hết hạn", -1000, false],
    ["còn 1 giờ", GIO, true],
    ["vừa đặt (24 giờ)", 24 * GIO, true],
    ["xa hơn mức hợp lệ (đồng hồ lệch / sửa tay)", 26 * GIO, false],
  ] as const)("%s: quyết định của tệp = quyết định của React", (_ten, gia, mong) => {
    if (gia !== null) kho.set(KHOA_AN_LOI_MOI, typeof gia === "number" ? String(Date.now() + gia) : gia);
    chayTep();
    expect(gan()).toBe(mong);
    expect(ghi).toEqual([]); // tệp chỉ ĐỌC
    expect(conAnLoiMoi()).toBe(mong);
  });

  // Một trong hai điều kiện của ngoại lệ ở [GGD-KC-04]: thẻ nướng vào trang tĩnh phải NẰM IM.
  it("mọi đường dẫn khác (mốc còn hạn) ⇒ KHÔNG LÀM GÌ: không đọc kho, không ghi, không đụng trang", () => {
    kho.set(KHOA_AN_LOI_MOI, String(Date.now() + GIO));
    const docKho = vi.fn(() => {
      throw new Error("không được chạm kho");
    });
    Object.defineProperty(window, "localStorage", { configurable: true, get: docKho });
    for (const p of ["/", "/tu-sach", "/disc", "/disc/bat-dau", "/lien-he", "/goc-gia-dinh/qua/suc-khoe", "/suc-khoe-khac", "/suc-khoe/x", "/suc-khoe/"]) {
      window.history.pushState({}, "", p);
      const truoc = document.documentElement.outerHTML;
      chayTep();
      expect([p, gan(), document.documentElement.outerHTML === truoc]).toEqual([p, false, true]);
    }
    expect(docKho).not.toHaveBeenCalled();
    expect(ghi).toEqual([]);
    // Đối chứng dương: đúng đường dẫn thì tệp CÓ chạm kho (bộ dò ở trên không mù).
    window.history.pushState({}, "", "/suc-khoe");
    chayTep();
    expect(docKho).toHaveBeenCalled();
  });

  it("trình duyệt chặn localStorage ⇒ không ném, không ẩn", () => {
    datKho(true);
    expect(chayTep).not.toThrow();
    expect(gan()).toBe(false);
  });

  it("không đường nào gửi hay ghi: không mạng, không cookie, không ghi kho, không chèn HTML", () => {
    const ma = MA_TEP.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(ma).toContain("getItem");
    expect(ma).not.toMatch(/fetch|XMLHttpRequest|sendBeacon|cookie|setItem|removeItem|innerHTML|document\.write|\.src\b|import\(/);
  });
});

describe("[SK-SOM-02] thẻ script và hydrate", () => {
  it("HTML máy chủ: một thẻ script thường trỏ đúng tệp, không async / defer, không chữ nội tuyến", () => {
    const html = renderToString(createElement(AnLoiMoiSom));
    const the = html.match(/<script[^>]*>[\s\S]*?<\/script>/g) ?? [];
    expect(the).toEqual([`<script src="${TEP_AN_SOM}"></script>`]);
  });

  it("hydrate HTML máy chủ: không lỗi, không cảnh báo", async () => {
    const o = document.body.appendChild(document.createElement("div"));
    o.innerHTML = renderToString(createElement(AnLoiMoiSom));
    const hong = vi.fn();
    const goc = await act(async () => hydrateRoot(o, createElement(AnLoiMoiSom), { onRecoverableError: hong }));
    expect(hong).not.toHaveBeenCalled();
    expect(loiConsole).toEqual([]);
    act(() => goc.unmount());
  });

  it("dựng thuần ở trình duyệt (chuyển trang vào nhóm công khai): không tạo thẻ script, console sạch", async () => {
    const o = document.body.appendChild(document.createElement("div"));
    const goc = createRoot(o);
    await act(async () => goc.render(createElement(AnLoiMoiSom)));
    expect(o.querySelector("script")).toBeNull();
    expect(loiConsole).toEqual([]);
    act(() => goc.unmount());
  });
});

describe("[SK-SOM-03] bàn giao sang React: không hở, không ẩn mãi", () => {
  const hydrateTrang = async (truocHydrate: () => void = () => {}) => {
    const cay = createElement(TrangCongCu, { boQua: null, coWho: true });
    const luu = new Map(kho);
    const o = document.body.appendChild(document.createElement("div"));
    // HTML máy chủ không biết gì về máy khách.
    kho.clear();
    o.innerHTML = renderToString(cay);
    for (const [k, v] of luu) kho.set(k, v);
    expect(o.querySelector("[data-canh-bao-y-te]")).toBeNull();
    chayTep();
    const luc: boolean[] = [];
    const goThat = document.documentElement.removeAttribute.bind(document.documentElement);
    vi.spyOn(document.documentElement, "removeAttribute").mockImplementation((ten) => {
      if (ten === THUOC_TINH_AN_SOM && gan()) luc.push(!!o.querySelector("[data-canh-bao-y-te]"));
      goThat(ten);
    });
    truocHydrate();
    const hong = vi.fn();
    const goc = await act(async () => hydrateRoot(o, cay, { onRecoverableError: hong }));
    expect(hong).not.toHaveBeenCalled();
    expect(loiConsole).toEqual([]);
    return { o, luc, goc };
  };

  it("mốc còn hạn: thuộc tính chỉ được gỡ SAU khi dấu của React đã ở trong trang", async () => {
    kho.set(KHOA_AN_LOI_MOI, String(Date.now() + GIO));
    const { o, luc, goc } = await hydrateTrang(() => expect(gan()).toBe(true));
    expect(o.querySelector("[data-canh-bao-y-te]")).not.toBeNull();
    expect(luc).toEqual([true]);
    expect(gan()).toBe(false);
    act(() => goc.unmount());
  });

  it("mốc mất trước khi hydrate (tab khác xoá dữ liệu) ⇒ gỡ ngay, không dựng dấu, không ẩn mãi", async () => {
    kho.set(KHOA_AN_LOI_MOI, String(Date.now() + GIO));
    const { o, goc } = await hydrateTrang(() => void kho.delete(KHOA_AN_LOI_MOI));
    expect(gan()).toBe(false);
    expect(o.querySelector("[data-canh-bao-y-te]")).toBeNull();
    act(() => goc.unmount());
  });

  it("chuyển trang phía trình duyệt khỏi /suc-khoe ⇒ gỡ; còn ở /suc-khoe thì không đụng", () => {
    document.documentElement.setAttribute(THUOC_TINH_AN_SOM, "");
    const r = render(createElement(AnLoiMoiSom));
    expect(gan()).toBe(true);
    h.duong = "/";
    r.rerender(createElement(AnLoiMoiSom));
    expect(gan()).toBe(false);
  });
});

/**
 * Quy tắc sớm không được ẩn THỨ GÌ mà trạng thái ổn định (đã hydrate, CHỈ CÒN MỐC, không cảnh báo nào trên màn) không ẩn: nếu không,
 * phần tử đó «mất rồi hiện lại» khi JS chạy xong. So từng PHẦN TỬ trên trang thật bằng chính hai bộ chọn trong tệp CSS.
 */
describe("[SK-SOM-05] đối xứng: lớp sớm ẩn đúng những phần tử mà trạng thái chỉ-còn-mốc cũng ẩn", () => {
  const boChon = (dauDong: string) => {
    const dong = doc("app/(public)/pub-design/suc-khoe-v2.css").split("\n").find((d) => d.startsWith(dauDong))!;
    return dong.replace(/\{.*$/, "").split(",").map((s) => s.trim());
  };
  const bangNhau = async (than: ReactElement) => {
    const quanh = [
      renderToString(createElement(Header, { discEnabled: true, congThongTin: { tuSach: true, sucKhoe: true } })),
      renderToString(await ThanhQuaDaNhan({ nguon: "suc-khoe" }) as ReactElement),
      renderToString(createElement(FloatingCta, { discEnabled: true, congThongTin: { tuSach: true, sucKhoe: true }, chatbot: duLieuChatbot() })),
    ].join("");
    const r = render(createElement("div", { className: "page" }, than));
    await act(async () => {});
    const trang = r.container.querySelector(".page")!;
    trang.insertAdjacentHTML("beforeend", quanh);
    const moi = Array.from(trang.querySelectorAll("*"));
    const som = boChon(`html[${THUOC_TINH_AN_SOM}] .page `);
    const onDinh = boChon(".page:has([data-canh-bao-y-te]) ");
    document.documentElement.removeAttribute(THUOC_TINH_AN_SOM);
    const anOnDinh = moi.filter((e) => onDinh.some((s) => e.matches(s)));
    document.documentElement.setAttribute(THUOC_TINH_AN_SOM, "");
    const anSom = moi.filter((e) => som.some((s) => e.matches(s)));
    document.documentElement.removeAttribute(THUOC_TINH_AN_SOM);
    return { trang, anSom, anOnDinh };
  };
  const CAY: readonly (readonly [string, () => ReactElement])[] = [
    ["trang chọn công cụ", () => createElement(TrangCongCu, { boQua: null, coWho: true })],
    ["sổ gia đình", () => createElement(SoGiaDinh, { boQua: null })],
  ];

  it.each(CAY)("%s, máy CHỈ CÒN MỐC: hai tập phần tử bị ẩn trùng nhau, gồm cả thanh «Mở quà đã nhận»", async (_ten, cay) => {
    kho.set(KHOA_AN_LOI_MOI, String(Date.now() + GIO));
    const { trang, anSom, anOnDinh } = await bangNhau(cay());
    expect([...kho.keys()]).toEqual([KHOA_AN_LOI_MOI]); // đúng trạng thái «chỉ còn mốc»: máy không có dữ liệu sức khỏe nào
    expect(anSom).toEqual(anOnDinh);
    const thanh = trang.querySelector("p.ggd-lv")!;
    expect(thanh.textContent).toContain("Mở quà đã nhận");
    for (const e of [thanh, trang.querySelector(".fab")!, trang.querySelector(".mbar")!]) expect(anOnDinh).toContain(e);
    expect(anOnDinh.filter((e) => e.matches('a[href^="/lien-he?free-trial"]')).length).toBeGreaterThanOrEqual(2);
  });

  it.each(CAY)("%s, đối chứng KHÔNG mốc: trạng thái ổn định không ẩn gì (việc ẩn ở trên là do mốc)", async (_ten, cay) => {
    const { anOnDinh } = await bangNhau(cay());
    expect(anOnDinh).toEqual([]);
  });
});

describe("[SK-SOM-04] CSS và layout", () => {
  it("lớp ẩn sớm ẩn ĐÚNG danh sách mà lớp React đang ẩn", () => {
    const css = doc("app/(public)/pub-design/suc-khoe-v2.css");
    const dich = (truoc: string) => {
      const dong = css.split("\n").filter((d) => d.startsWith(truoc));
      expect(dong, truoc).toHaveLength(1);
      expect(dong[0]).toMatch(/\{display:none!important\}$/);
      return dong[0]!.replace(/\{.*$/, "").split(",").map((s) => s.replace(truoc, "").trim());
    };
    const som = dich(`html[${THUOC_TINH_AN_SOM}] .page `);
    expect(som).toEqual(dich(".page:has([data-canh-bao-y-te]) "));
    expect(som).toContain('a[href^="/lien-he?free-trial"]');
  });

  it.each([
    ["cả hai cờ bật", "true", "true", true],
    ["cờ V2 tắt", "", "true", false],
    ["cờ Sức khỏe tắt", "true", "", false],
  ])("layout công khai, %s", async (_ten, v2, sk, co) => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", v2);
    vi.stubEnv("SUC_KHOE_ENABLED", sk);
    const Layout = (await import("@/app/(public)/layout")).default;
    const con = (Layout({ children: null }) as ReactElement<{ children: ReactNode[] }>).props.children;
    const ten = con.filter(isValidElement).map((e) => (e.type as { name?: string }).name ?? String(e.type));
    expect(ten.includes("AnLoiMoiSom")).toBe(co);
    expect(ten).toContain("Header");
    if (co) expect(ten.indexOf("AnLoiMoiSom")).toBeLessThan(ten.indexOf("Header"));
  });
});
