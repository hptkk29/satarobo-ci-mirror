// @vitest-environment jsdom
/**
 * [PUB3-LH-FORM] Form V3 «Đặt buổi học thử 1-1»: bấm gửi thật, bắt body `fetch` và so với BẢN CHỤP V2 (`GOLDEN_PAYLOAD_V2`, chụp trước khi tách payload ở N-5a).
 * Cùng đồng hồ/Math.random đóng băng như lưới `[PUB3-LP-V2]` ⇒ payload V3 phải GIỐNG HỆT V2 (cùng bộ khoá, cùng giá trị) cho mọi kịch bản biến thể `page`.
 * Dữ liệu 100% giả. Không log giá trị payload.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const attr = vi.hoisted(() => ({ gia: {} as Record<string, string | undefined> }));
vi.mock("@/lib/marketing/attribution", () => ({ readAttribution: () => attr.gia }));
// Chỉ để dựng form V2 làm ĐỐI CHỨNG (cùng cách lưới `[PUB3-LP-V2]` mock).
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode }) => <a href={p.href}>{p.children}</a> }));

import { LienHeForm } from "@/components/public/lien-he-form";
import { GOLDEN_PAYLOAD_V2 } from "@/components/public/lien-he-payload.v2.golden";
import { CENTER_CODE_BY_LABEL, CENTER_OPTIONS } from "@/lib/lead/lien-he-form-chung";
import { FormLienHeV3 } from "./lien-he-form-v3";

const fetchMock = vi.fn();
let dongHo = 1_700_000_000_000;
const COOKIE_TEN = ["_fbp", "_fbc"];
const PROPS = { tieuDe: "ĐẶT BUỔI HỌC THỬ 1-1", moTa: "Để lại thông tin.", thanhCong: { tieuDe: "Cảm ơn ba mẹ!", moTa: "Sata Robo sẽ gọi lại.", nhanGuiThem: "Gửi thêm một bé khác" } };

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
  vi.stubGlobal("fetch", fetchMock);
  dongHo = 1_700_000_000_000;
  vi.spyOn(Date, "now").mockImplementation(() => dongHo);
  vi.spyOn(Math, "random").mockReturnValue(0.123456789);
  attr.gia = {};
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.pushState({}, "", "/");
  for (const t of COOKIE_TEN) document.cookie = `${t}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  Object.defineProperty(document, "referrer", { value: "", configurable: true });
});

type Kich = {
  ten: string;
  url?: string;
  nhap: Partial<Record<"con" | "sdt" | "ph" | "email" | "truong" | "lop", string>>;
  attr?: Record<string, string | undefined>;
  cookie?: Record<string, string>;
  referrer?: string;
};

const DAI = "p".repeat(600);
/** Đúng các kịch bản `page` của lưới V2 (cùng tên ⇒ cùng bản chụp). */
const KICH: Kich[] = [
  { ten: "toi-thieu", nhap: { con: "Nguyen Minh Khoa", sdt: "0905 123 456" } },
  { ten: "page-free-trial-subject-product", url: "/lien-he?free-trial=true&subject=tu-van-hoc-cu&product=robot-1", nhap: { con: "Pham Duy", sdt: "0905123456" } },
  { ten: "panel-day-du", nhap: { con: "  Vo Gia Han  ", sdt: "0905123456", ph: "  Vo Van Cha ", email: " cha.vo@example.com ", truong: "Truong Tieu hoc Mau", lop: "Lop 4" } },
  {
    ten: "utm-url-thang-cookie",
    url: "/lien-he?utm_source=url_src&utm_medium=url_med&fbclid=url_fb&ref=URLREF",
    nhap: { con: "Do Nam", sdt: "0905123456" },
    attr: { utmSource: "ck_src", utmMedium: "ck_med", utmCampaign: "ck_camp", utmTerm: "ck_term", utmContent: "ck_cont", fbclid: "ck_fb", gclid: "ck_g", ref: "COOKIEREF" },
  },
  { ten: "aff-url-khong-clk-bo-clk-cookie", url: `/lien-he?aff=${"a".repeat(55)}`, nhap: { con: "Ly Quan", sdt: "0905123456" }, attr: { aff: "ck_aff", clk: "ck_clk" } },
  { ten: "aff-url-co-clk-cat-40", url: `/lien-he?aff=${"b".repeat(45)}&clk=${"c".repeat(45)}`, nhap: { con: "Ly Quan", sdt: "0905123456" } },
  { ten: "aff-cookie", nhap: { con: "Mai Linh", sdt: "0905123456" }, attr: { aff: "ck_aff", clk: "ck_clk" } },
  { ten: "fbp-fbc-referrer", nhap: { con: "Ha My", sdt: "0905123456" }, cookie: { _fbp: "fb.1.111.222", _fbc: "fb.1.333.444" }, referrer: "https://example.org/bai-viet" },
  { ten: "note-cat-500", url: `/lien-he?free-trial=true&product=${DAI}`, nhap: { con: "Cao Bang", sdt: "0905123456", truong: "T".repeat(100), lop: "L".repeat(100) } },
];

