// @vitest-environment jsdom
// [GGD-OD06-P] OD-06 ở trang phiếu quà Sức khỏe. Chạy CHÍNH trang + khối phiếu thật; chỉ thay thẻ `sr_qua`, DB cấu hình, đo sự kiện
// và hai màn của người đã có quyền. Luật: máy CHƯA có quyền mở bộ Sức khỏe mà còn mốc ẩn 24 giờ ⇒ không phiếu, không nút, không lời mời;
// máy chủ và lượt hydrate không bao giờ bày phiếu; người đã có quyền vẫn mở lại quà đã nhận. Từ 01/12 (Owner B5) luật áp cả ba bộ.
import { act, cleanup, fireEvent } from "@testing-library/react";
import type { ReactElement } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ the: [] as { nguon: string; het: number; tuLink: boolean }[], ghiSuKien: vi.fn() }));
vi.mock("@/lib/goc-gia-dinh/doc-the-qua", () => ({ theQuaDaNhan: vi.fn(async () => h.the) }));
vi.mock("@/lib/settings/service", () => ({ getSetting: vi.fn(async () => ({})) }));
vi.mock("@/lib/goc-gia-dinh/su-kien", () => ({ ghiSuKien: h.ghiSuKien }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/components/public/goc-gia-dinh/trang-mo-qua", () => ({ TrangMoQua: () => <div data-testid="trang-bo-qua" /> }));
vi.mock("@/components/public/goc-gia-dinh/man-mo-qua", () => ({ ManMoQua: () => <div data-testid="man-mo-qua" /> }));

import Trang from "@/app/(public)/goc-gia-dinh/qua/[nguon]/page";
import { KHOA_AN_LOI_MOI, datAnLoiMoi } from "@/components/public/suc-khoe/an-loi-moi";

const GIO = 3_600_000;
const TIEU_DE_THE = "Quà của gia đình";
const trang = (nguon = "suc-khoe", thamSo: Record<string, string> = {}) =>
  Trang({ params: Promise.resolve({ nguon }), searchParams: Promise.resolve(thamSo) }) as Promise<ReactElement>;
const coThe = (nguon: string) => (h.the = [{ nguon, het: Math.floor(Date.now() / 1000) + 10 * 86_400, tuLink: false }]);
const datMoc = (conLaiMs = 23 * GIO) => window.localStorage.setItem(KHOA_AN_LOI_MOI, String(Date.now() + conLaiMs));
const beNgang = (diDong: boolean) =>
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (q: string) => ({ matches: diDong && q.includes("max-width"), media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} }),
  });

let goc: Root | null = null;
const goi = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
let loiHydrate: unknown[] = [];
/** Dựng HTML như máy chủ rồi hydrate; ghi lại MỌI lần khối phiếu lọt vào cây, kể cả chỉ trong một khung hình. */
async function moTrang(el: ReactElement) {
  const hop = document.createElement("div");
  hop.className = "page";
  hop.innerHTML = renderToString(el);
  document.body.appendChild(hop);
  const htmlMayChu = hop.innerHTML;
  let tungCoPhieu = hop.querySelector('[data-testid="khoi-nhan-qua"]') !== null;
  const canh = new MutationObserver((ds) => {
    for (const d of ds)
      for (const n of Array.from(d.addedNodes))
        if (n instanceof Element && (n.matches('[data-testid="khoi-nhan-qua"]') || n.querySelector('[data-testid="khoi-nhan-qua"]'))) tungCoPhieu = true;
  });
  canh.observe(hop, { childList: true, subtree: true });
  await act(async () => {
    goc = hydrateRoot(hop, el, { onRecoverableError: (e) => loiHydrate.push(e) });
  });
  await act(async () => {});
  return { hop, htmlMayChu, tungCoPhieu: () => tungCoPhieu };
}
const suKien = () => h.ghiSuKien.mock.calls.map((c) => c[0] as string);
const phieu = (hop: Element) => hop.querySelector('[data-testid="khoi-nhan-qua"]');
function laTheTrungTinh(hop: Element) {
  expect(phieu(hop)).toBeNull();
  expect(hop.querySelector("form, input, select, textarea, dialog, button")).toBeNull();
  expect(Array.from(hop.querySelectorAll("h1")).map((x) => x.textContent)).toEqual([TIEU_DE_THE]);
  expect(Array.from(hop.querySelectorAll("a")).map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["Về trang Sức khỏe cả nhà", "/suc-khoe"]]);
  expect(hop.textContent).toBe(`${TIEU_DE_THE}Về trang Sức khỏe cả nhà`);
}

