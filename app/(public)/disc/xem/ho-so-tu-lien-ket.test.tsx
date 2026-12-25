// @vitest-environment jsdom
/**
 * [DISC-XEM-FR-*] Vỏ client của liên kết hồ sơ `/disc/xem#<token>`: token CHỈ từ fragment, gửi ở THÂN POST, rồi xoá fragment khỏi thanh địa chỉ.
 * `fetch` giả; hồ sơ dựng bằng bộ dựng thật (KetQuaV2 thật). Dữ liệu GIẢ.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { dungKetQuaCongKhaiTuBai } from "@/lib/disc/tai-bao-cao-ho-so";
import { quenTokenXem } from "@/lib/disc/xem-token-som";
import { HoSoTuLienKet } from "./ho-so-tu-lien-ket";

const TOKEN = "v2.sub1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const diem = (D: number, I: number, S: number, C: number) => ({ D, I, S, C });
const nguoi = (role: "PARENT" | "STUDENT", d: ReturnType<typeof diem>, grade: string | null) => ({ role, fullName: null as string | null, birthYear: null as number | null, grade, observedByAdult: false, result: { diem: d, maBoDe: role === "PARENT" ? "PH" : "MN", phienBanBoDe: "g1" } });
const KET_QUA = dungKetQuaCongKhaiTuBai({ createdAt: new Date("2026-12-02T03:00:00Z"), subjects: [nguoi("PARENT", diem(70, 40, 30, 20), null), nguoi("STUDENT", diem(30, 80, 50, 40), "MN")] })!;

const traLoi = (status: number, body: unknown) => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response;

let fetchMock: ReturnType<typeof vi.fn>;
let replaceState: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => traLoi(200, { ok: true, ketQua: KET_QUA }));
  vi.stubGlobal("fetch", fetchMock);
  window.history.replaceState(null, "", `/disc/xem#${TOKEN}`);
  replaceState = vi.spyOn(window.history, "replaceState");
});
afterEach(() => {
  cleanup();
  quenTokenXem();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

describe("[DISC-XEM-FR-01] token từ FRAGMENT → THÂN POST → xoá fragment", () => {
  it("đọc `location.hash`, POST /api/disc/xem với token ở THÂN; URL gọi KHÔNG chứa token; tuỳ chọn no-store + no-referrer", async () => {
    render(<HoSoTuLienKet />);
    await screen.findByTestId("disc-v2-ket-qua");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/disc/xem");
    expect(url).not.toContain(TOKEN);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ token: TOKEN });
    expect(init.cache).toBe("no-store");
    expect(init.referrerPolicy).toBe("no-referrer");
    expect(JSON.stringify(init.headers)).not.toContain(TOKEN);
  });
  it("mở thành công ⇒ vẽ hồ sơ thật, KHÔNG nút in (P0 02/12); fragment BỊ XOÁ khỏi thanh địa chỉ (còn đúng đường dẫn)", async () => {
    render(<HoSoTuLienKet />);
    await screen.findByTestId("disc-v2-ket-qua");
    expect(screen.queryByTestId("disc-ho-so-in")).toBeNull();
    expect(window.location.hash).toBe("");
    expect(window.location.pathname).toBe("/disc/xem");
    expect(replaceState).toHaveBeenCalled();
    expect(document.body.innerHTML).not.toContain(TOKEN);
  });
  it("token KHÔNG được lưu ở storage/cookie", async () => {
    render(<HoSoTuLienKet />);
    await screen.findByTestId("disc-v2-ket-qua");
    for (const kho of [window.localStorage, window.sessionStorage]) expect(JSON.stringify({ ...kho })).not.toContain(TOKEN);
    expect(document.cookie).not.toContain(TOKEN);
  });
});

describe("[DISC-XEM-FR-02] fragment thiếu/hỏng ⇒ không gọi mạng", () => {
  it.each([[""], ["#"], ["#ngan"], ["#v2.a b.c"], [`#${"x".repeat(300)}`], ["#<script>alert(1)</script>"]])("hash %j ⇒ trang «liên kết không dùng được», KHÔNG fetch", async (hash) => {
    window.history.replaceState(null, "", `/disc/xem${hash}`);
    render(<HoSoTuLienKet />);
    expect((await screen.findByTestId("disc-ho-so-thong-bao")).textContent).toMatch(/Liên kết này không dùng được/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("đường dẫn cũ kiểu `?token=`/`?t=` KHÔNG được đọc", async () => {
    window.history.replaceState(null, "", `/disc/xem?token=${TOKEN}&t=${TOKEN}`);
    render(<HoSoTuLienKet />);
    await screen.findByTestId("disc-ho-so-thong-bao");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("[DISC-XEM-FR-03] phản hồi dứt khoát xoá fragment; lỗi tạm thời GIỮ để thử lại", () => {
  it("404 (sai/hết hạn) ⇒ trang thông báo + cách xin lại, fragment bị xoá, KHÔNG nút «Thử lại»", async () => {
    fetchMock.mockResolvedValue(traLoi(404, { ok: false, loi: "LIEN_KET_KHONG_DUNG_DUOC" }));
    render(<HoSoTuLienKet />);
    const nd = (await screen.findByTestId("disc-ho-so-thong-bao")).textContent!;
    expect(nd).toMatch(/Liên kết này không dùng được/);
    expect(nd).toMatch(/Gửi hồ sơ cho tôi/);
    expect(nd).not.toMatch(/không tồn tại|sai token|đã dùng/i);
    expect(screen.queryByTestId("disc-ho-so-thu-lai")).toBeNull();
    expect(window.location.hash).toBe("");
  });
  it("lỗi MẠNG ⇒ token KHÔNG còn trên URL (đã xoá ngay), giữ trong BIẾN; «Thử lại» gửi lại ĐÚNG token đó và mở được hồ sơ", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("mạng đứt"));
    render(<HoSoTuLienKet />);
    await screen.findByTestId("disc-ho-so-thu-lai");
    expect(window.location.hash).toBe("");
    expect(window.location.href).not.toContain(TOKEN);
    fireEvent.click(screen.getByTestId("disc-ho-so-thu-lai"));
    await screen.findByTestId("disc-v2-ket-qua");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse((fetchMock.mock.calls[1]![1] as RequestInit).body as string)).toEqual({ token: TOKEN });
    expect(window.location.href).not.toContain(TOKEN);
  });
  it("429 / 503 ⇒ URL sạch + «Thử lại» (token giữ trong biến, KHÔNG giữ trong URL)", async () => {
    fetchMock.mockResolvedValueOnce(traLoi(429, { ok: false, loi: "QUA_NHIEU_YEU_CAU" }));
    render(<HoSoTuLienKet />);
    await screen.findByTestId("disc-ho-so-thu-lai");
    expect(window.location.hash).toBe("");
    fireEvent.click(screen.getByTestId("disc-ho-so-thu-lai"));
    await screen.findByTestId("disc-v2-ket-qua");
    cleanup();
    quenTokenXem();
    window.history.replaceState(null, "", `/disc/xem#${TOKEN}`);
    fetchMock.mockResolvedValueOnce(traLoi(503, { ok: false, loi: "CHUA_DUNG_DUOC" }));
    render(<HoSoTuLienKet />);
    await waitFor(() => expect(screen.getByTestId("disc-ho-so-thong-bao").textContent).toMatch(/chưa mở được/));
    expect(screen.getByTestId("disc-ho-so-thu-lai")).toBeTruthy();
    expect(window.location.href).not.toContain(TOKEN);
  });
  it("token đã được cất SỚM (instrumentation) và URL đã sạch từ trước ⇒ vẫn mở được hồ sơ", async () => {
    const { giuTokenXemSom } = await import("@/lib/disc/xem-token-som");
    giuTokenXemSom(); // như `instrumentation-client.ts` làm trước Sentry.init
    expect(window.location.hash).toBe("");
    render(<HoSoTuLienKet />);
    await screen.findByTestId("disc-v2-ket-qua");
    expect(JSON.parse((fetchMock.mock.calls[0]![1] as RequestInit).body as string)).toEqual({ token: TOKEN });
  });
  it("kết quả dứt khoát (404) ⇒ QUÊN token: bấm lại không có nút thử lại và không gửi lại", async () => {
    fetchMock.mockResolvedValue(traLoi(404, { ok: false, loi: "LIEN_KET_KHONG_DUNG_DUOC" }));
    render(<HoSoTuLienKet />);
    await screen.findByTestId("disc-ho-so-thong-bao");
    expect(screen.queryByTestId("disc-ho-so-thu-lai")).toBeNull();
    cleanup();
    render(<HoSoTuLienKet />); // không còn token ở URL lẫn biến
    await screen.findByTestId("disc-ho-so-thong-bao");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("phản hồi hỏng hình dạng ⇒ KHÔNG bao giờ vẽ hồ sơ", async () => {
    fetchMock.mockResolvedValue(traLoi(200, { ok: true }));
    render(<HoSoTuLienKet />);
    await screen.findByTestId("disc-ho-so-thong-bao");
    expect(screen.queryByTestId("disc-v2-ket-qua")).toBeNull();
  });
  it("trong lúc chờ: chỉ có «Đang mở hồ sơ», chưa có nút in (tránh in ra trang trắng)", async () => {
    fetchMock.mockImplementation(() => new Promise(() => undefined));
    render(<HoSoTuLienKet />);
    expect(screen.getByTestId("disc-ho-so-dang-mo")).toBeTruthy();
    expect(screen.queryByTestId("disc-ho-so-in")).toBeNull();
  });
});

describe("[DISC-XEM-FR-04] không rò token qua đường phụ", () => {
  it("mã nguồn client: không console/log, không storage, không sự kiện phân tích, không đọc location.search/pathname làm token", async () => {
    const { readFileSync } = await import("node:fs");
    const t = readFileSync("app/(public)/disc/xem/ho-so-tu-lien-ket.tsx", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").split(/\r?\n/).map((d) => d.replace(/(^|[^:"'`])\/\/.*$/, "$1")).join("\n");
    expect(t).not.toMatch(/console\.|localStorage|sessionStorage|document\.cookie|gtag|fbq|dataLayer|useSearchParams|location\.search\b.*token/);
    expect(t).toContain("giuTokenXemSom");
    expect(t).not.toContain("location.hash"); // token KHÔNG đọc/giữ trên URL trong thành phần; chỉ qua biến bộ nhớ của xem-token-som
  });
});
