// @vitest-environment node
// PS-v3 KHUNG — [PUB3-DMO] bảng xổ «Khoá online» (Owner 22/12): slot danh mục do server vẽ + đọc FAIL-SOFT ở binding.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nguon = vi.hoisted(() => ({ doc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("next/cache", () => ({ unstable_cache: <T,>(f: T) => f }));
vi.mock("@/lib/elearning-online/danh-muc-cong-khai", async (goc) => ({ ...(await goc<object>()), docDanhMucCoKhoaCongKhai: nguon.doc }));

import { docDanhMucMenuKhoaOnline } from "@/lib/public-site/bindings/khoa-online";
import { DanhMucOnlineBang, DanhMucOnlineDiDong } from "./danh-muc-online";

// Khối ngoặc nhọn: trả về hàm từ beforeEach = vitest coi là hàm dọn và GỌI nó sau ca test.
beforeEach(() => {
  nguon.doc.mockReset();
});

describe("[PUB3-DMO-01] binding `docDanhMucMenuKhoaOnline` (header nằm ở MỌI trang công khai)", () => {
  it("[PUB3-DMO-01a] trả đúng danh mục của nguồn (nguồn đã lọc khoá công khai — ONL-CK-05b)", async () => {
    nguon.doc.mockResolvedValue([{ slug: "robosim", ten: "Luyện thi RoboSim", soKhoa: 2 }]);
    expect(await docDanhMucMenuKhoaOnline()).toEqual([{ slug: "robosim", ten: "Luyện thi RoboSim", soKhoa: 2 }]);
  });

  it("[PUB3-DMO-01b] 🔴 nguồn ném (DB sập) ⇒ `[]`, KHÔNG ném làm sập trang", async () => {
    nguon.doc.mockImplementation(async () => {
      throw new Error("db down");
    });
    await expect(docDanhMucMenuKhoaOnline()).resolves.toEqual([]);
  });
});

describe("[PUB3-DMO-02] slot server", () => {
  it("[PUB3-DMO-02a] bảng: mỗi danh mục một liên kết `/khoa-online?danh-muc=<slug>` (mã hoá) kèm số khoá; thứ tự giữ nguyên nguồn", async () => {
    nguon.doc.mockResolvedValue([
      { slug: "robosim", ten: "Luyện thi RoboSim", soKhoa: 2 },
      { slug: "lap trinh&ai", ten: "Lập trình", soKhoa: 1 },
    ]);
    const html = renderToStaticMarkup(await DanhMucOnlineBang());
    expect([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(["/khoa-online?danh-muc=robosim", "/khoa-online?danh-muc=lap%20trinh%26ai"]);
    expect(html).toContain("Luyện thi RoboSim");
    expect(html).toContain("2 khoá");
  });

  it("[PUB3-DMO-02b] không danh mục / đọc lỗi ⇒ bảng KHÔNG vẽ gì (còn «Tất cả khoá online» do đảo client vẽ), menu di động không dòng nào", async () => {
    nguon.doc.mockImplementation(async () => {
      throw new Error("db down");
    });
    expect(await DanhMucOnlineBang()).toBeNull();
    expect(await DanhMucOnlineDiDong()).toEqual([]);
  });

  it("[PUB3-DMO-02c] menu di động: các `<li>` liên kết cùng đích", async () => {
    nguon.doc.mockResolvedValue([{ slug: "robosim", ten: "Luyện thi RoboSim", soKhoa: 2 }]);
    const html = renderToStaticMarkup(<ul>{await DanhMucOnlineDiDong()}</ul>);
    expect(html).toBe('<ul><li><a class="pub-menu-con-lk pub-t-body" href="/khoa-online?danh-muc=robosim">Luyện thi RoboSim</a></li></ul>');
  });
});
