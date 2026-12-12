// @vitest-environment jsdom
/**
 * [PUB3-FH] Form «Đăng ký học thử» V3 chỉ ĐỔI GIAO DIỆN so với `LienHeForm` V2: cùng schema, cùng `dungPayloadLienHe`, cùng `POST /api/leads`, cùng ô đồng ý BCT.
 * Ca chính: với CÙNG đầu vào, body gửi đi của V3 == body của V2 (so JSON.parse), cho từng biến thể nguồn.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const attr = vi.hoisted(() => ({ gia: {} as Record<string, string | undefined> }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode }) => <a href={p.href}>{p.children}</a> }));
vi.mock("@/lib/marketing/attribution", () => ({ readAttribution: () => attr.gia }));

import { LienHeForm } from "@/components/public/lien-he-form";
import { GOLDEN_PAYLOAD_V2 } from "@/components/public/lien-he-payload.v2.golden";
import { FormHocThu } from "./form-hoc-thu";

const fetchMock = vi.fn();
let dongHo = 1_700_000_000_000;
const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const boChuThich = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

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
  for (const t of ["_fbp", "_fbc"]) document.cookie = `${t}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
});

type Kich = { ten: string; bien: "home" | "popup"; url?: string; nhap: Partial<Record<"con" | "sdt" | "ph" | "email" | "truong" | "lop", string>>; attr?: Record<string, string | undefined>; cookie?: Record<string, string> };
const KICH: Kich[] = [
  { ten: "home-toi-thieu", bien: "home", nhap: { con: "Le Bao", sdt: "+84 905 123 456" } },
  { ten: "popup", bien: "popup", nhap: { con: "Tran An", sdt: "0905123456" } },
  { ten: "home-panel-day-du", bien: "home", nhap: { con: "  Vo Gia Han  ", sdt: "0905123456", ph: "  Vo Van Cha ", email: " cha.vo@example.com ", truong: "Truong Tieu hoc Mau", lop: "Lop 4" } },
  { ten: "popup-utm-ref-aff", bien: "popup", url: "/?utm_source=url_src&fbclid=url_fb&ref=URLREF&aff=AFFX&clk=CLKX", nhap: { con: "Do Nam", sdt: "0905123456" }, attr: { utmSource: "ck_src", utmMedium: "ck_med", ref: "COOKIEREF" } },
  { ten: "home-fbp-fbc", bien: "home", nhap: { con: "Ha My", sdt: "0905123456" }, cookie: { _fbp: "fb.1.111.222", _fbc: "fb.1.333.444" } },
];

const NHAN = { con: /Họ và tên con/, sdt: /(Số|ĐT) di động phụ huynh/, ph: /Họ tên phụ huynh/, email: /Email phụ huynh/, truong: /Trường con đang học/, lop: /Lớp con đang học/ } as const;

async function chay(k: Kich, phien: "v2" | "v3"): Promise<Record<string, unknown>> {
  cleanup();
  fetchMock.mockClear();
  dongHo = 1_700_000_000_000;
  if (k.url) window.history.pushState({}, "", k.url);
  attr.gia = k.attr ?? {};
  for (const [t, v] of Object.entries(k.cookie ?? {})) document.cookie = `${t}=${v}; path=/`;
  render(phien === "v2" ? <LienHeForm variant={k.bien} /> : <FormHocThu bien={k.bien} formId="f" hai coThem />);
  for (const [o, v] of Object.entries(k.nhap) as [keyof typeof NHAN, string][]) fireEvent.change(screen.getByLabelText(NHAN[o]), { target: { value: v } });
  fireEvent.click(screen.getByRole("checkbox"));
  dongHo += 42_000;
  fireEvent.click(screen.getByRole("button", { name: phien === "v2" ? /ĐẶT BUỔI HỌC THỬ|Đang gửi/i : /Gửi đăng ký/ }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  const [url, init] = fetchMock.mock.calls[0] as [string, { method: string; headers: Record<string, string>; body: string }];
  expect(url).toBe("/api/leads");
  expect(init.method).toBe("POST");
  expect(init.headers["Content-Type"]).toBe("application/json");
  return JSON.parse(init.body) as Record<string, unknown>;
}

describe("[PUB3-FH-01] payload V3 == payload V2 trên cùng đầu vào", () => {
  it.each(KICH)("[PUB3-FH-01] $ten", async (k) => {
    const v2 = await chay(k, "v2");
    const v3 = await chay(k, "v3");
    expect(v3).toEqual(v2);
    expect(Object.keys(v3).sort()).toEqual(Object.keys(v2).sort()); // không thêm / bớt khoá nào
    expect(v3.source).toBe("lien-he");
    expect(v3.dongYChinhSachBaoMat).toBe(true);
  });

  // GOLDEN ĐỘC LẬP: bản CHỤP body V2 viết TRƯỚC khi tách `dungPayloadLienHe` (`lien-he-payload.v2.golden.ts`, dữ liệu cố định) — không phụ thuộc builder hiện hành.
  // So hai form cùng builder (ca trên) không bắt được lỗi nằm ở chính builder; ca này bắt.
  const chuanHoa = (b: Record<string, unknown>) => ({ ...b, note: typeof b.note === "string" ? b.note.replace(/Cơ sở: [^|]*?(?= \||$)/, "Cơ sở: <CO-SO>") : b.note });
  it.each([
    ["popup", "popup-hoc-thu"],
    ["home-toi-thieu", "home"],
  ] as const)("[PUB3-FH-01g] %s: body V3 == GOLDEN V2 đã chụp (%s)", async (ten, khoaGolden) => {
    const k = KICH.find((x) => x.ten === ten)!;
    const v3 = chuanHoa(await chay(k, "v3"));
    expect(v3).toEqual(GOLDEN_PAYLOAD_V2[khoaGolden]);
  });

  it("[PUB3-FH-02] `quanTam` chỉ đi vào dòng «Quan tâm» của ghi chú (cơ chế sẵn có), không thêm khoá payload", async () => {
    render(<FormHocThu bien="popup" formId="p" quanTam="Lắp thử: Khủng long (Alpha Set)" />);
    fireEvent.change(screen.getByLabelText(NHAN.con), { target: { value: "Pham Duy" } });
    fireEvent.change(screen.getByLabelText(NHAN.sdt), { target: { value: "0905123456" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Gửi đăng ký/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body) as Record<string, unknown>;
    expect(String(body.note)).toContain("Quan tâm: Lắp thử: Khủng long (Alpha Set)");
    const v2 = await chay({ ten: "x", bien: "popup", nhap: { con: "Pham Duy", sdt: "0905123456" } }, "v2");
    expect(Object.keys(body).sort()).toEqual(Object.keys(v2).sort());
  });
});

describe("[PUB3-FH-03] kiểm, ô đồng ý, chống bot", () => {
  it("[PUB3-FH-03a] bấm gửi trống ⇒ KHÔNG gọi API; hiện lỗi từng ô (aria-invalid + câu cụ thể) và lỗi ô đồng ý chính sách", async () => {
    render(<FormHocThu bien="home" formId="f" hai />);
    fireEvent.click(screen.getByRole("button", { name: /Gửi đăng ký/ }));
    expect(await screen.findByText("Vui lòng nhập họ và tên con.")).toBeTruthy();
    expect(screen.getByText("Vui lòng đọc và đồng ý với Chính sách bảo mật.")).toBeTruthy();
    expect(screen.getByLabelText(NHAN.con).getAttribute("aria-invalid")).toBe("true");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("[PUB3-FH-03b] ô đồng ý đúng nhãn BCT: «Tôi đã đọc và đồng ý với Chính sách bảo mật của website», link CHỈ bọc ba chữ «Chính sách bảo mật», mặc định CHƯA tích", () => {
    render(<FormHocThu bien="home" formId="f" />);
    const o = screen.getByRole("checkbox") as HTMLInputElement;
    expect(o.checked).toBe(false);
    const lk = screen.getByRole("link", { name: "Chính sách bảo mật" });
    expect(lk.getAttribute("href")).toBe("/chinh-sach-bao-mat");
    expect(o.closest("label")!.textContent).toBe("Tôi đã đọc và đồng ý với Chính sách bảo mật của website");
  });

  it("[PUB3-FH-03c] honeypot `website` có mặt và ẩn; điền honeypot ⇒ server nhận `website` khác rỗng (bot), người thật gửi ''", async () => {
    const { container } = render(<FormHocThu bien="home" formId="f" />);
    const h = container.querySelector<HTMLInputElement>('input[name="website"]')!;
    expect(h.style.display).toBe("none");
    expect(h.tabIndex).toBe(-1);
    fireEvent.change(screen.getByLabelText(NHAN.con), { target: { value: "Cao Bang" } });
    fireEvent.change(screen.getByLabelText(NHAN.sdt), { target: { value: "0905123456" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Gửi đăng ký/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body).website).toBe("");
  });

  it("[PUB3-FH-03d] gửi thất bại ⇒ giữ nguyên dữ liệu, hiện toast lỗi, KHÔNG báo thành công", async () => {
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({ ok: false, error: "Hệ thống bận" }) });
    const { toast } = await import("sonner");
    render(<FormHocThu bien="home" formId="f" />);
    fireEvent.change(screen.getByLabelText(NHAN.con), { target: { value: "Cao Bang" } });
    fireEvent.change(screen.getByLabelText(NHAN.sdt), { target: { value: "0905123456" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Gửi đăng ký/ }));
    // Chuỗi `error` lạ từ máy chủ ⇒ câu chung (không in nguyên chữ nội bộ).
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Gửi thất bại", { description: expect.stringMatching(/^Hệ thống tạm thời chưa nhận được thông tin/) }));
    expect((screen.getByLabelText(NHAN.con) as HTMLInputElement).value).toBe("Cao Bang");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it.each([["Failed to fetch"], ["Load failed"]])("[PUB3-FH-03g] fetch bị từ chối (%s) ⇒ toast câu kết nối, KHÔNG lộ chữ lỗi gốc; giữ dữ liệu; đúng 1 POST", async (chu) => {
    fetchMock.mockRejectedValue(new TypeError(chu));
    const { toast } = await import("sonner");
    vi.mocked(toast.error).mockClear();
    render(<FormHocThu bien="home" formId="f" />);
    fireEvent.change(screen.getByLabelText(NHAN.con), { target: { value: "Cao Bang" } });
    fireEvent.change(screen.getByLabelText(NHAN.sdt), { target: { value: "0905123456" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Gửi đăng ký/ }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    const [tieuDe, tuyChon] = vi.mocked(toast.error).mock.calls[0] as [string, { description: string }];
    expect(`${tieuDe} ${tuyChon.description}`).not.toContain(chu);
    expect(tuyChon.description).toMatch(/kết nối mạng bị gián đoạn/);
    expect((screen.getByLabelText(NHAN.con) as HTMLInputElement).value).toBe("Cao Bang");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("[PUB3-FH-03e] panel «Thêm trường, lớp» mở bằng nút, luôn mount (đóng không mất giá trị), tự mở khi lỗi nằm trong panel", async () => {
    render(<FormHocThu bien="home" formId="f" coThem />);
    const mo = screen.getByRole("button", { name: /Thêm trường, lớp của con/ });
    expect(mo.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(mo);
    fireEvent.change(screen.getByLabelText(NHAN.email), { target: { value: "khong-hop-le" } });
    fireEvent.click(screen.getByRole("button", { name: "Thu gọn" }));
    expect((screen.getByLabelText(NHAN.email, { selector: "input" }) as HTMLInputElement).value).toBe("khong-hop-le");
    fireEvent.change(screen.getByLabelText(NHAN.con), { target: { value: "Cao Bang" } });
    fireEvent.change(screen.getByLabelText(NHAN.sdt), { target: { value: "0905123456" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Gửi đăng ký/ }));
    expect(await screen.findByText("Email không hợp lệ.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("[PUB3-FH-03f] gõ liên tục KHÔNG mất tiêu điểm (ô không bị dựng lại giữa các lần render)", () => {
    render(<FormHocThu bien="home" formId="f" />);
    const o = screen.getByLabelText(NHAN.con) as HTMLInputElement;
    o.focus();
    fireEvent.change(o, { target: { value: "N" } });
    fireEvent.change(o, { target: { value: "Ng" } });
    expect(screen.getByLabelText(NHAN.con)).toBe(o);
    expect(document.activeElement).toBe(o);
  });
});

describe("[PUB3-FH-04] ranh giới mã nguồn của form V3 (cùng luật [ATT-W1] của form V2)", () => {
  const form = boChuThich(doc("components/public/v3/ui/form-hoc-thu.tsx"));
  const dem = (re: RegExp) => (form.match(re) ?? []).length;

  it("[PUB3-FH-04a] gọi `dungPayloadLienHe` đúng MỘT lần, attribution từ readAttribution(), KHÔNG tự đặt/ghi đè `ref`, không sửa payload sau builder", () => {
    expect(dem(/dungPayloadLienHe\(/g)).toBe(1);
    expect(dem(/attribution:\s*readAttribution\(\)/g)).toBe(1);
    expect(dem(/\bref\s*:/g)).toBe(0);
    expect(dem(/get\(\s*['"]ref['"]\s*\)/g)).toBe(0);
    expect(dem(/\bpayload\s*(\.|\[)/g)).toBe(0);
    expect(dem(/\bpayload\s*=/g)).toBe(1);
    expect(dem(/Object\.assign\(\s*payload/g)).toBe(0);
    expect(dem(/\.\.\.\s*payload/g)).toBe(0);
  });

  it("[PUB3-FH-04b] chỉ POST /api/leads; không log PII; dùng đúng schema + ô đồng ý của V2 (không schema riêng)", () => {
    expect(dem(/fetch\(\s*["']\/api\/leads["']/g)).toBe(1);
    expect(dem(/fetch\(/g)).toBe(1);
    expect(dem(/console\./g)).toBe(0);
    expect(form).toContain("zodResolver(contactSchema)");
    expect(form).toContain("OTichChinhSach");
    expect(form).not.toMatch(/z\.object|z\.string|leadCreateSchema/);
    expect(form).not.toMatch(/process\.env|@\/lib\/flags|@\/lib\/db/);
  });
});

// [PUB3-FH-05] Hẹn giờ cuộn tới ô lỗi phải bị huỷ khi form bị gỡ. Sự cố 06/12 (#1438, mirror run 47575890548): callback chạy SAU khi jsdom bị huỷ
// ⇒ «ReferenceError: document is not defined» = Unhandled Error làm ci-guong đỏ dù mọi ca test xanh. Chỉ giả setTimeout/clearTimeout (Date.now đã bị spy).
describe("[PUB3-FH-05] hẹn giờ cuộn tới ô lỗi bị huỷ khi gỡ form", () => {
  async function guiLoiTrongPanel() {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const r = render(<FormHocThu bien="home" formId="f" coThem />);
    fireEvent.click(screen.getByRole("button", { name: /Thêm trường, lớp của con/ }));
    fireEvent.change(screen.getByLabelText(NHAN.email), { target: { value: "khong-hop-le" } });
    fireEvent.change(screen.getByLabelText(NHAN.con), { target: { value: "Cao Bang" } });
    fireEvent.change(screen.getByLabelText(NHAN.sdt), { target: { value: "0905123456" } });
    fireEvent.click(screen.getByRole("checkbox"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Gửi đăng ký/ }));
    });
    expect(screen.getByText("Email không hợp lệ.")).toBeTruthy(); // lỗi trong panel ⇒ hẹn 80 ms
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    return r;
  }
  afterEach(() => vi.useRealTimers());

  it("[PUB3-FH-05a] đối chứng: KHÔNG gỡ ⇒ sau 80 ms cuộn tới ô lỗi", async () => {
    await guiLoiTrongPanel();
    act(() => vi.advanceTimersByTime(200));
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("[PUB3-FH-05b] gỡ form trước khi hẹn giờ chạy ⇒ callback KHÔNG chạy (không chạm document sau khi gỡ)", async () => {
    const r = await guiLoiTrongPanel();
    const layId = vi.spyOn(document, "getElementById");
    r.unmount();
    vi.advanceTimersByTime(200);
    expect(vi.getTimerCount()).toBe(0);
    expect(layId).not.toHaveBeenCalled();
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });
});
