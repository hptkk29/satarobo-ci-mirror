// @vitest-environment jsdom
/**
 * [PUB3-KH-POP] Popup «Đăng ký học thử / Nhận tư vấn» V3: payload == bản chụp V2 (`[PUB3-KH-GOLD]`) ở `source`, `note` và các khoá hợp đồng chung;
 * ô đồng ý bắt buộc; CTA trong thân trang mở popup còn CTA ngoài thân (header) thì không. Dữ liệu 100% giả; đồng hồ + Math.random đóng băng.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const attr = vi.hoisted(() => ({ gia: {} as Record<string, string | undefined> }));
vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode; className?: string }) => <a href={p.href} className={p.className}>{p.children}</a> }));
vi.mock("@/lib/marketing/attribution", () => ({ readAttribution: () => attr.gia }));

import { GOLDEN_POPUP_KHOA_HOC_V2 } from "@/components/public/khoa-hoc/dang-ky-hoc-thu.v2.golden";
import { DangKyHocThu } from "./dang-ky-hoc-thu";

const fetchMock = vi.fn();
let dongHo = 1_700_000_000_000;

beforeEach(() => {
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
  document.body.style.overflow = "";
});

const KICH = [
  { ten: "sata3", slug: "sata3" as string | null, khoaTen: "Sata3 – Ươm mầm tài năng", attr: {} as Record<string, string | undefined> },
  { ten: "danh-sach", slug: null, khoaTen: "Khoá học Sata Robo", attr: {} },
  { ten: "attribution", slug: "luyenthirobosim", khoaTen: "Online · SataWorld – Luyện thi RoboSim Bảng R1 & R2", attr: { utmSource: "fb", utmCampaign: "c1", ref: "R1", aff: "A1", clk: "K1" } },
];
/** Khoá hợp đồng chung mà popup V3 phải khớp nguyên văn bản chụp V2 (còn lại: `parentName` do Figma không có ô ba/mẹ; `referrer`/`fbp`/`fbc` rỗng bị bỏ như form /lien-he). */
const KHOA_CHUNG = ["source", "note", "childName", "phone", "centerCode", "consentMarketing", "dongYChinhSachBaoMat", "eventId", "timeOnPage", "landingPage", "website", "utmSource", "utmCampaign", "ref", "aff", "clk"];

function dung(slug: string | null, khoaTen: string) {
  return render(
    <>
      <header>
        <a href="/lien-he?free-trial=true">Đăng ký học thử (header)</a>
      </header>
      <div data-pub3-khoi="pub.khoa-hoc.hoc-thu">
        <a href="/lien-he?free-trial=true">Đặt buổi học thử miễn phí</a>
        <a href="/lien-he?subject=tu-van-lo-trinh">Nhận tư vấn</a>
        <a href="/khoa-hoc/sata4">Khoá khác</a>
      </div>
      <DangKyHocThu khoaSlug={slug} khoaTen={khoaTen} />
    </>,
  );
}

async function dien(sdt = "0905 123 456", dongY = true) {
  dongHo += 42_000;
  fireEvent.change(document.getElementById("pub-hop-con")!, { target: { value: "Tran An" } });
  fireEvent.change(document.getElementById("pub-hop-sdt")!, { target: { value: sdt } });
  if (dongY) fireEvent.click(document.getElementById("pub-hop-ok")!);
  fireEvent.submit(document.getElementById("pub-hop-con")!.closest("form")!);
}

