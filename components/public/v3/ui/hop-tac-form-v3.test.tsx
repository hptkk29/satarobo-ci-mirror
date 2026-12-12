// @vitest-environment jsdom
/**
 * [PUB3-HT-FORM] Form «Nhận hồ sơ hợp tác» (/nhuong-quyen): bấm gửi thật, bắt body `fetch`, so với HỢP ĐỒNG `leadCreateSchema` (không đổi) và biến thể NGƯỜI LỚN của `dungPayloadLienHe`.
 * Dữ liệu 100% giả. Đồng hồ/Math.random đóng băng. Không log PII.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const attr = vi.hoisted(() => ({ gia: {} as Record<string, string | undefined> }));
vi.mock("@/lib/marketing/attribution", () => ({ readAttribution: () => attr.gia }));

import { leadCreateSchema } from "@/lib/validators/lead";
import { FormHopTacV3 } from "./hop-tac-form-v3";

const fetchMock = vi.fn();
let dongHo = 1_700_000_000_000;
const PROPS = { bien: "nhuong-quyen" as const, thanhCong: { tieuDe: "Xong TEST", moTa: "Se lien he TEST" } };
const NHAN = { ten: /Họ và tên/, sdt: /Số di động/, tinh: /Tỉnh\/thành quan tâm/ };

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
});

const dien = (o: { ten?: string; sdt?: string; tinh?: string }) => {
  if (o.ten !== undefined) fireEvent.change(screen.getByLabelText(NHAN.ten), { target: { value: o.ten } });
  if (o.sdt !== undefined) fireEvent.change(screen.getByLabelText(NHAN.sdt), { target: { value: o.sdt } });
  if (o.tinh !== undefined) fireEvent.change(screen.getByLabelText(NHAN.tinh), { target: { value: o.tinh } });
};
const bamGui = () => fireEvent.click(screen.getByRole("button", { name: /Gửi đăng ký/ }));
const body = () => JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body) as Record<string, unknown>;

describe("[PUB3-HT-FORM-01] payload gửi đi", () => {
  it("[PUB3-HT-FORM-01a] gửi hợp lệ ⇒ POST /api/leads; qua leadCreateSchema; nguồn riêng `nhuong-quyen`; người gửi = parentName; KHÔNG tên con/cơ sở; consentMarketing=false; đồng ý chính sách=true; SĐT chuẩn hoá; ghi chú có trang + tỉnh", async () => {
    render(<FormHopTacV3 {...PROPS} />);
    dien({ ten: "  Tran Van Dau ", sdt: "0905 123 456", tinh: "Đà Nẵng" });
    fireEvent.click(screen.getByRole("checkbox"));
    dongHo += 30_000;
    bamGui();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, { method: string; headers: Record<string, string> }];
    expect(url).toBe("/api/leads");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    const b = body();
    expect(leadCreateSchema.safeParse(b).success).toBe(true);
    expect(b).toMatchObject({ source: "nhuong-quyen", parentName: "Tran Van Dau", phone: "84905123456", consentMarketing: false, dongYChinhSachBaoMat: true, website: "", timeOnPage: 30 });
    expect(b).not.toHaveProperty("childName");
    expect(b).not.toHaveProperty("centerCode");
    expect(String(b.note)).toBe("Trang: Nhượng quyền | Tỉnh/TP quan tâm: Đà Nẵng");
    expect(String(b.eventId)).toMatch(/^hp-/);
  });

  it("[PUB3-HT-FORM-01b] tỉnh/thành KHÔNG bắt buộc: để trống vẫn gửi, ghi chú không có dòng tỉnh; attribution (aff/utm/ref/fbp) đi theo như form học thử", async () => {
    window.history.pushState({}, "", "/nhuong-quyen?utm_source=fb&aff=tok1&clk=c1");
    attr.gia = { ref: "REFX" };
    document.cookie = "_fbp=fb.1.2.3; path=/";
    render(<FormHopTacV3 {...PROPS} />);
    dien({ ten: "Le Thi Bich", sdt: "0905123456" });
    fireEvent.click(screen.getByRole("checkbox"));
    bamGui();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const b = body();
    expect(b).toMatchObject({ utmSource: "fb", aff: "tok1", clk: "c1", ref: "REFX", fbp: "fb.1.2.3" });
    expect(String(b.note)).toBe("Trang: Nhượng quyền");
    document.cookie = "_fbp=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });
});

describe("[PUB3-HT-FORM-02] kiểm dữ liệu, chống bot, trợ năng, lỗi, thành công", () => {
  it("[PUB3-HT-FORM-02a] để trống ⇒ KHÔNG gọi API; lỗi cụ thể dưới ô (role=alert) cho tên, SĐT, ô đồng ý; aria-describedby trỏ ĐÚNG phần tử lỗi", async () => {
    render(<FormHopTacV3 {...PROPS} />);
    bamGui();
    await waitFor(() => expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(3));
    expect(fetchMock).not.toHaveBeenCalled();
    for (const el of [screen.getByLabelText(NHAN.ten), screen.getByLabelText(NHAN.sdt), screen.getByRole("checkbox")]) {
      const id = el.getAttribute("aria-describedby");
      expect(id).toBeTruthy();
      const loi = document.getElementById(id!);
      expect(loi?.getAttribute("role")).toBe("alert");
      expect(loi!.textContent!.trim().length).toBeGreaterThan(5);
      expect(el.getAttribute("aria-invalid")).toBe("true");
    }
  });

  it("[PUB3-HT-FORM-02b] honeypot `website` điền ⇒ KHÔNG gọi API dù mọi ô khác hợp lệ; không báo thành công", async () => {
    const { container } = render(<FormHopTacV3 {...PROPS} />);
    dien({ ten: "Tran Van Dau", sdt: "0905123456" });
    fireEvent.change(container.querySelector('input[name="website"]')!, { target: { value: "https://spam.example" } });
    fireEvent.click(screen.getByRole("checkbox"));
    bamGui();
    await new Promise((r) => setTimeout(r, 80));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByText("Xong TEST")).toBeNull();
    const ho = container.querySelector('input[name="website"]') as HTMLInputElement;
    expect(ho.getAttribute("tabindex")).toBe("-1");
    expect(ho.getAttribute("aria-hidden")).toBe("true");
  });

  it("[PUB3-HT-FORM-02c] ô đồng ý CHƯA tích mặc định; nhãn nguyên văn BCT; liên kết «Chính sách bảo mật» NGOÀI <label>, mở tab mới; tên truy cập đủ; bấm chữ nhãn vẫn tích", () => {
    render(<FormHopTacV3 {...PROPS} />);
    const o = screen.getByRole("checkbox") as HTMLInputElement;
    expect(o.checked).toBe(false);
    const lk = screen.getAllByRole("link", { name: "Chính sách bảo mật" })[0]!;
    expect(lk.closest("label")).toBeNull();
    expect(lk.getAttribute("target")).toBe("_blank");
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

  it("[PUB3-HT-FORM-02d] máy chủ từ chối ⇒ lỗi hiện TRONG form (role=alert), giữ dữ liệu đã nhập, không báo thành công", async () => {
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({ ok: false, error: "Quá nhiều yêu cầu" }) });
    render(<FormHopTacV3 {...PROPS} />);
    dien({ ten: "Tran Van Dau", sdt: "0905123456" });
    fireEvent.click(screen.getByRole("checkbox"));
    bamGui();
    // Chuỗi `error` lạ từ máy chủ ⇒ câu chung, không in nguyên chữ nội bộ.
    await waitFor(() => expect(screen.getByText(/Hệ thống tạm thời chưa nhận được thông tin/)).toBeTruthy());
    expect(screen.queryByText(/Quá nhiều yêu cầu/)).toBeNull();
    expect((screen.getByLabelText(NHAN.ten) as HTMLInputElement).value).toBe("Tran Van Dau");
    expect(screen.queryByText("Xong TEST")).toBeNull();
  });

  // QA TEST 06/12: lỗi mạng từng hiện NGUYÊN chữ trình duyệt («Failed to fetch»). Chữ mỗi trình duyệt một kiểu ⇒ thử hai chữ khác nhau + thân 502 HTML.
  it.each([
    ["Chrome", () => Promise.reject(new TypeError("Failed to fetch")), /kết nối mạng bị gián đoạn/],
    ["Safari", () => Promise.reject(new TypeError("Load failed")), /kết nối mạng bị gián đoạn/],
    ["502 HTML", () => Promise.resolve({ ok: false, json: async () => { throw new SyntaxError("Unexpected token '<'"); } }), /Hệ thống tạm thời chưa nhận được/],
  ])("[PUB3-HT-FORM-02g] lỗi gửi (%s) ⇒ câu dễ hiểu, KHÔNG lộ chữ lỗi gốc; giữ dữ liệu; nút gửi bật lại; đúng 1 POST", async (_ten, loi, cau) => {
    fetchMock.mockImplementation(loi);
    render(<FormHopTacV3 {...PROPS} />);
    dien({ ten: "Tran Van Dau", sdt: "0905123456" });
    fireEvent.click(screen.getByRole("checkbox"));
    bamGui();
    await waitFor(() => expect(screen.getByRole("alert").textContent ?? "").toMatch(cau));
    const chu = document.body.textContent ?? "";
    expect(chu).not.toMatch(/Failed to fetch|Load failed|Unexpected token|Lỗi hệ thống/);
    expect((screen.getByLabelText(NHAN.ten) as HTMLInputElement).value).toBe("Tran Van Dau");
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByText("Xong TEST")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await waitFor(() => expect((screen.getByRole("button", { name: /Gửi đăng ký/ }) as HTMLButtonElement).disabled).toBe(false));
  });

  it("[PUB3-HT-FORM-02e] gửi xong ⇒ lời cảm ơn (chữ từ props = từ Admin), role=status; «Gửi thêm» đưa về form rỗng, ô đồng ý chưa tích", async () => {
    render(<FormHopTacV3 {...PROPS} />);
    dien({ ten: "Tran Van Dau", sdt: "0905123456" });
    fireEvent.click(screen.getByRole("checkbox"));
    bamGui();
    await waitFor(() => expect(screen.getByText("Xong TEST")).toBeTruthy());
    expect(screen.getByRole("status")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Gửi thêm một đăng ký" }));
    expect((screen.getByLabelText(NHAN.ten) as HTMLInputElement).value).toBe("");
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
  });

  it("[PUB3-HT-FORM-02f] vùng chạm ≥ 24px: ô tích 24px, liên kết chính sách; form chỉ dùng hàm dựng payload dùng chung (không tự dựng khoá hợp đồng)", () => {
    const css = readFileSync(resolve(process.cwd(), "components/public/v3/sections/nhuong-quyen/pub3-nhuong-quyen.css"), "utf8");
    expect(css).toMatch(/\.pub-nq-tich \{[^}]*width: 24px; height: 24px/);
    expect(css).toMatch(/\.pub-nq-lk \{[^}]*min-height: 24px/);
    const f = readFileSync(resolve(process.cwd(), "components/public/v3/ui/hop-tac-form-v3.tsx"), "utf8");
    expect(f).toContain("dungPayloadLienHe(");
    expect(f).toContain('fetch("/api/leads"');
    expect(f).not.toMatch(/parentName|childName|consentMarketing|source:/);
  });
});

// [PUB3-HT-FORM-03] Hẹn giờ cuộn tới ô lỗi phải bị huỷ khi form Hợp tác V3 bị gỡ (cùng lỗi gốc #1443: callback chạy SAU khi jsdom bị huỷ ⇒ «document is not defined»
// = Unhandled Error làm ci-guong đỏ; ngoài test là chạm DOM của form đã gỡ). Chỉ giả setTimeout/clearTimeout.
describe("[PUB3-HT-FORM-03] hẹn giờ cuộn tới ô lỗi bị huỷ khi gỡ form", () => {
  afterEach(() => vi.useRealTimers());
  async function guiRong() {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const r = render(<FormHopTacV3 {...PROPS} />);
    await act(async () => {
      bamGui();
    });
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled(); // đã hẹn, chưa chạy
    return r;
  }

  it("[PUB3-HT-FORM-03a] đối chứng: KHÔNG gỡ ⇒ hẹn giờ chạy, cuộn tới ô lỗi đầu", async () => {
    await guiRong();
    act(() => vi.advanceTimersByTime(200));
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("[PUB3-HT-FORM-03b] gỡ form trước khi hẹn giờ chạy ⇒ callback KHÔNG chạy (không chạm document sau khi gỡ)", async () => {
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