const NHAN = {
  con: /Họ và tên con/,
  sdt: /Số di động phụ huynh/,
  ph: /Họ tên phụ huynh/,
  email: /Email phụ huynh/,
  truong: /Trường con đang học/,
  lop: /Lớp con đang học/,
} as const;

const dien = (nhap: Kich["nhap"]) => {
  for (const [o, v] of Object.entries(nhap) as [keyof typeof NHAN, string][]) fireEvent.change(screen.getByLabelText(NHAN[o]), { target: { value: v } });
};
const bamGui = () => fireEvent.click(screen.getByRole("button", { name: /Gửi đăng ký học thử/ }));

/** Địa chỉ cơ sở đầu tiên (đọc từ lib/locations lúc chạy) không chép vào bản chụp: thay bằng nhãn. */
const chuanHoa = (o: Record<string, unknown>): Record<string, unknown> => {
  const r = { ...o };
  if (typeof r.note === "string") r.note = r.note.replace(/Cơ sở: [^|]*?(?= \||$)/, "Cơ sở: <CO-SO>");
  return r;
};

async function chay(k: Kich): Promise<Record<string, unknown>> {
  if (k.url) window.history.pushState({}, "", k.url);
  attr.gia = k.attr ?? {};
  for (const [t, v] of Object.entries(k.cookie ?? {})) document.cookie = `${t}=${v}; path=/`;
  if (k.referrer) Object.defineProperty(document, "referrer", { value: k.referrer, configurable: true });
  render(<FormLienHeV3 {...PROPS} />);
  dien(k.nhap);
  fireEvent.click(screen.getByRole("checkbox"));
  dongHo += 42_000;
  bamGui();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  const [url, init] = fetchMock.mock.calls[0] as [string, { method: string; headers: Record<string, string>; body: string }];
  expect(url).toBe("/api/leads");
  expect(init.method).toBe("POST");
  expect(init.headers).toEqual({ "Content-Type": "application/json" });
  return JSON.parse(init.body) as Record<string, unknown>;
}

describe("[PUB3-LH-FORM-01] payload V3 == bản chụp V2", () => {
  it.each(KICH.map((k) => [k.ten, k] as const))("[PUB3-LH-FORM-01a] %s: body khớp bản chụp V2 (giá trị và bộ khoá)", async (_ten, k) => {
    const body = chuanHoa(await chay(k));
    expect(body).toEqual(GOLDEN_PAYLOAD_V2[k.ten]);
    expect(Object.keys(body).sort()).toEqual(Object.keys(GOLDEN_PAYLOAD_V2[k.ten]!).sort());
  });
});

