// @vitest-environment jsdom
/**
 * [PUB3-LP-V2] Bản CHỤP payload `/api/leads` của form V2 (`LienHeForm`) — viết và chạy xanh TRƯỚC khi tách phần dựng payload (N-5a).
 * Mỗi kịch bản dựng form thật, điền, bấm gửi và bắt `fetch` body; `GOLDEN` là JSON.parse(body) của bản chưa tách.
 * Dữ liệu 100% giả (tên/SĐT/URL tự đặt). Đồng hồ và Math.random bị đóng băng. Không log giá trị payload.
 * Sau khi tách, lưới này PHẢI vẫn xanh nguyên văn: V2 không đổi hành vi.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const attr = vi.hoisted(() => ({ gia: {} as Record<string, string | undefined> }));

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/link", () => ({
  default: (p: { href: string; children: React.ReactNode }) => <a href={p.href}>{p.children}</a>,
}));
vi.mock("@/lib/marketing/attribution", () => ({ readAttribution: () => attr.gia }));

import { LienHeForm } from "./lien-he-form";
import { GOLDEN_PAYLOAD_V2 } from "./lien-he-payload.v2.golden";

const fetchMock = vi.fn();
let dongHo = 1_700_000_000_000;
const COOKIE_TEN = ["_fbp", "_fbc"];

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
  bien: "page" | "home" | "popup";
  url?: string;
  nhap: Partial<Record<"con" | "sdt" | "ph" | "email" | "truong" | "lop", string>>;
  attr?: Record<string, string | undefined>;
  cookie?: Record<string, string>;
  referrer?: string;
};

const DAI = "p".repeat(600);
const KICH: Kich[] = [
  { ten: "toi-thieu", bien: "page", nhap: { con: "Nguyen Minh Khoa", sdt: "0905 123 456" } },
  { ten: "popup-hoc-thu", bien: "popup", nhap: { con: "Tran An", sdt: "0905123456" } },
  { ten: "home", bien: "home", nhap: { con: "Le Bao", sdt: "+84 905 123 456" } },
  {
    ten: "page-free-trial-subject-product",
    bien: "page",
    url: "/lien-he?free-trial=true&subject=tu-van-hoc-cu&product=robot-1",
    nhap: { con: "Pham Duy", sdt: "0905123456" },
  },
  {
    ten: "panel-day-du",
    bien: "page",
    nhap: { con: "  Vo Gia Han  ", sdt: "0905123456", ph: "  Vo Van Cha ", email: " cha.vo@example.com ", truong: "Truong Tieu hoc Mau", lop: "Lop 4" },
  },
  {
    ten: "utm-url-thang-cookie",
    bien: "page",
    url: "/lien-he?utm_source=url_src&utm_medium=url_med&fbclid=url_fb&ref=URLREF",
    nhap: { con: "Do Nam", sdt: "0905123456" },
    attr: { utmSource: "ck_src", utmMedium: "ck_med", utmCampaign: "ck_camp", utmTerm: "ck_term", utmContent: "ck_cont", fbclid: "ck_fb", gclid: "ck_g", ref: "COOKIEREF" },
  },
  {
    ten: "aff-url-khong-clk-bo-clk-cookie",
    bien: "page",
    url: `/lien-he?aff=${"a".repeat(55)}`,
    nhap: { con: "Ly Quan", sdt: "0905123456" },
    attr: { aff: "ck_aff", clk: "ck_clk" },
  },
  {
    ten: "aff-url-co-clk-cat-40",
    bien: "page",
    url: `/lien-he?aff=${"b".repeat(45)}&clk=${"c".repeat(45)}`,
    nhap: { con: "Ly Quan", sdt: "0905123456" },
  },
  { ten: "aff-cookie", bien: "page", nhap: { con: "Mai Linh", sdt: "0905123456" }, attr: { aff: "ck_aff", clk: "ck_clk" } },
  {
    ten: "fbp-fbc-referrer",
    bien: "page",
    nhap: { con: "Ha My", sdt: "0905123456" },
    cookie: { _fbp: "fb.1.111.222", _fbc: "fb.1.333.444" },
    referrer: "https://example.org/bai-viet",
  },
  { ten: "note-cat-500", bien: "page", url: `/lien-he?free-trial=true&product=${DAI}`, nhap: { con: "Cao Bang", sdt: "0905123456", truong: "T".repeat(100), lop: "L".repeat(100) } },
];

const NHAN = {
  con: /Họ và tên con/,
  sdt: /ĐT di động phụ huynh/,
  ph: /Họ tên phụ huynh/,
  email: /Email phụ huynh/,
  truong: /Trường con đang học/,
  lop: /Lớp con đang học/,
} as const;

/** Chạy một kịch bản, trả body đã JSON.parse. */
async function chay(k: Kich): Promise<Record<string, unknown>> {
  if (k.url) window.history.pushState({}, "", k.url);
  attr.gia = k.attr ?? {};
  for (const [t, v] of Object.entries(k.cookie ?? {})) document.cookie = `${t}=${v}; path=/`;
  if (k.referrer) Object.defineProperty(document, "referrer", { value: k.referrer, configurable: true });
  render(<LienHeForm variant={k.bien} />);
  for (const [o, v] of Object.entries(k.nhap) as [keyof typeof NHAN, string][]) fireEvent.change(screen.getByLabelText(NHAN[o]), { target: { value: v } });
  fireEvent.click(screen.getByRole("checkbox"));
  dongHo += 42_000;
  fireEvent.click(screen.getByRole("button", { name: /ĐẶT BUỔI HỌC THỬ 1-1 MIỄN PHÍ/ }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  const [url, init] = fetchMock.mock.calls[0] as [string, { method: string; headers: Record<string, string>; body: string }];
  expect(url).toBe("/api/leads");
  expect(init.method).toBe("POST");
  expect(init.headers).toEqual({ "Content-Type": "application/json" });
  return JSON.parse(init.body) as Record<string, unknown>;
}

/** Địa chỉ cơ sở đầu tiên (đọc từ lib/locations lúc chạy) không chép vào golden: thay bằng nhãn. */
const chuanHoa = (o: Record<string, unknown>): Record<string, unknown> => {
  const r = { ...o };
  if (typeof r.note === "string") r.note = r.note.replace(/Cơ sở: [^|]*?(?= \||$)/, "Cơ sở: <CO-SO>");
  return r;
};

const GOLDEN = GOLDEN_PAYLOAD_V2;

describe("[PUB3-LP-V2] payload /api/leads của form V2 (bản chụp trước khi tách N-5a)", () => {
  it.each(KICH.map((k) => [k.ten, k] as const))("[PUB3-LP-V2-a] %s: body khớp bản chụp", async (_ten, k) => {
    const body = chuanHoa(await chay(k));
    expect(body).toEqual(GOLDEN[k.ten]);
  });
});
