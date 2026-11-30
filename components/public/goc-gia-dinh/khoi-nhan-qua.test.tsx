// @vitest-environment jsdom
/** [GGD-UI-*] Phiếu nhận quà (dựng thật; fetch, kho trình duyệt và điều hướng được giả). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { KhoiNhanQua } from "./khoi-nhan-qua";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { apCauHinhDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh/hinh";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";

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

const mo = () => {
  render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
  fireEvent.click(screen.getByRole("button", { name: "Nhận quà" }));
};
const dien = () => {
  fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: "0905 123 456" } });
  fireEvent.click(screen.getByLabelText(/Tôi đồng ý để Sata Robo lưu số điện thoại/));
};
const gui = () => fireEvent.click(screen.getByRole("button", { name: /Nhận quà ngay|Đang gửi/ }));

describe("phiếu nhận quà", () => {
  it("[GGD-UI-01] chỉ có lời mời + món thật; không tự mở phiếu; mở ra thì ba ô đều KHÔNG tích sẵn, chưa hỏi phường", () => {
    render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
    expect(screen.getByText("Món A")).toBeTruthy();
    expect(screen.getByText("12 trang")).toBeTruthy();
    expect(screen.queryByLabelText("Số điện thoại")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Nhận quà" }));
    for (const c of screen.getAllByRole("checkbox")) expect((c as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByLabelText(/Phường \/ xã/)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("[GGD-UI-02] thiếu SĐT / chưa tích xử lý ⇒ chặn, không gọi mạng", () => {
    mo();
    gui();
    expect(screen.getByText("Anh chị nhập số điện thoại nhé.")).toBeTruthy();
    expect(screen.getByText(/tích ô đồng ý lưu số điện thoại/)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("[GGD-UI-03] gửi đúng body, chuyển sang đường dẫn TỰ DỰNG (không theo phản hồi), không ghi liên hệ khi không tích nhớ", async () => {
    mo();
    dien();
    gui();
    await waitFor(() => expect(chuyen).toHaveBeenCalledWith("/goc-gia-dinh/qua/tu-sach"));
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
  it("[GGD-UI-04] tích tư vấn mới hiện phường (tuỳ chọn)", async () => {
    mo();
    dien();
    fireEvent.click(screen.getByLabelText(/muốn được Sata Robo liên hệ tư vấn/));
    fireEvent.change(await screen.findByLabelText(/Phường \/ xã/), { target: { value: "Phường Hải Châu" } });
    gui();
    await waitFor(() => expect(goiNhan()).toHaveLength(1));
    expect(JSON.parse(String((goiNhan()[0]![1] as RequestInit).body))).toMatchObject({ dongY: { tuVan: true }, thanhPho: "Tp Đà Nẵng", phuong: "Phường Hải Châu" });
  });
  it("[GGD-UI-05] lỗi mạng ⇒ giữ chữ đã gõ, gửi lại được; bấm dồn không gửi đôi", async () => {
    fetchMock.mockRejectedValueOnce(new Error("mạng"));
    mo();
    dien();
    gui();
    expect(await screen.findByText(/Chưa gửi được/)).toBeTruthy();
    expect((screen.getByLabelText("Số điện thoại") as HTMLInputElement).value).toBe("0905 123 456");
    let xong!: (r: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => (xong = r)));
    const form = screen.getByLabelText("Số điện thoại").closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(goiNhan()).toHaveLength(2); // 1 lượt hỏng + đúng 1 lượt gửi lại
    xong(ok({ ok: true, duongDanQua: "/goc-gia-dinh/qua/tu-sach" }));
    await waitFor(() => expect(chuyen).toHaveBeenCalledTimes(1));
  });
  it("[GGD-UI-06] đã nhớ liên hệ ⇒ điền sẵn, giữ phần địa chỉ đã nhớ khi ghi lại", async () => {
    kho.set(KHOA_NHO, JSON.stringify({ v: 1, luuLuc: Date.now(), hoTen: "Chị Nhớ", soDienThoai: "0905111222", email: null, thanhPho: "Tp Đà Nẵng", phuong: "Phường Hải Châu", soNha: null }));
    mo();
    expect((screen.getByLabelText("Số điện thoại") as HTMLInputElement).value).toBe("0905111222");
    fireEvent.click(screen.getByLabelText(/Tôi đồng ý để Sata Robo lưu số điện thoại/));
    gui();
    await waitFor(() => expect(chuyen).toHaveBeenCalled());
    expect(JSON.parse(kho.get(KHOA_NHO)!)).toMatchObject({ hoTen: "Chị Nhớ", phuong: "Phường Hải Châu" });
  });
  it("[GGD-UI-07] máy đã nhận bộ này ⇒ nút mở quà, không bắt nhập lại; ở trang quà (máy chủ không thấy thẻ) thì vẫn hiện lời mời", () => {
    kho.set("sata:ggd-qua-da-nhan:v1", JSON.stringify(["tu-sach"]));
    render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
    expect(screen.getByRole("link", { name: "Mở quà đã nhận" }).getAttribute("href")).toBe("/goc-gia-dinh/qua/tu-sach");
    cleanup();
    render(<KhoiNhanQua boQua={BO} nguCanh="trang-qua" />);
    expect(screen.getByRole("button", { name: "Nhận quà" })).toBeTruthy();
  });
});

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
  it("ngay dưới nút «Nhận quà», TRƯỚC khi bấm — kể cả khi quản trị đổi chữ trên nút", () => {
    render(<KhoiNhanQua boQua={{ ...BO, loiMoi: { tieuDe: null, moTa: null, nutNhan: "Lấy quà" } }} nguCanh="ket-qua" />);
    expect(screen.getByRole("button", { name: "Lấy quà" })).toBeTruthy();
    expect(screen.queryByLabelText("Số điện thoại")).toBeNull();
    expect(screen.getByText("Miễn phí, chỉ cần số điện thoại. Không muốn tư vấn vẫn nhận đủ quà.")).toBeTruthy();
  });
});

describe("chữ lời mời do quản trị đặt", () => {
  const veVoi = (loiMoi: BoQua["loiMoi"]) => render(<KhoiNhanQua boQua={{ ...BO, ...(loiMoi ? { loiMoi } : {}) }} nguCanh="ket-qua" />);

  it("[GGD-UI-CHU-01] có chữ riêng ⇒ tiêu đề, mô tả, nút đổi theo", () => {
    veVoi({ tieuDe: "Tiêu đề QT", moTa: "Mô tả QT", nutNhan: "Nút QT" });
    expect(screen.getByRole("heading", { name: "Tiêu đề QT" })).toBeTruthy();
    expect(screen.getByText("Mô tả QT")).toBeTruthy();
    expect(screen.queryByText("Mô tả bộ.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Nhận quà" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Nút QT" }));
    expect(screen.getByLabelText("Số điện thoại")).toBeTruthy();
  });

  it("[GGD-UI-CHU-02] ô để trống ⇒ chữ mặc định (đối chứng)", () => {
    veVoi({ tieuDe: null, moTa: null, nutNhan: null });
    expect(screen.getByRole("heading", { name: "Quà tặng: Bộ thử" })).toBeTruthy();
    expect(screen.getByText("Mô tả bộ.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Nhận quà" })).toBeTruthy();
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
