// @vitest-environment jsdom
/**
 * [GGD-NQ-*] Trang «Nhận quà» đứng riêng, hai cột ở màn rộng (Figma 227:223389), và nút trong cột kết quả dẫn sang trang đó.
 * Owner 01/12: phiếu BÀY SẴN ngay ở mọi cỡ màn (không nút «Nhận quà» để bấm, không tờ trượt, không liên kết sang trang phụ).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";

const h = vi.hoisted(() => ({ suKien: vi.fn() }));
vi.mock("@/lib/goc-gia-dinh/su-kien", () => ({ ghiSuKien: h.suKien }));

import { KhoiNhanQua } from "./khoi-nhan-qua";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { KHOA_DA_NHAN } from "@/lib/goc-gia-dinh/dau-da-nhan";
import { THONG_BAO_MUC_DICH_NHAN_QUA, VAN_BAN_DONG_Y } from "@/lib/goc-gia-dinh/hop-dong";

const BO = boQuaDangBat("suc-khoe")!;
const KHOA_NHO = "sata:lien-he-da-nho:v1";

let kho: Map<string, string>;
let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  h.suKien.mockReset();
  kho = new Map();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: { getItem: (k: string) => kho.get(k) ?? null, setItem: (k: string, v: string) => void kho.set(k, v), removeItem: (k: string) => void kho.delete(k) },
  });
  Object.defineProperty(window, "location", { configurable: true, value: { assign: vi.fn(), href: "http://localhost/", origin: "http://localhost" } });
  fetchMock = vi.fn(async () => ({ ok: false, status: 500, json: async () => null }) as Response);
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (window as { matchMedia?: unknown }).matchMedia;
});

const beNgang = (hep: boolean) => {
  window.matchMedia = ((q: string) => ({ matches: hep, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
};
const ve = async (them: Partial<Parameters<typeof KhoiNhanQua>[0]> = {}) => {
  const r = render(<KhoiNhanQua boQua={BO} nguCanh="trang-qua" {...them} />);
  await act(async () => {});
  return r;
};
const suKienMo = () => h.suKien.mock.calls.filter((c) => c[0] === "lead_form_open").length;

describe("[GGD-NQ-01] trang phiếu, màn rộng", () => {
  beforeEach(() => beNgang(false));

  it("hai cột: đường dẫn, tên bộ làm h1, ĐỦ món bên trái; phiếu bày sẵn bên phải mà không giành con trỏ", async () => {
    const { container } = await ve({ trangRieng: true });
    expect(Array.from(container.querySelectorAll(".ggd-duong li")).map((li) => [li.textContent, li.querySelector("a")?.getAttribute("href") ?? null])).toEqual([
      ["Góc gia đình", "/goc-gia-dinh"],
      ["Sức khỏe", "/suc-khoe"],
      ["Nhận quà", null],
    ]);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(`Quà tặng: ${BO.ten}`);
    const trai = container.querySelector<HTMLElement>(".ggd-p-trai")!;
    expect(Array.from(trai.querySelectorAll(".ggd-p-mon b")).map((x) => x.textContent)).toEqual(BO.mon.map((m) => m.ten));
    expect(container.querySelector(".ggd-p-phai form")).not.toBeNull();
    expect(container.querySelector("dialog")).toBeNull();
    expect(document.activeElement).toBe(document.body);
    expect(suKienMo()).toBe(1);
  });

  it("người chưa có thẻ không nhận nội dung quà: chỉ ảnh xem trước tĩnh / bìa chữ, không renderer, không liên kết vào món", async () => {
    const { container } = await ve({ trangRieng: true });
    expect(container.querySelector(".ggd-trang-in, .ggd-mo-xem")).toBeNull();
    expect(Array.from(container.querySelectorAll(".ggd-p-mon img")).every((i) => i.getAttribute("src")!.startsWith("/ggd-xem-truoc/"))).toBe(true);
    expect(Array.from(container.querySelectorAll("a")).filter((a) => /\/goc-gia-dinh\/qua\/[^/?]+\//.test(a.getAttribute("href") ?? ""))).toEqual([]);
    const ma = readFileSync(resolve(process.cwd(), "components/public/goc-gia-dinh/danh-sach-mon-moi.tsx"), "utf8");
    expect(ma).not.toMatch(/from "[^"]*(qua\/registry|\/qua\/(disc|suc-khoe|tu-sach)|trang-mo-qua)/);
  });

  it("Owner P0 01/12: họ tên ba/mẹ (không «Không bắt buộc») + SĐT, KHÔNG còn ô tích (nút = đồng ý); không «Zalo», không hứa «30 phút»", async () => {
    const { container } = await ve({ trangRieng: true });
    const form = container.querySelector("form")!;
    expect(Array.from(form.querySelectorAll('input:not([type="checkbox"]):not([name="website"])'))).toHaveLength(2);
    expect(within(form).getByLabelText("Họ và tên ba/mẹ")).toBeTruthy();
    expect(form.textContent).not.toMatch(/Không bắt buộc/);
    expect(within(form).queryAllByRole("checkbox")).toHaveLength(0);
    expect(within(form).getByText(THONG_BAO_MUC_DICH_NHAN_QUA)).toBeTruthy();
    // Chữ «Zalo» duy nhất được phép là trong VĂN BẢN ĐỒNG Ý đã chốt (không sửa tay).
    expect(container.textContent!.replace(VAN_BAN_DONG_Y.nhanTin, "")).not.toMatch(/Zalo|30 phút/);
  });

  it("Owner 01/12: không còn nút / chữ «Để sau»; CTA chính duy nhất là «Đồng ý và nhận quà»", async () => {
    const { container } = await ve({ trangRieng: true });
    expect(container.textContent).not.toMatch(/Để sau/);
    expect(screen.queryByRole("button", { name: "Để sau" })).toBeNull();
    expect(screen.getAllByRole("button", { name: /Đồng ý và nhận quà/ })).toHaveLength(1);
  });

  it("liên hệ đã nhớ vẫn điền sẵn khi phiếu bày sẵn", async () => {
    kho.set(KHOA_NHO, JSON.stringify({ v: 1, luuLuc: Date.now(), hoTen: "Ba Test", soDienThoai: "0905000111", email: null, thanhPho: null, phuong: null, soNha: null }));
    await ve({ trangRieng: true });
    expect((screen.getByLabelText("Số điện thoại") as HTMLInputElement).value).toBe("0905000111");
  });

  it("gửi hỏng ở trang phiếu: thiếu số ⇒ con trỏ về ô sai; máy bận ⇒ khối báo được cuộn tới và nhận tiêu điểm", async () => {
    const goc = Element.prototype.scrollIntoView;
    const cuon = vi.fn();
    Element.prototype.scrollIntoView = cuon;
    try {
      await ve({ trangRieng: true });
      fireEvent.click(screen.getByRole("button", { name: /Đồng ý và nhận quà/ }));
      await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Số điện thoại")));
      fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: "0905 123 456" } });
      fireEvent.click(screen.getByRole("button", { name: /Đồng ý và nhận quà/ }));
      await waitFor(() => expect((document.activeElement as HTMLElement).classList.contains("g2-bao--loi")).toBe(true));
      expect(cuon).toHaveBeenCalledWith({ block: "center" });
      expect(JSON.parse(String((fetchMock.mock.calls[0]![1] as RequestInit).body))).toMatchObject({ nguCanh: "trang-qua", dongY: { xuLy: true, nhanTin: false, tuVan: false } });
    } finally {
      Element.prototype.scrollIntoView = goc;
    }
  });

  it("[chống quay vòng] vào từ kết quả (ngữ cảnh «ket-qua») mà máy còn dấu «đã nhận» nhưng không còn thẻ ⇒ vẫn là phiếu", async () => {
    kho.set(KHOA_DA_NHAN, JSON.stringify(["suc-khoe"]));
    const { container } = await ve({ trangRieng: true, nguCanh: "ket-qua" });
    expect(container.textContent).not.toContain("Máy này đã nhận bộ quà này.");
    expect(container.querySelector("form")).not.toBeNull();
  });
});

describe("[GGD-NQ-02] trang phiếu, điện thoại: phiếu cũng bày sẵn, không tờ trượt", () => {
  beforeEach(() => beNgang(true));

  // Đường THẬT: HTML dựng ở máy chủ rồi hydrate. Phiếu phải có ngay trong HTML máy chủ (không phụ thuộc JS) và giữ nguyên sau hydrate.
  it("hydrate từ HTML máy chủ: phiếu có sẵn từ HTML, không tờ, đếm mở phiếu đúng một lần, không lệch hydrate", async () => {
    const cay = <KhoiNhanQua boQua={BO} nguCanh="trang-qua" trangRieng />;
    const hop = document.createElement("div");
    hop.innerHTML = renderToString(cay);
    document.body.appendChild(hop);
    expect(hop.querySelector("form")).not.toBeNull();
    expect(hop.querySelector("dialog")).toBeNull();
    const loi: unknown[] = [];
    let goc: ReturnType<typeof hydrateRoot> | undefined;
    try {
      await act(async () => {
        goc = hydrateRoot(hop, cay, { onRecoverableError: (e) => void loi.push(e) });
      });
      expect(loi).toEqual([]);
      expect(hop.querySelector("form")).not.toBeNull();
      expect(hop.querySelector("dialog")).toBeNull();
      expect(suKienMo()).toBe(1);
    } finally {
      // Ca đỏ cũng phải dọn: cây hydrate không do testing-library quản, sót lại là kéo ca sau đỏ theo.
      await act(async () => goc?.unmount());
      hop.remove();
    }
  });

  it("vào trang: có phiếu ngay, không nút «Nhận quà», không tờ; CTA «Đồng ý và nhận quà» đúng một cái; không giành con trỏ", async () => {
    const { container } = await ve({ trangRieng: true });
    expect(container.querySelector("dialog")).toBeNull();
    expect(container.querySelector("form")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Nhận quà" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Đồng ý và nhận quà" })).toHaveLength(1);
    expect(document.activeElement).toBe(document.body);
    expect(suKienMo()).toBe(1);
  });
});

describe("[GGD-NQ-04] đổi bề ngang (thu cửa sổ, xoay máy) không làm phiếu đổi dạng", () => {
  /** `matchMedia` giả đổi được lúc chạy: báo cho đúng người đã đăng ký, như trình duyệt. */
  const beNgangDoiDuoc = () => {
    let hep = false;
    const nghe = new Set<() => void>();
    window.matchMedia = ((q: string) => ({
      get matches() {
        return hep;
      },
      media: q,
      addEventListener: (_: string, f: () => void) => nghe.add(f),
      removeEventListener: (_: string, f: () => void) => nghe.delete(f),
    })) as unknown as typeof window.matchMedia;
    return async (moi: boolean) => {
      hep = moi;
      await act(async () => nghe.forEach((f) => f()));
    };
  };

  it("sang cỡ điện thoại rồi quay lại: phiếu vẫn bày sẵn tại chỗ, không tờ trượt, chữ đã gõ còn nguyên, không đếm mở phiếu lần hai", async () => {
    const doi = beNgangDoiDuoc();
    const { container } = await ve({ trangRieng: true });
    fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: "0905 123" } });
    await doi(true);
    expect(container.querySelector("dialog")).toBeNull();
    expect((screen.getByLabelText("Số điện thoại") as HTMLInputElement).value).toBe("0905 123");
    await doi(false);
    expect(container.querySelector("dialog")).toBeNull();
    expect((screen.getByLabelText("Số điện thoại") as HTMLInputElement).value).toBe("0905 123");
    expect(suKienMo()).toBe(1);
  });
});

