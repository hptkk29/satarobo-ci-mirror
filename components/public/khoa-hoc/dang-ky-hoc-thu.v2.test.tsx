// @vitest-environment jsdom
/**
 * [PUB3-KH-GOLD] Bản CHỤP body `POST /api/leads` của popup «Đặt buổi học thử 1-1» V2 (`DangKyHocThuProvider`) — viết và chạy xanh TRƯỚC khi nới
 * `dungPayloadLienHe` (PS-v3 B2). `GOLDEN_POPUP_KHOA_HOC_V2` là JSON.parse(body) của bản V2 hiện tại; popup V3 (`ui/dang-ky-hoc-thu.tsx`) phải ra ĐÚNG
 * `source` + `note` + các khoá hợp đồng chung (xem `components/public/v3/ui/dang-ky-hoc-thu.test.tsx`). Dữ liệu 100% giả; đồng hồ và Math.random đóng băng.
 */
import { writeFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const attr = vi.hoisted(() => ({ gia: {} as Record<string, string | undefined> }));
vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode }) => <a href={p.href}>{p.children}</a> }));
vi.mock("next/image", () => ({ default: (p: { alt?: string }) => <span role="img" aria-label={p.alt ?? ""} /> }));
vi.mock("@/lib/marketing/attribution", () => ({ readAttribution: () => attr.gia }));
vi.mock("./anh", () => ({ Anh: () => null }));

import { DangKyHocThuProvider, NutDangKy } from "./dang-ky-hoc-thu";
import { GOLDEN_POPUP_KHOA_HOC_V2 } from "./dang-ky-hoc-thu.v2.golden";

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
});

const KICH_POPUP = [
  { ten: "sata3", slug: "sata3" as string | null, khoaTen: "Sata3 – Ươm mầm tài năng", attr: {} as Record<string, string | undefined> },
  { ten: "danh-sach", slug: null, khoaTen: "Khoá học Sata Robo", attr: {} },
  { ten: "attribution", slug: "luyenthirobosim", khoaTen: "Online · SataWorld – Luyện thi RoboSim Bảng R1 & R2", attr: { utmSource: "fb", utmCampaign: "c1", ref: "R1", aff: "A1", clk: "K1" } },
];

describe("[PUB3-KH-GOLD] popup V2 gửi /api/leads", () => {
  it.each(KICH_POPUP)("[PUB3-KH-GOLD-a] kịch bản $ten khớp bản chụp", async (k) => {
    attr.gia = k.attr;
    render(
      <DangKyHocThuProvider khoaSlug={k.slug} khoaTen={k.khoaTen}>
        <NutDangKy>Mở</NutDangKy>
      </DangKyHocThuProvider>,
    );
    fireEvent.click(screen.getByText("Mở"));
    dongHo += 42_000;
    fireEvent.change(document.getElementById("p-con")!, { target: { value: "Tran An" } });
    fireEvent.change(document.getElementById("p-ph")!, { target: { value: "Pham Hoa" } });
    fireEvent.change(document.getElementById("p-sdt")!, { target: { value: "0905 123 456" } });
    fireEvent.click(document.getElementById("p-ok")!);
    fireEvent.submit(document.getElementById("p-ph")!.closest("form")!);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(url).toBe("/api/leads");
    const body = JSON.parse(init.body) as Record<string, unknown>;
    if (process.env.GHI_GOLDEN) writeFileSync(`${process.env.GHI_GOLDEN}.${k.ten}.json`, JSON.stringify(body, null, 2));
    expect(body).toEqual(GOLDEN_POPUP_KHOA_HOC_V2[k.ten]);
  });
});