beforeEach(() => {
  vi.unstubAllEnvs();
  for (const k of ["GOC_GIA_DINH_V2_ENABLED", "DISC_ENABLED", "TU_SACH_ENABLED", "SUC_KHOE_ENABLED"]) vi.stubEnv(k, "true");
  h.the = [];
  h.ghiSuKien.mockClear();
  loiHydrate = [];
  goi.mockClear();
  vi.stubGlobal("fetch", goi);
  window.localStorage.clear();
  window.sessionStorage.clear();
  beNgang(false);
});
afterEach(() => {
  act(() => goc?.unmount());
  goc = null;
  cleanup();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("[GGD-OD06-P1] HTML máy chủ không bao giờ mang phiếu Sức khỏe (máy chủ không biết mốc)", () => {
  it.each([{}, { tu: "ket-qua" }, { man: "mo-qua" }] as Record<string, string>[])("%j: không phiếu, không nút, không tên bộ", async (thamSo) => {
    datMoc();
    const html = renderToString(await trang("suc-khoe", thamSo));
    expect(html).not.toMatch(/khoi-nhan-qua|<form|<button|<input|Nhận quà|Quà tặng|Con lớn lên mỗi ngày|g2-tt/);
    expect(html).toContain("ggd-cho-phieu");
  });
  it.each(["disc", "tu-sach"])("B5: bộ %s cũng không mang phiếu trong HTML máy chủ", async (nguon) => {
    datMoc();
    const html = renderToString(await trang(nguon));
    expect(html).not.toMatch(/khoi-nhan-qua|<form|<button|<input|Nhận quà/);
    expect(html).toContain("ggd-cho-phieu");
  });
  it("đối chứng dương: máy ĐÃ có quà bộ DISC thì HTML máy chủ mang trang quà, không chỗ trống chờ mốc", async () => {
    coThe("disc");
    const html = renderToString(await trang("disc"));
    expect(html).toContain("trang-bo-qua");
    expect(html).not.toContain("ggd-cho-phieu");
  });
});

describe.each([
  ["màn rộng", false],
  ["điện thoại", true],
])("[GGD-OD06-P2] còn mốc, máy chưa có quyền — %s", (_ten, diDong) => {
  it.each([{}, { tu: "ket-qua" }, { man: "mo-qua" }] as Record<string, string>[])("%j ⇒ thẻ trung tính; phiếu không lọt ra khung hình nào, không đo, không gọi mạng", async (thamSo) => {
    beNgang(diDong);
    datMoc();
    const truoc = window.localStorage.getItem(KHOA_AN_LOI_MOI);
    const { hop, tungCoPhieu } = await moTrang(await trang("suc-khoe", thamSo));
    laTheTrungTinh(hop);
    expect(tungCoPhieu()).toBe(false);
    expect(suKien()).toEqual([]);
    expect(goi).not.toHaveBeenCalled();
    expect(loiHydrate).toEqual([]);
    // Chỉ đọc: mốc nguyên giá trị, máy không thêm khoá, không cookie.
    expect([window.localStorage.length, window.localStorage.getItem(KHOA_AN_LOI_MOI), window.sessionStorage.length, document.cookie]).toEqual([1, truoc, 0, ""]);
  });

  it.each([
    ["không có mốc", () => {}],
    ["mốc đã hết hạn", () => datMoc(-1000)],
    ["mốc xa hơn mức hợp lệ (cùng phép đọc với trang Sức khỏe)", () => datMoc(26 * GIO)],
  ])("%s ⇒ phiếu như cũ, sau khi đã biết", async (_t, chuanBi) => {
    beNgang(diDong);
    chuanBi();
    const { hop, htmlMayChu, tungCoPhieu } = await moTrang(await trang());
    expect(htmlMayChu).not.toContain("khoi-nhan-qua");
    expect(tungCoPhieu()).toBe(true);
    expect(phieu(hop)!.closest("[hidden]")).toBeNull();
    // Owner 01/12: phiếu bày sẵn ở MỌI cỡ màn (điện thoại cũng vậy): không nút «Nhận quà» để bấm, không tờ trượt.
    expect(hop.querySelector("form")).not.toBeNull();
    expect(hop.querySelector("dialog")).toBeNull();
    expect(hop.querySelector("button.g2-nut--cta")!.textContent).toContain("Đồng ý và nhận quà");
    expect([...hop.querySelectorAll("button")].filter((b) => b.textContent?.trim() === "Nhận quà")).toEqual([]);
    expect(suKien().filter((s) => s === "gift_offer_view")).toHaveLength(1);
    expect(loiHydrate).toEqual([]);
    expect(document.cookie).toBe("");
  });
});

describe("[GGD-OD06-P3] mốc đổi khi trang đang mở", () => {
  it("tab này đặt mốc ⇒ phiếu được thay bằng thẻ", async () => {
    const { hop } = await moTrang(await trang());
    expect(phieu(hop)).not.toBeNull();
    await act(async () => datAnLoiMoi());
    laTheTrungTinh(hop);
  });

  it("tab khác đặt mốc (sự kiện storage) ⇒ phiếu được thay bằng thẻ", async () => {
    const { hop } = await moTrang(await trang());
    datMoc();
    await act(async () => void window.dispatchEvent(new StorageEvent("storage", { key: KHOA_AN_LOI_MOI })));
    laTheTrungTinh(hop);
  });

  const roi = async () => {
    await act(async () => void window.dispatchEvent(new Event("pagehide")));
  };
  const ve = async () => {
    await act(async () => void window.dispatchEvent(new Event("pageshow")));
  };

  it("rời trang: phiếu bị giấu NGAY trong lượt `pagehide` (ảnh trang trình duyệt giữ cho Back/Forward không mang phiếu)", async () => {
    const { hop } = await moTrang(await trang());
    let giauNgay: boolean | null = null;
    const doTaiCho = () => (giauNgay = phieu(hop)!.closest("[hidden]") !== null);
    window.addEventListener("pagehide", doTaiCho); // đăng ký SAU trang ⇒ chạy sau, trong cùng lượt phát sự kiện
    await roi();
    window.removeEventListener("pagehide", doTaiCho);
    expect(giauNgay).toBe(true);
  });

  it("Forward lấy lại trang đã giữ, KHÔNG có mốc ⇒ phiếu hiện lại, chữ đã gõ còn nguyên", async () => {
    const { hop } = await moTrang(await trang());
    const sdt = hop.querySelector<HTMLInputElement>('input[type="tel"]')!;
    fireEvent.change(sdt, { target: { value: "0900000601" } });
    await roi();
    await ve();
    expect(phieu(hop)!.closest("[hidden]")).toBeNull();
    expect(hop.querySelector<HTMLInputElement>('input[type="tel"]')!.value).toBe("0900000601");
  });

  it("Forward lấy lại trang đã giữ, mốc vừa được đặt ở trang khác ⇒ thẻ, không còn phiếu", async () => {
    const { hop } = await moTrang(await trang());
    await roi();
    datMoc(); // đặt lúc trang bị đóng băng: không có sự kiện nào tới
    await ve();
    laTheTrungTinh(hop);
  });
});

describe("[GGD-OD06-P4] phạm vi: phiếu của máy CHƯA có quyền (cả ba bộ từ B5)", () => {
  it.each([
    [{}, "trang-bo-qua"],
    [{ man: "mo-qua" }, "man-mo-qua"],
  ] as [Record<string, string>, string][])("máy ĐÃ có quyền, còn mốc, %j ⇒ vẫn mở bộ quà như cũ (không thu hồi), có ngay từ HTML máy chủ", async (thamSo, ma) => {
    coThe("suc-khoe");
    datMoc();
    const el = await trang("suc-khoe", thamSo);
    expect(renderToString(el)).toContain(ma);
    const { hop } = await moTrang(el);
    expect(hop.querySelector(`[data-testid="${ma}"]`)).not.toBeNull();
    expect(hop.textContent).not.toContain(TIEU_DE_THE);
  });

  it("thẻ của BỘ KHÁC không tính là có quyền mở bộ Sức khỏe", async () => {
    coThe("disc");
    datMoc();
    laTheTrungTinh((await moTrang(await trang())).hop);
  });

  it.each(["disc", "tu-sach"])("B5: bộ %s còn mốc, máy chưa có quà ⇒ thẻ trung tính, không phiếu", async (nguon) => {
    datMoc();
    const { hop, tungCoPhieu } = await moTrang(await trang(nguon));
    laTheTrungTinh(hop);
    expect(tungCoPhieu()).toBe(false);
    expect(suKien()).toEqual([]);
  });

  it.each(["disc", "tu-sach"])("B5: bộ %s còn mốc, máy ĐÃ có quà ⇒ vẫn mở lại quà đã nhận", async (nguon) => {
    coThe(nguon);
    datMoc();
    const { hop } = await moTrang(await trang(nguon));
    expect(hop.querySelector('[data-testid="trang-bo-qua"]')).not.toBeNull();
    expect(hop.textContent).not.toContain(TIEU_DE_THE);
  });

  it.each(["disc", "tu-sach"])("B5: bộ %s không còn mốc ⇒ phiếu như cũ, sau khi đã biết", async (nguon) => {
    const { hop, htmlMayChu } = await moTrang(await trang(nguon));
    expect(htmlMayChu).not.toContain("khoi-nhan-qua");
    expect(phieu(hop)).not.toBeNull();
  });

  it.each(["GOC_GIA_DINH_V2_ENABLED", "SUC_KHOE_ENABLED"])("cờ %s TẮT ⇒ 404 như cũ, có mốc hay không", async (co) => {
    vi.stubEnv(co, "false");
    await expect(trang()).rejects.toThrow("NOT_FOUND");
    datMoc();
    await expect(trang()).rejects.toThrow("NOT_FOUND");
  });
});
