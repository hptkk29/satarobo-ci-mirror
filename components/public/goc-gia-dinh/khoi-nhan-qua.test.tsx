// @vitest-environment jsdom
/** [GGD-UI-*] Phiếu nhận quà (dựng thật; fetch, kho trình duyệt và điều hướng được giả). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { KhoiNhanQua } from "./khoi-nhan-qua";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { apCauHinhDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh/hinh";
import { NUT_DONG_Y_NHAN_QUA, THONG_BAO_MUC_DICH_NHAN_QUA, type BoQua } from "@/lib/goc-gia-dinh/hop-dong";

const BO: BoQua = { nguon: "tu-sach", ten: "Bộ thử", moTa: "Mô tả bộ.", phienBan: "1", mon: [{ id: "a", ten: "Món A", moTa: "a", loai: "xem", quyMo: "12 trang", bat: true }] };
const KHOA_NHO = "sata:lien-he-da-nho:v1";

let fetchMock: ReturnType<typeof vi.fn>;
let chuyen: ReturnType<typeof vi.fn>;
let kho: Map<string, string>;
const goiNhan = () => fetchMock.mock.calls.filter((c) => String(c[0]).includes("nhan-qua"));
const ok = (body: unknown, status = true) => ({ ok: status, json: async () => body }) as Response;

beforeEach(() => {
  kho = new Map();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: { getItem: (k: string) => kho.get(k) ?? null, setItem: (k: string, v: string) => void kho.set(k, v), removeItem: (k: string) => void kho.delete(k) },
  });
  chuyen = vi.fn();
  // `href` để `next/image` (ảnh xem trước) dựng được URL.
  Object.defineProperty(window, "location", { configurable: true, value: { assign: chuyen, href: "http://localhost/", origin: "http://localhost" } });
  fetchMock = vi.fn(async (url: string) =>
    String(url).includes("dia-chi") ? ok({ ok: true, macDinh: "Tp Đà Nẵng", phuong: ["Phường Hải Châu"] }) : ok({ ok: true, duongDanQua: "https://ke-xau.example" }),
  );
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Cỡ màn đang thử: `false` = màn rộng, `true` = điện thoại. Owner 01/12: CẢ HAI đều thấy phiếu bày sẵn tại chỗ (không nút mở, không tờ trượt). */
const datBeNgang = (hep: boolean) => {
  window.matchMedia = ((q: string) => ({ matches: hep, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
};
/** Nơi phiếu PHẢI nằm: ngay trong trang, ở MỌI cỡ màn. Có `dialog` (tờ trượt) ⇒ đỏ. */
const vung = () => {
  expect(document.querySelector("dialog"), "không còn tờ trượt đáy").toBeNull();
  return within(document.body);
};
const an = () => ({});
/** Phiếu có sẵn ngay khi vào trang: chỉ cần dựng khối. */
const mo = () => {
  render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
};
const oSdt = () => vung().getByLabelText("Số điện thoại") as HTMLInputElement;
const dien = () => {
  fireEvent.change(oSdt(), { target: { value: "0905 123 456" } });
};
const gui = () => fireEvent.click(vung().getByRole("button", { name: /Đồng ý và nhận quà|Đang gửi/, ...an() }));

describe.each([
  ["màn rộng, phiếu tại chỗ", false],
  ["điện thoại, vẫn bày sẵn tại chỗ", true],
])("phiếu nhận quà bày sẵn — %s", (_duong, hep) => {
  beforeEach(() => datBeNgang(hep));
  afterEach(() => {
    cleanup();
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it("[GGD-UI-01] phiếu có NGAY (không nút «Nhận quà», không tờ); chỉ MỘT ô đồng ý, KHÔNG tích sẵn; chưa hỏi phường; chưa gọi mạng", () => {
    render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
    expect(screen.getByText("Món A")).toBeTruthy();
    expect(screen.getByText("12 trang")).toBeTruthy();
    expect(screen.getByLabelText("Số điện thoại")).toBeTruthy();
    expect(screen.getByLabelText("Họ và tên ba/mẹ")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Nhận quà" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Đồng ý và nhận quà" })).toHaveLength(1);
    expect(document.querySelector("dialog")).toBeNull();
    // Owner 02/12 mục 2: KHÔNG còn ô tích nào; mục đích đứng ngay trên nút, nút = đồng ý.
    expect(vung().queryAllByRole("checkbox", an())).toHaveLength(0);
    expect(screen.getByTestId("nhan-qua-muc-dich").textContent).toBe(THONG_BAO_MUC_DICH_NHAN_QUA);
    const nut = screen.getByRole("button", { name: NUT_DONG_Y_NHAN_QUA });
    expect(nut.getAttribute("aria-describedby")).toBe(screen.getByTestId("nhan-qua-muc-dich").id);
    expect(nut.compareDocumentPosition(screen.getByTestId("nhan-qua-muc-dich")) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/tích ô|Tôi đồng ý để Sata Robo lưu/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("[GGD-UI-01b] vào trang: liên hệ ĐÃ NHỚ được điền sẵn, KHÔNG giành con trỏ", () => {
    kho.set(KHOA_NHO, JSON.stringify({ v: 1, luuLuc: Date.now(), hoTen: "Ba Test", soDienThoai: "0905000111", email: null, thanhPho: null, phuong: null, soNha: null }));
    mo();
    expect(oSdt().value).toBe("0905000111");
    expect((vung().getByLabelText("Họ và tên ba/mẹ") as HTMLInputElement).value).toBe("Ba Test");
    expect(document.activeElement).toBe(document.body);
  });
  it("[GGD-UI-02] thiếu SĐT ⇒ chặn, không gọi mạng (không còn lỗi «tích ô đồng ý»)", () => {
    mo();
    gui();
    expect(vung().getByText("Ba mẹ nhập số điện thoại nhé.")).toBeTruthy();
    expect(vung().queryByText(/tích ô đồng ý/)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("[GGD-UI-03b] họ tên ba/mẹ gõ thì gửi đi (cắt khoảng trắng); để trống thì gửi null", async () => {
    mo();
    dien();
    fireEvent.change(vung().getByLabelText("Họ và tên ba/mẹ"), { target: { value: "  Ba Test  " } });
    gui();
    await waitFor(() => expect(goiNhan()).toHaveLength(1));
    expect(JSON.parse(String((goiNhan()[0]![1] as RequestInit).body)).hoTen).toBe("Ba Test");
  });
  it("[GGD-UI-03] gửi đúng body, chuyển sang đường dẫn TỰ DỰNG (không theo phản hồi), không ghi liên hệ khi không tích nhớ", async () => {
    mo();
    dien();
    gui();
    await waitFor(() => expect(chuyen).toHaveBeenCalledWith("/goc-gia-dinh/qua/tu-sach?man=mo-qua"));
    expect(JSON.parse(String((goiNhan()[0]![1] as RequestInit).body))).toEqual({
      nguon: "tu-sach",
      hoTen: null,
      soDienThoai: "0905123456",
      dongY: { xuLy: true, nhanTin: false, tuVan: false },
      thanhPho: null,
      phuong: null,
      nguCanh: "ket-qua",
      bay: "",
    });
    expect(kho.has(KHOA_NHO)).toBe(false);
  });
  it("[PP-W1-KTC] có `khiThanhCong`: gửi đúng body như cũ, GỌI hàm đó thay cho điều hướng; lỗi thì KHÔNG gọi", async () => {
    const xong = vi.fn();
    render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" khiThanhCong={xong} />);
    dien();
    fetchMock.mockImplementationOnce(async () => ok({ ok: false, loi: [] }, false));
    gui();
    await waitFor(() => expect(screen.getByText(/Hệ thống đang bận/)).toBeTruthy());
    expect(xong).not.toHaveBeenCalled();
    expect(chuyen).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: /Thử lại|Đồng ý và nhận quà/ })[0]!);
    await waitFor(() => expect(xong).toHaveBeenCalledTimes(1));
    expect(chuyen).not.toHaveBeenCalled();
    const lanCuoi = goiNhan().at(-1)!;
    expect(JSON.parse(String((lanCuoi[1] as RequestInit).body))).toEqual({ nguon: "tu-sach", hoTen: null, soDienThoai: "0905123456", dongY: { xuLy: true, nhanTin: false, tuVan: false }, thanhPho: null, phuong: null, nguCanh: "ket-qua", bay: "" });
  });
  it("[GGD-UI-05] lỗi mạng ⇒ giữ chữ đã gõ, gửi lại được; bấm dồn không gửi đôi", async () => {
    fetchMock.mockRejectedValueOnce(new Error("mạng"));
    mo();
    dien();
    gui();
    expect(await vung().findByText(/Chưa gửi được/)).toBeTruthy();
    expect(oSdt().value).toBe("0905 123 456");
    let xong!: (r: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => (xong = r)));
    const form = oSdt().closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(goiNhan()).toHaveLength(2); // 1 lượt hỏng + đúng 1 lượt gửi lại
    xong(ok({ ok: true, duongDanQua: "/goc-gia-dinh/qua/tu-sach" }));
    await waitFor(() => expect(chuyen).toHaveBeenCalledTimes(1));
  });
  it("[GGD-UI-TB1] gửi hỏng ⇒ khối «Chưa gửi được» được cuộn vào giữa và NHẬN TIÊU ĐIỂM (cả sau một lượt báo lỗi nhập; máy bận; lời mời vừa tắt)", async () => {
    const goc = Element.prototype.scrollIntoView;
    const cuon = vi.fn(function (this: Element) {
      return this;
    });
    Element.prototype.scrollIntoView = cuon;
    try {
      mo();
      // Lỗi nhập (không có khối chung) ⇒ như cũ: tiêu điểm vào ô sai đầu tiên, không cuộn gì.
      (document.activeElement as HTMLElement).blur();
      gui();
      await waitFor(() => expect(document.activeElement).toBe(oSdt()));
      expect(cuon).not.toHaveBeenCalled();
      dien();
      const LUOT: readonly [() => Promise<Response>, RegExp][] = [
        [() => Promise.reject(new Error("mạng")), /kiểm tra kết nối mạng/],
        [async () => ({ ok: false, status: 500, json: async () => null }) as unknown as Response, /Hệ thống đang bận/],
        [async () => ({ ok: false, status: 404, json: async () => null }) as unknown as Response, /đang tạm ngừng tặng bộ quà này/],
      ];
      for (const [traLoi, chu] of LUOT) {
        cuon.mockClear();
        fetchMock.mockImplementationOnce(traLoi);
        (document.activeElement as HTMLElement).blur();
        fireEvent.submit(oSdt().closest("form")!);
        const bao = (await vung().findByText(chu)).closest<HTMLElement>('[role="alert"]')!;
        expect(bao.textContent).toContain("Chưa gửi được");
        await waitFor(() => expect(document.activeElement).toBe(bao));
        expect(cuon).toHaveBeenLastCalledWith({ block: "center" });
        expect(cuon.mock.results.at(-1)!.value).toBe(bao);
      }
    } finally {
      Element.prototype.scrollIntoView = goc;
    }
  });
  it("[GGD-UI-N1] lỗi số điện thoại tự mất khi gõ lại số ĐÚNG; còn sai thì còn lỗi; không giành con trỏ đang ở ô khác", async () => {
    mo();
    gui();
    await waitFor(() => expect(document.activeElement).toBe(oSdt()));
    const loiSo = () => vung().queryByText(/Ba mẹ nhập số điện thoại nhé|Số điện thoại gồm 10 chữ số/);
    expect(loiSo()).not.toBeNull();
    const oTen = vung().getByLabelText("Họ và tên ba/mẹ") as HTMLInputElement;
    oTen.focus();
    for (const sai of ["0900", "090000061", "1900000612"]) {
      fireEvent.change(oSdt(), { target: { value: sai } });
      expect([sai, loiSo() !== null, oSdt().getAttribute("aria-invalid")]).toEqual([sai, true, "true"]);
    }
    fireEvent.change(oSdt(), { target: { value: "0900 000 612" } });
    await act(async () => {});
    expect(loiSo()).toBeNull();
    expect(oSdt().getAttribute("aria-invalid")).toBe("false");
    // Xoá lỗi số KHÔNG được kéo con trỏ khỏi ô đang đứng.
    expect(document.activeElement).toBe(oTen);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("[GGD-UI-07] máy đã nhận bộ này ⇒ nút mở quà, không bắt nhập lại; ở trang quà (máy chủ không thấy thẻ) thì vẫn hiện lời mời", () => {
    kho.set("sata:ggd-qua-da-nhan:v1", JSON.stringify(["tu-sach"]));
    render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
    expect(screen.getByRole("link", { name: "Mở quà đã nhận" }).getAttribute("href")).toBe("/goc-gia-dinh/qua/tu-sach");
    cleanup();
    render(<KhoiNhanQua boQua={BO} nguCanh="trang-qua" />);
    expect(screen.getByLabelText("Số điện thoại")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Đồng ý và nhận quà" })).toBeTruthy();
  });
});

describe.each([
  ["màn rộng", false],
  ["điện thoại", true],
])("[GGD-OD06-B5] khối nhận quà ở mọi trang đặt nó: còn mốc ẩn lời mời — %s", (_t, hep) => {
  beforeEach(() => datBeNgang(hep));
  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
  });
  const datMoc = () => kho.set("sata.an-loi-moi.v1", String(Date.now() + 20 * 3_600_000));

  it("máy CHƯA nhận quà + còn mốc ⇒ không lời mời, không nút, không phiếu, không đo gift_offer_view", () => {
    datMoc();
    const { container } = render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
    expect(container.querySelector('[data-testid="khoi-nhan-qua"]')).toBeNull();
    expect(screen.queryByRole("button", { name: /Nhận quà/ })).toBeNull();
    expect(container.querySelector("form, input")).toBeNull();
    expect(goiNhan()).toHaveLength(0);
  });

  it("máy ĐÃ nhận quà + còn mốc ⇒ vẫn có «Mở quà đã nhận» (B5: không mất quyền mở lại)", () => {
    datMoc();
    kho.set("sata:ggd-qua-da-nhan:v1", JSON.stringify(["tu-sach"]));
    render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
    expect(screen.getByRole("link", { name: "Mở quà đã nhận" }).getAttribute("href")).toBe("/goc-gia-dinh/qua/tu-sach");
    expect(screen.queryByRole("button", { name: "Nhận quà" })).toBeNull();
  });

  it("đối chứng dương: không mốc (hoặc mốc đã hết hạn) ⇒ lời mời như cũ", () => {
    kho.set("sata.an-loi-moi.v1", String(Date.now() - 1000));
    render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
    expect(screen.getByLabelText("Số điện thoại")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Đồng ý và nhận quà" })).toBeTruthy();
  });
});

describe("phiếu bày sẵn trên điện thoại: gửi hỏng rồi gửi lại", () => {
  beforeEach(() => datBeNgang(true));
  afterEach(() => {
    cleanup();
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it("[GGD-UI-TAM-01] lỗi mạng hiện NGAY TRONG phiếu, chữ đã gõ còn nguyên; bấm «Thử lại» thì gửi đúng body và đi tiếp; không có tờ trượt", async () => {
    fetchMock.mockRejectedValueOnce(new Error("mạng"));
    mo();
    dien();
    gui();
    expect(await vung().findByText(/kiểm tra kết nối mạng/)).toBeTruthy();
    expect(document.querySelector("dialog")).toBeNull();
    expect(oSdt().value).toBe("0905 123 456");
    fireEvent.click(vung().getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(chuyen).toHaveBeenCalledWith("/goc-gia-dinh/qua/tu-sach?man=mo-qua"));
    expect(goiNhan()).toHaveLength(2);
    const [dau, sau] = goiNhan().map((c) => String((c[1] as RequestInit).body));
    expect(sau).toBe(dau);
  });
});

// [GGD-UI-IN] đã gỡ (HF5 F3): Sức khỏe không còn CSS in báo cáo (`suc-khoe-in.css` đã xoá).

describe("chữ nói đúng việc sắp xảy ra", () => {
  it("[GGD-UI-08] dưới nút gửi: báo trước là CHUYỂN sang trang quà (đúng với điều hướng ở [GGD-UI-03])", () => {
    mo();
    expect(screen.getByText("Gửi xong là chuyển ngay sang trang quà, không gửi qua tin nhắn.")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/trên trang này/);
  });
});

describe("[GGD-V06] lời mời cho THẤY quà: ảnh xem trước thật của tối đa ba món đang bật", () => {
  const anh = () => [...document.querySelectorAll<HTMLImageElement>(".ggd-p-xt img")];
  const monCoAnh = () => anh().map((i) => i.getAttribute("src")!.replace(/^\/ggd-xem-truoc\/|\.webp$/g, ""));
  const tat = (nguon: "disc" | "suc-khoe" | "tu-sach", monTat: string[]) =>
    apCauHinhDeMoiVaCapMoi(boQuaDangBat(nguon), { [nguon]: { tat: false, monTat, tieuDe: "", moTa: "", nutNhan: "" } })!;

  it.each([
    ["disc", ["disc-cam-nang", "disc-the-suu-tam", "disc-hinh-nen"]],
    ["suc-khoe", ["suc-khoe-bang-thoi-quen", "suc-khoe-lich-30-ngay", "suc-khoe-the-hoat-dong"]],
    ["tu-sach", ["tu-sach-30-thu-thach", "tu-sach-21-stem", "tu-sach-robot-giay"]],
  ] as const)("%s: đúng ba ảnh; tên và quy mô MỌI món vẫn là chữ; không còn hộp quà chung chung", (nguon, mong) => {
    const bo = boQuaDangBat(nguon)!;
    render(<KhoiNhanQua boQua={bo} nguCanh="ket-qua" />);
    expect(monCoAnh()).toEqual(mong);
    for (const m of bo.mon) {
      expect(screen.getAllByText(m.ten), m.id).toHaveLength(1);
      expect(document.body.textContent, m.id).toContain(m.quyMo);
    }
    expect(screen.getByText(`Trong bộ còn ${bo.mon.length - 3} món nữa:`)).toBeTruthy();
    expect(document.querySelector(".ggd-hop")).toBeNull();
    for (const i of anh()) {
      expect([i.getAttribute("width"), i.getAttribute("height"), i.getAttribute("loading"), i.getAttribute("alt")]).toEqual(["300", "400", "lazy", ""]);
    }
  });

  it("quản trị tắt một món ⇒ ảnh và tên món đó biến mất, món sau lên thay (đối chứng: chưa tắt thì có)", () => {
    const r = render(<KhoiNhanQua boQua={tat("disc", [])} nguCanh="ket-qua" />);
    expect(monCoAnh()).toContain("disc-the-suu-tam");
    r.unmount();
    render(<KhoiNhanQua boQua={tat("disc", ["the-suu-tam"])} nguCanh="ket-qua" />);
    expect(monCoAnh()).toEqual(["disc-cam-nang", "disc-hinh-nen", "disc-14-thu-thach"]);
    expect(screen.queryByText(boQuaDangBat("disc")!.mon.find((m) => m.id === "the-suu-tam")!.ten)).toBeNull();
  });

  it("chỉ còn món không có ảnh (hồ sơ của bé, trò chơi) ⇒ chữ + hộp quà, không thẻ ảnh hỏng", () => {
    const conLai = boQuaDangBat("disc")!.mon.map((m) => m.id).filter((id) => id !== "ho-so-robot");
    render(<KhoiNhanQua boQua={tat("disc", conLai)} nguCanh="ket-qua" />);
    expect(anh()).toEqual([]);
    expect(document.querySelector(".ggd-p-xt")).toBeNull();
    expect(document.querySelector(".ggd-hop")).not.toBeNull();
    expect(screen.getByText(boQuaDangBat("disc")!.mon.find((m) => m.id === "ho-so-robot")!.ten)).toBeTruthy();
  });

  it("cổng mềm: JS của lời mời KHÔNG kéo theo component món quà", () => {
    for (const tep of ["components/public/goc-gia-dinh/khoi-nhan-qua.tsx", "lib/goc-gia-dinh/xem-truoc.ts"]) {
      const s = readFileSync(resolve(process.cwd(), tep), "utf8");
      const nhap = [...s.matchAll(/^\s*import\s[\s\S]*?from\s+"([^"]+)"/gm)].map((m) => m[1]!);
      expect(nhap.length, tep).toBeGreaterThan(0);
      expect(nhap.filter((x) => /(^|\/)qua(\/|$)|qua\/registry|trang-mo-qua|khung-mon-qua/.test(x) && !/qua\/catalog$/.test(x)), tep).toEqual([]);
    }
  });
});

describe("[GGD-W2-11] báo trước là cần số điện thoại", () => {
  it("phiếu bày sẵn có câu «Chỉ cần số điện thoại» NGAY, trước mọi thao tác — chữ nút do quản trị đặt không còn dùng", () => {
    render(<KhoiNhanQua boQua={{ ...BO, loiMoi: { tieuDe: null, moTa: null, nutNhan: "Lấy quà" } }} nguCanh="ket-qua" />);
    expect(screen.queryByRole("button", { name: "Lấy quà" })).toBeNull();
    expect(screen.getByLabelText("Số điện thoại")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Đồng ý và nhận quà" })).toBeTruthy();
    expect(screen.getByText("Chỉ cần số điện thoại, không cần tài khoản.")).toBeTruthy();
  });
});

describe("chữ lời mời do quản trị đặt", () => {
  const veVoi = (loiMoi: BoQua["loiMoi"]) => render(<KhoiNhanQua boQua={{ ...BO, ...(loiMoi ? { loiMoi } : {}) }} nguCanh="ket-qua" />);

  it("[GGD-UI-CHU-01] có chữ riêng ⇒ tiêu đề, mô tả đổi theo (nút luôn «Đồng ý và nhận quà»)", () => {
    veVoi({ tieuDe: "Tiêu đề QT", moTa: "Mô tả QT", nutNhan: "Nút QT" });
    expect(screen.getByRole("heading", { name: "Tiêu đề QT" })).toBeTruthy();
    expect(screen.getByText("Mô tả QT")).toBeTruthy();
    expect(screen.queryByText("Mô tả bộ.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Nhận quà" })).toBeNull();
    // Chữ nút do quản trị đặt không còn dùng: nút gửi luôn là «Đồng ý và nhận quà».
    expect(screen.queryByRole("button", { name: "Nút QT" })).toBeNull();
    expect(screen.getByRole("button", { name: "Đồng ý và nhận quà" })).toBeTruthy();
    expect(screen.getByLabelText("Số điện thoại")).toBeTruthy();
  });

  it("[GGD-UI-CHU-02] ô để trống ⇒ chữ mặc định (đối chứng)", () => {
    veVoi({ tieuDe: null, moTa: null, nutNhan: null });
    expect(screen.getByRole("heading", { name: "Quà tặng: Bộ thử" })).toBeTruthy();
    expect(screen.getByText("Mô tả bộ.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Đồng ý và nhận quà" })).toBeTruthy();
  });

  it("[GGD-UI-CHU-03] lời mời bị tắt khi trang đang mở (API 404) ⇒ nói đúng, không bảo «thử lại»", async () => {
    fetchMock.mockImplementation(async () => ({ ok: false, status: 404, json: async () => { throw new Error("không thân"); } }) as unknown as Response);
    mo();
    dien();
    gui();
    await waitFor(() => expect(screen.getByText(/đang tạm ngừng tặng bộ quà này/)).toBeTruthy());
    expect(screen.queryByText(/Hệ thống đang bận/)).toBeNull();
    expect(chuyen).not.toHaveBeenCalled();
  });
});