describe("[PUB3-KH-POP] payload == bản chụp V2", () => {
  it.each(KICH)("[PUB3-KH-POP-a] kịch bản $ten: source + note + khoá chung khớp V2", async (k) => {
    attr.gia = k.attr;
    dung(k.slug, k.khoaTen);
    fireEvent.click(screen.getByText("Đặt buổi học thử miễn phí"));
    await dien();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(url).toBe("/api/leads");
    const body = JSON.parse(init.body) as Record<string, unknown>;
    const vang = GOLDEN_POPUP_KHOA_HOC_V2[k.ten]!;
    // `ref: ""` là khoá thêm có sẵn của form /lien-he (V2 popup không gửi khi rỗng) ⇒ coi chuỗi rỗng = vắng.
    const rong = (v: unknown) => (v === "" ? undefined : v);
    for (const khoa of KHOA_CHUNG) expect(rong(body[khoa]), khoa).toEqual(rong(vang[khoa]));
    expect(body.parentName).toBe("PH của Tran An");
  });

  it("[PUB3-KH-POP-b] ô đồng ý bắt buộc: không tích ⇒ không gửi, hiện lời nhắc", async () => {
    dung("sata3", "Sata3 – Ươm mầm tài năng");
    fireEvent.click(screen.getByText("Đặt buổi học thử miễn phí"));
    await dien("0905123456", false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("đồng ý");
  });

  it("[PUB3-KH-POP-c] số điện thoại sai ⇒ không gửi", async () => {
    dung("sata3", "Sata3 – Ươm mầm tài năng");
    fireEvent.click(screen.getByText("Đặt buổi học thử miễn phí"));
    await dien("12345");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("[PUB3-KH-POP-d] «Nhận tư vấn»: note nói «NHẬN TƯ VẤN», KHÔNG nói «học thử»; source vẫn là slug khoá", async () => {
    dung("sata3", "Sata3 – Ươm mầm tài năng");
    fireEvent.click(screen.getByText("Nhận tư vấn"));
    expect(screen.getByRole("dialog").textContent).toContain("NHẬN TƯ VẤN LỘ TRÌNH");
    await dien();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body) as Record<string, string>;
    expect(body.source).toBe("sata3");
    expect(body.note).toBe("[NHẬN TƯ VẤN TỪ TRANG /khoa-hoc/sata3]\nKhóa quan tâm: Sata3 – Ươm mầm tài năng");
    expect(body.note).not.toMatch(/học thử/i);
  });
});

describe("[PUB3-KH-POP] mở / đóng", () => {
  it("[PUB3-KH-POP-e] CTA trong thân trang mở popup; liên kết ngoài thân (header) và liên kết khác thì KHÔNG", () => {
    dung("sata3", "Sata3 – Ươm mầm tài năng");
    const bamMuc = (text: string) => fireEvent.click(screen.getByText(text), { cancelable: true });
    bamMuc("Đăng ký học thử (header)");
    expect(screen.queryByRole("dialog")).toBeNull();
    bamMuc("Khoá khác");
    expect(screen.queryByRole("dialog")).toBeNull();
    bamMuc("Đặt buổi học thử miễn phí");
    expect(screen.getByRole("dialog").textContent).toContain("ĐĂNG KÝ CHO CON HỌC THỬ MIỄN PHÍ");
    expect(screen.getByText("Khoá đang xem").parentElement?.textContent).toContain("Sata3 – Ươm mầm tài năng");
  });

  it("[PUB3-KH-POP-f] Esc đóng; gửi xong hiện «ĐÃ NHẬN ĐĂNG KÝ»", async () => {
    dung(null, "Khoá học Sata Robo");
    fireEvent.click(screen.getByText("Đặt buổi học thử miễn phí"));
    expect(screen.queryByText("Khoá đang xem")).toBeNull(); // trang danh sách không gắn khoá
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByText("Đặt buổi học thử miễn phí"));
    await dien();
    await waitFor(() => expect(screen.getByText("ĐÃ NHẬN ĐĂNG KÝ")).toBeTruthy());
  });

  // QA TEST 06/12: lỗi mạng từng hiện NGUYÊN chữ trình duyệt («Failed to fetch»).
  it.each([["Failed to fetch"], ["Load failed"]])("[PUB3-KH-POP-h] fetch bị từ chối (%s) ⇒ câu kết nối dễ hiểu, không lộ chữ gốc; ô giữ giá trị; đúng 1 POST", async (chu) => {
    fetchMock.mockRejectedValue(new TypeError(chu));
    dung("sata3", "Sata3 – Ươm mầm tài năng");
    fireEvent.click(screen.getByText("Đặt buổi học thử miễn phí"));
    await dien();
    await waitFor(() => expect(screen.getByRole("alert").textContent ?? "").toMatch(/kết nối mạng bị gián đoạn/));
    expect(document.body.textContent ?? "").not.toContain(chu);
    expect((document.getElementById("pub-hop-con") as HTMLInputElement).value).toBe("Tran An");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("ĐÃ NHẬN ĐĂNG KÝ")).toBeNull();
  });

  it("[PUB3-KH-POP-g] ô bẫy bot `website` có mặt, ẩn khỏi tab và vào payload", async () => {
    dung("sata3", "Sata3 – Ươm mầm tài năng");
    fireEvent.click(screen.getByText("Đặt buổi học thử miễn phí"));
    const bay = document.querySelector<HTMLInputElement>('input[name="website"]')!;
    expect(bay.tabIndex).toBe(-1);
    fireEvent.change(bay, { target: { value: "spam" } });
    await dien();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect((JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body) as { website: string }).website).toBe("spam");
  });
});
