// @vitest-environment jsdom
/**
 * [PUB3-KH-DV] ĐIỂM VÀO THẬT của popup «Đăng ký học thử» (QA #1350, MED): CTA là `<Link>` THẬT của Next (Nut → DuongDan → next/link — KHÔNG mock) nằm trong khối V3 thật (`HocThu`).
 * Handler của Link chạy ở pha bubble trong cây React và tự `preventDefault` + `router.push`; popup phải bắt ở pha CAPTURE. Bắt ở bubble ⇒ sau hydrate CTA đi /lien-he thay vì mở popup ⇒ MẤT source=slug.
 * Router giả (RouterContext của `next/link`) cho biết Link CÓ điều hướng hay không. Dữ liệu 100% giả.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";

const attr = vi.hoisted(() => ({ gia: {} as Record<string, string | undefined> }));
vi.mock("@/lib/marketing/attribution", () => ({ readAttribution: () => attr.gia }));

import { HocThu } from "../sections/khoa-hoc/hoc-thu";
import { DangKyHocThu } from "./dang-ky-hoc-thu";

const fetchMock = vi.fn();
const push = vi.fn();
const router = { push, replace: vi.fn(), prefetch: vi.fn().mockResolvedValue(undefined), back: vi.fn(), forward: vi.fn(), refresh: vi.fn() };

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
  vi.stubGlobal("fetch", fetchMock);
  push.mockReset();
  attr.gia = {};
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.style.overflow = "";
});

const HOC_THU = {
  tieuDe: "Học thử",
  moTa: "m",
  hanhDong: [
    { nhan: "Đặt buổi học thử miễn phí", href: "/lien-he?free-trial=true", kieu: "chinh" as const },
    { nhan: "Nhận tư vấn lộ trình", href: "/lien-he?subject=tu-van-lo-trinh", kieu: "phu" as const },
  ],
  coSo: [{ nhan: "Cơ sở 1", diaChi: "Đ" }],
  ghiChu: "g",
};

function dung(slug: string | null, khoaTen: string) {
  return render(
    <RouterContext.Provider value={router as never}>
      <header>
        <a href="/lien-he?free-trial=true">Đăng ký học thử (header)</a>
      </header>
      <div data-pub3-khoi="pub.khoa-hoc.hoc-thu">
        <HocThu props={HOC_THU} />
      </div>
      <DangKyHocThu khoaSlug={slug} khoaTen={khoaTen} />
    </RouterContext.Provider>,
  );
}

describe("[PUB3-KH-DV] CTA là Link thật của Next", () => {
  it("[PUB3-KH-DV-a] bấm «Đặt buổi học thử miễn phí» (Link THẬT) ⇒ MỞ popup; Link KHÔNG điều hướng (router.push không được gọi); gửi ⇒ source = slug khoá (không mất)", async () => {
    dung("sata3", "Sata3 – Ươm mầm tài năng");
    fireEvent.click(screen.getByText("Đặt buổi học thử miễn phí"));
    expect(document.getElementById("pub-hop-con"), "popup phải mở").not.toBeNull();
    expect(push, "Link không được điều hướng sang /lien-he").not.toHaveBeenCalled();
    fireEvent.change(document.getElementById("pub-hop-con")!, { target: { value: "Tran An" } });
    fireEvent.change(document.getElementById("pub-hop-sdt")!, { target: { value: "0905123456" } });
    fireEvent.click(document.getElementById("pub-hop-ok")!);
    fireEvent.submit(document.getElementById("pub-hop-con")!.closest("form")!);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const b = JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body) as Record<string, unknown>;
    expect(b.source).toBe("sata3");
    expect(String(b.note)).toContain("Khóa quan tâm: Sata3 – Ươm mầm tài năng");
  });

  it("[PUB3-KH-DV-b] «Nhận tư vấn» (Link THẬT) cũng mở popup, không điều hướng", () => {
    dung("sata3", "Sata3 – Ươm mầm tài năng");
    fireEvent.click(screen.getByText("Nhận tư vấn lộ trình"));
    expect(document.getElementById("pub-hop-con")).not.toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it("[PUB3-KH-DV-c] ĐỐI CHỨNG: liên kết NGOÀI thân V3 (header) KHÔNG mở popup và KHÔNG bị chặn điều hướng; click có phím bổ trợ đi như liên kết thường", () => {
    dung("sata3", "Sata3 – Ươm mầm tài năng");
    const evt = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    screen.getByText("Đăng ký học thử (header)").dispatchEvent(evt);
    expect(evt.defaultPrevented).toBe(false);
    expect(document.getElementById("pub-hop-con")).toBeNull();
    const nutCtrl = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ctrlKey: true });
    screen.getByText("Đặt buổi học thử miễn phí").dispatchEvent(nutCtrl);
    expect(document.getElementById("pub-hop-con")).toBeNull();
  });

  it("[PUB3-KH-DV-d] mã nguồn: popup đăng ký click ở pha CAPTURE (đối số thứ ba `true`) và chặn lan truyền tới Link", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const s = readFileSync(resolve(process.cwd(), "components/public/v3/ui/dang-ky-hoc-thu.tsx"), "utf8");
    expect(s).toContain('document.addEventListener("click", onClick, true);');
    expect(s).toContain('document.removeEventListener("click", onClick, true);');
    expect(s).toContain("e.stopPropagation()");
  });
});

describe("[PUB3-KH-DV] tên khoá gửi vào note GIỐNG V2 từng ký tự", () => {
  it("[PUB3-KH-DV-e] mọi `khoaTen` của trang V3 == `khoaTen` của trang V2 tương ứng (dấu «–», «·» giữ nguyên)", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const doc = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8");
    const lay = (s: string) => [...s.matchAll(/khoaTen=(\{`[^`]*`\}|"[^"]*")/g)].map((m) => m[1]!);
    const v2 = [...lay(doc("components/public/khoa-hoc/trang-danh-sach.tsx")), ...lay(doc("components/public/khoa-hoc/trang-khoa.tsx")), ...lay(doc("components/public/khoa-hoc/trang-nhom.tsx"))].sort();
    const v3 = lay(doc("components/public/v3/trang/khoa-hoc-v3.tsx")).sort();
    expect(v3).toEqual(v2);
    expect(v3.length).toBe(4);
    // không có dấu «·» thay cho «–» trong tên có mã khoá
    expect(v3.find((x) => x.includes("nd.ma"))).toContain("${nd.ma} – ${nd.ten}");
  });
});