describe("[GGD-NQ-03] khối trong cột kết quả: `moTrangPhieu` không còn dẫn sang trang phụ", () => {
  it.each([
    ["màn rộng", false],
    ["điện thoại", true],
  ])("%s: phiếu bày sẵn ngay trong cột kết quả, KHÔNG có liên kết «Nhận quà» và KHÔNG có nút mở", async (_t, hep) => {
    beNgang(hep);
    const { container } = await ve({ nguCanh: "ket-qua", moTrangPhieu: true });
    expect(screen.queryByRole("link", { name: "Nhận quà" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Nhận quà" })).toBeNull();
    expect(container.querySelector("dialog")).toBeNull();
    expect(container.querySelector("form")).not.toBeNull();
    expect(screen.getAllByRole("button", { name: "Đồng ý và nhận quà" })).toHaveLength(1);
  });

  it("chỉ Sức khỏe trong cột kết quả dùng lối này; cây của khối thường không đổi (không bọc cột)", async () => {
    beNgang(false);
    const { container } = await ve({ nguCanh: "ket-qua" });
    expect(container.querySelector(".ggd-p-trai, .ggd-p-phai, .ggd-nq, .ggd-p--trang")).toBeNull();
    expect(container.querySelector(".ggd-p-khung > .ggd-p-moi")).not.toBeNull();
    // Công cụ Sức khỏe gắn khối quyền lợi (cùng điều kiện `!khongMoi`); khối quyền lợi mới là nơi bày phiếu SĐT bằng lối `moTrangPhieu`.
    const noiDung = readFileSync(resolve(process.cwd(), "components/public/suc-khoe/v2/cong-cu-view.tsx"), "utf8");
    expect(noiDung).toContain('{boQua && !khongMoi && <KhoiQuyenLoi boQua={boQua} nguoiLon={tuoi.ok && tuoi.thang >= THANG_NGUOI_LON} phan="kham-pha" />}');
    const quyenLoi = readFileSync(resolve(process.cwd(), "components/public/suc-khoe/v2/khoi-quyen-loi.tsx"), "utf8");
    expect(quyenLoi).toContain('<KhoiNhanQua boQua={boQua} nguCanh="ket-qua" moTrangPhieu doiTuong={nguoiLon ? "nguoi-lon" : undefined} />');
  });
});

describe("[GGD-NQ-05] hai mốc phễu của khối quà", () => {
  let baoThay: ((ds: { isIntersecting: boolean }[]) => void)[];
  beforeEach(() => {
    beNgang(false);
    baoThay = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(f: (ds: { isIntersecting: boolean }[]) => void) {
          baoThay.push(f);
        }
        observe() {}
        disconnect() {}
      },
    );
  });
  const dem = (ten: string) => h.suKien.mock.calls.filter((c) => c[0] === ten).length;

  it("«cuộn tới lời mời» chỉ đếm khi khối lọt vào màn hình, không phải lúc dựng", async () => {
    await ve({ nguCanh: "ket-qua" });
    expect([dem("gift_offer_view"), dem("gift_preview_view")]).toEqual([1, 0]);
    baoThay[0]!([{ isIntersecting: false }]);
    expect(dem("gift_preview_view")).toBe(0);
    baoThay[0]!([{ isIntersecting: true }]);
    expect(dem("gift_preview_view")).toBe(1);
  });

  it("còn mốc ẩn lời mời (cảnh báo Sức khỏe) ⇒ khối ẩn, không đếm «cuộn tới lời mời»", async () => {
    kho.set("sata.an-loi-moi.v1", String(Date.now() + 20 * 3_600_000));
    await ve({ nguCanh: "ket-qua" });
    expect(baoThay).toHaveLength(0);
  });

  it("bấm nút nhận ⇒ đếm một lần, kể cả khi số còn thiếu", async () => {
    await ve({ nguCanh: "ket-qua" });
    fireEvent.click(screen.getByRole("button", { name: /Đồng ý và nhận quà/ }));
    expect(h.suKien.mock.calls.filter((c) => c[0] === "gift_claim_click")).toEqual([["gift_claim_click", { tinhNang: "suc-khoe" }]]);
    expect(dem("lead_submit_success")).toBe(0);
  });
});