describe("[PUB3-LH-FORM-02] kiểm dữ liệu, lỗi, thành công", () => {
  it("[PUB3-LH-FORM-02a] bấm gửi khi để trống: KHÔNG gọi API; lỗi cụ thể hiện dưới ô (role=alert) cho tên, số điện thoại và ô đồng ý", async () => {
    render(<FormLienHeV3 {...PROPS} />);
    bamGui();
    await waitFor(() => expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(3));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText("Vui lòng nhập họ và tên con.")).toBeTruthy();
    expect(screen.getByText("Vui lòng đọc và đồng ý với Chính sách bảo mật.")).toBeTruthy();
    expect(screen.getByLabelText(NHAN.con).getAttribute("aria-invalid")).toBe("true");
  });

  it("[PUB3-LH-FORM-02b] ô đồng ý mặc định CHƯA tích; nhãn nguyên văn hồ sơ BCT; liên kết tới chính sách mở tab mới", () => {
    render(<FormLienHeV3 {...PROPS} />);
    const o = screen.getByRole("checkbox") as HTMLInputElement;
    expect(o.checked).toBe(false);
    expect(o.closest(".pub-lh-dong-y")?.textContent).toContain("Tôi đã đọc và đồng ý với Chính sách bảo mật của website");
    const lk = screen.getAllByRole("link", { name: "Chính sách bảo mật" })[0]!;
    expect(lk.getAttribute("target")).toBe("_blank");
  });

  it("[PUB3-LH-FORM-02c] máy chủ từ chối ⇒ lỗi hiện TRONG form (role=alert), không mất dữ liệu đã nhập, không báo thành công", async () => {
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({ ok: false, error: "Quá nhiều yêu cầu" }) });
    render(<FormLienHeV3 {...PROPS} />);
    dien({ con: "Nguyen Minh Khoa", sdt: "0905123456" });
    fireEvent.click(screen.getByRole("checkbox"));
    bamGui();
    // Chuỗi `error` lạ từ máy chủ ⇒ câu chung, không in nguyên chữ nội bộ.
    await waitFor(() => expect(screen.getByText(/Hệ thống tạm thời chưa nhận được thông tin/)).toBeTruthy());
    expect(screen.queryByText(/Quá nhiều yêu cầu/)).toBeNull();
    expect((screen.getByLabelText(NHAN.con) as HTMLInputElement).value).toBe("Nguyen Minh Khoa");
    expect(screen.queryByText("Cảm ơn ba mẹ!")).toBeNull();
  });

  // QA TEST 06/12: lỗi mạng từng hiện NGUYÊN chữ trình duyệt («Failed to fetch»). Chữ mỗi trình duyệt một kiểu ⇒ thử hai chữ khác nhau + thân 502 HTML.
  it.each([
    ["Chrome", () => Promise.reject(new TypeError("Failed to fetch")), /kết nối mạng bị gián đoạn/],
    ["Safari", () => Promise.reject(new TypeError("Load failed")), /kết nối mạng bị gián đoạn/],
    ["502 HTML", () => Promise.resolve({ ok: false, json: async () => { throw new SyntaxError("Unexpected token '<'"); } }), /Hệ thống tạm thời chưa nhận được/],
  ])("[PUB3-LH-FORM-02h] lỗi gửi (%s) ⇒ câu dễ hiểu, KHÔNG lộ chữ lỗi gốc; giữ dữ liệu; nút gửi bật lại; đúng 1 POST", async (_ten, loi, cau) => {
    fetchMock.mockImplementation(loi);
    render(<FormLienHeV3 {...PROPS} />);
    dien({ con: "Nguyen Minh Khoa", sdt: "0905123456" });
    fireEvent.click(screen.getByRole("checkbox"));
    bamGui();
    await waitFor(() => expect(screen.getByRole("alert").textContent ?? "").toMatch(cau));
    const chu = document.body.textContent ?? "";
    expect(chu).not.toMatch(/Failed to fetch|Load failed|Unexpected token|Lỗi hệ thống/);
    expect((screen.getByLabelText(NHAN.con) as HTMLInputElement).value).toBe("Nguyen Minh Khoa");
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByText("Cảm ơn ba mẹ!")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await waitFor(() => expect((screen.getByRole("button", { name: /Gửi đăng ký/ }) as HTMLButtonElement).disabled).toBe(false));
  });

  it("[PUB3-LH-FORM-02d] gửi xong ⇒ lời cảm ơn (role=status) + nút «Gửi thêm một bé khác» đưa về form rỗng, ô đồng ý chưa tích", async () => {
    render(<FormLienHeV3 {...PROPS} />);
    dien({ con: "Nguyen Minh Khoa", sdt: "0905123456" });
    fireEvent.click(screen.getByRole("checkbox"));
    bamGui();
    await waitFor(() => expect(screen.getByText("Cảm ơn ba mẹ!")).toBeTruthy());
    expect(screen.getByRole("status")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Gửi thêm một bé khác" }));
    expect((screen.getByLabelText(NHAN.con) as HTMLInputElement).value).toBe("");
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
  });

  it("[PUB3-LH-FORM-02e] honeypot `website` có mặt, ẩn khỏi người dùng và khỏi trình đọc màn hình", () => {
    const { container } = render(<FormLienHeV3 {...PROPS} />);
    const ho = container.querySelector('input[name="website"]') as HTMLInputElement;
    expect(ho).toBeTruthy();
    expect(ho.getAttribute("tabindex")).toBe("-1");
    expect(ho.getAttribute("aria-hidden")).toBe("true");
  });

  it("[PUB3-LH-FORM-02f] «Thêm thông tin» mở/đóng panel (aria-expanded); panel luôn mount nên đóng lại không mất giá trị; lỗi trong panel tự mở panel", async () => {
    render(<FormLienHeV3 {...PROPS} />);
    const nut = screen.getByRole("button", { name: /Thêm thông tin để xếp lớp nhanh hơn/ });
    expect(nut.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(nut);
    expect(nut.getAttribute("aria-expanded")).toBe("true");
    dien({ ph: "Vo Van Cha" });
    fireEvent.click(nut);
    expect((screen.getByLabelText(NHAN.ph) as HTMLInputElement).value).toBe("Vo Van Cha");
    dien({ email: "khong-hop-le" });
    dien({ con: "Nguyen Minh Khoa", sdt: "0905123456" });
    fireEvent.click(screen.getByRole("checkbox"));
    bamGui();
    await waitFor(() => expect(screen.getByText("Email không hợp lệ.")).toBeTruthy());
    expect(screen.getByRole("button", { name: /Thêm thông tin để xếp lớp nhanh hơn/ }).getAttribute("aria-expanded")).toBe("true");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("[PUB3-LH-FORM-02g] `?free-trial=true`: tự trượt tới #dang-ky; CTA «học thử» trỏ chính trang này bị bắt click và trượt tới form (không thành nút chết)", async () => {
    window.history.pushState({}, "", "/lien-he?free-trial=true");
    const cuon = vi.fn();
    Element.prototype.scrollIntoView = cuon;
    render(<FormLienHeV3 {...PROPS} />);
    await waitFor(() => expect(cuon).toHaveBeenCalled());
    cuon.mockClear();
    const a = document.createElement("a");
    a.href = "/lien-he?free-trial=true";
    document.body.appendChild(a);
    fireEvent.click(a);
    expect(cuon).toHaveBeenCalledTimes(1);
    a.remove();
  });
});

describe("[PUB3-LH-FORM-03] QA #1342: đổi cơ sở, honeypot, aria, nhãn ô đồng ý, vùng chạm", () => {
  /** Chạy MỘT form (V2 hoặc V3), chọn cơ sở thứ `chiSo`, gửi, trả body. Nhãn ô khác nhau giữa hai bản nên truyền vào. */
  async function guiVoiCoSo(ve: "v2" | "v3", chiSo: number): Promise<Record<string, unknown>> {
    fetchMock.mockClear();
    const { unmount } = render(ve === "v2" ? <LienHeForm variant="page" /> : <FormLienHeV3 {...PROPS} />);
    fireEvent.change(screen.getByLabelText(/Họ và tên con/), { target: { value: "Nguyen Minh Khoa" } });
    fireEvent.change(screen.getByLabelText(ve === "v2" ? /ĐT di động phụ huynh/ : /Số di động phụ huynh/), { target: { value: "0905123456" } });
    fireEvent.change(screen.getByLabelText(ve === "v2" ? /Chọn cơ sở học/ : /Cơ sở muốn học/), { target: { value: CENTER_OPTIONS[chiSo] } });
    fireEvent.click(screen.getByRole("checkbox"));
    dongHo += 42_000;
    fireEvent.click(screen.getByRole("button", { name: ve === "v2" ? /ĐẶT BUỔI HỌC THỬ 1-1 MIỄN PHÍ/ : /Gửi đăng ký học thử/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body) as Record<string, unknown>;
    unmount();
    cleanup();
    dongHo = 1_700_000_000_000;
    return body;
  }

  it.each(CENTER_OPTIONS.map((o, i) => [o, i] as const))("[PUB3-LH-FORM-03a] đổi cơ sở «%s» ⇒ payload V3 == payload V2 (cùng centerCode, cùng dòng «Cơ sở: …»)", async (nhan, i) => {
    const v2 = await guiVoiCoSo("v2", i);
    const v3 = await guiVoiCoSo("v3", i);
    expect(v3).toEqual(v2);
    expect(v3.centerCode).toBe(CENTER_CODE_BY_LABEL.get(nhan));
    expect(String(v3.note)).toContain(`Cơ sở: ${nhan}`);
  });

  it("[PUB3-LH-FORM-03b] điền honeypot `website` ⇒ KHÔNG gọi API (kể cả khi mọi ô khác hợp lệ), và không báo thành công", async () => {
    const { container } = render(<FormLienHeV3 {...PROPS} />);
    dien({ con: "Nguyen Minh Khoa", sdt: "0905123456" });
    fireEvent.change(container.querySelector('input[name="website"]')!, { target: { value: "https://spam.example" } });
    fireEvent.click(screen.getByRole("checkbox"));
    bamGui();
    await new Promise((r) => setTimeout(r, 80));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByText("Cảm ơn ba mẹ!")).toBeNull();
  });

  it("[PUB3-LH-FORM-03c] aria-describedby của ô lỗi trỏ ĐÚNG phần tử lỗi (có chữ, role=alert) — tên, số điện thoại và ô đồng ý", async () => {
    render(<FormLienHeV3 {...PROPS} />);
    bamGui();
    await waitFor(() => expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(3));
    const o = { con: screen.getByLabelText(NHAN.con), sdt: screen.getByLabelText(NHAN.sdt), ok: screen.getByRole("checkbox") };
    for (const [ten, el] of Object.entries(o)) {
      const id = el.getAttribute("aria-describedby");
      expect(id, ten).toBeTruthy();
      const loi = document.getElementById(id!);
      expect(loi, ten).not.toBeNull();
      expect(loi!.getAttribute("role"), ten).toBe("alert");
      expect(loi!.textContent!.trim().length, ten).toBeGreaterThan(5);
    }
    // ô hợp lệ KHÔNG mang aria-describedby sai
    dien({ con: "Nguyen Minh Khoa" });
    bamGui();
    await waitFor(() => expect(screen.getByLabelText(NHAN.con).getAttribute("aria-describedby")).toBeNull());
  });

  it("[PUB3-LH-FORM-03d] liên kết «Chính sách bảo mật» KHÔNG nằm trong <label>; tên truy cập ô tích vẫn đủ nhãn BCT; bấm chữ nhãn vẫn tích được ô", () => {
    render(<FormLienHeV3 {...PROPS} />);
    const o = screen.getByRole("checkbox") as HTMLInputElement;
    const lk = screen.getAllByRole("link", { name: "Chính sách bảo mật" })[0]!;
    expect(lk.closest("label")).toBeNull();
    const ten = o
      .getAttribute("aria-labelledby")!
      .split(/\s+/)
      .map((id) => document.getElementById(id)!.textContent)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    expect(ten).toBe("Tôi đã đọc và đồng ý với Chính sách bảo mật của website");
    fireEvent.click(screen.getByText("của website"));
    expect(o.checked).toBe(true);
  });

  it("[PUB3-LH-FORM-03e] vùng chạm ≥ 24px (WCAG 2.5.8): liên kết kênh liên hệ, liên kết chính sách, ô tích", () => {
    const css = readFileSync(resolve(process.cwd(), "components/public/v3/sections/lien-he/pub3-lien-he.css"), "utf8");
    expect(css).toMatch(/\.pub-lh-kenh-lk \{[^}]*min-height: 24px/);
    expect(css).toMatch(/\.pub-lh-lk-vung \{[^}]*min-height: 24px/);
    expect(css).toMatch(/\.pub-lh-tich \{[^}]*width: 24px; height: 24px/);
  });
});

// [PUB3-LH-FORM-04] Hẹn giờ cuộn tới ô lỗi phải bị huỷ khi form Liên hệ V3 bị gỡ (cùng lỗi gốc #1443: callback chạy SAU khi jsdom bị huỷ ⇒ «document is not defined»
// = Unhandled Error làm ci-guong đỏ; ngoài test là chạm DOM của form đã gỡ). Chỉ giả setTimeout/clearTimeout.
describe("[PUB3-LH-FORM-04] hẹn giờ cuộn tới ô lỗi bị huỷ khi gỡ form", () => {
  afterEach(() => vi.useRealTimers());
  async function guiRong() {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const r = render(<FormLienHeV3 {...PROPS} />);
    await act(async () => {
      bamGui();
    });
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled(); // đã hẹn, chưa chạy
    return r;
  }

  it("[PUB3-LH-FORM-04a] đối chứng: KHÔNG gỡ ⇒ hẹn giờ chạy, cuộn tới ô lỗi đầu", async () => {
    await guiRong();
    act(() => vi.advanceTimersByTime(200));
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("[PUB3-LH-FORM-04b] gỡ form trước khi hẹn giờ chạy ⇒ callback KHÔNG chạy (không chạm document sau khi gỡ)", async () => {
    const r = await guiRong();
    const layId = vi.spyOn(document, "getElementById");
    r.unmount();
    vi.advanceTimersByTime(200);
    expect(vi.getTimerCount()).toBe(0);
    expect(layId).not.toHaveBeenCalled();
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    layId.mockRestore();
  });
});
