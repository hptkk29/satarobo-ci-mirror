// @vitest-environment node
/**
 * Kho kiểm toán bốn ảnh nghi (Owner 05/12 «Security Closure» mục A) — GET /api/pub-anh/kiem-toan/<mã>:
 *  [KTA-01] vô danh ⇒ 404, KHÔNG đọc kho.
 *  [KTA-02] admin phiên sống + site-content:view + dòng kho đúng dấu vân tay ⇒ 200, byte y hệt, `private, no-store`, nosniff, noindex.
 *  [KTA-03] phiên chết (khoá / xoá mềm / thu hồi — requireLiveSession trả null) ⇒ 404.
 *  [KTA-04] phiên sống nhưng thiếu site-content:view ⇒ 404.
 *  [KTA-05] mã hợp lệ nhưng KHÔNG thuộc danh sách nghi ⇒ 404 kể cả admin (route không thành kênh phát ảnh khác).
 *  [KTA-06] dòng kho bị sửa (sha256 / số byte lệch) hoặc hỏng ⇒ 404; thiếu dòng ⇒ 404.
 *  [KTA-07] bốn tệp gốc ĐÃ RỜI public/ (URL trực tiếp không còn); Admin catalog trỏ ô nghi về route kiểm toán.
 * Không có byte ảnh thật trong test: dấu vân tay bản gốc được thay bằng dấu của byte giả (vi.mock một phần).
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { MA, BYTE_GIA, SHA_GIA } = await vi.hoisted(async () => {
  const { createHash: bam } = await import("node:crypto");
  const BYTE_GIA = Buffer.from("RIFF....WEBPVP8 kiem-toan-gia", "utf8");
  return { MA: "f71e84fb731737f008e409125c96e7d5", BYTE_GIA, SHA_GIA: bam("sha256").update(BYTE_GIA).digest("hex") };
});

const m = vi.hoisted(() => ({
  phien: { user: { id: "u1" } } as { user: { id: string } } | null,
  quyen: true,
  bang: new Map<string, string>(),
  doc: 0,
}));

vi.mock("@/lib/pub-anh/anh-nghi", async (goc) => {
  const that = await goc<typeof import("@/lib/pub-anh/anh-nghi")>();
  return {
    ...that,
    BAN_GOC_ANH_NGHI: { ...that.BAN_GOC_ANH_NGHI, [MA]: { ...that.BAN_GOC_ANH_NGHI[MA], sha256: SHA_GIA, byte: BYTE_GIA.length } },
  };
});
vi.mock("@/lib/auth/live-session", () => ({ requireLiveSession: async () => m.phien }));
vi.mock("@/lib/auth/check-permission", () => ({ checkAnyPermission: async () => m.quyen }));
vi.mock("@/lib/db", () => ({
  db: {
    sitePageContent: {
      findUnique: async ({ where }: { where: { pageKey_contentKey: { pageKey: string; contentKey: string } } }) => {
        m.doc++;
        const v = m.bang.get(`${where.pageKey_contentKey.pageKey}|${where.pageKey_contentKey.contentKey}`);
        return v === undefined ? null : { contentValue: v };
      },
    },
  },
}));

import { GET } from "./[ma]/route";
import { ANH_NGHI_CHUA_DUYET, BAN_GOC_ANH_NGHI, KIEM_TOAN_ANH_NGHI_PAGE_KEY, urlKiemToan } from "@/lib/pub-anh/anh-nghi";
import { layOAnh } from "@/lib/pub-anh/danh-muc";
import { KICH_THUOC_ANH } from "@/components/public/pub-design/pub-anh-kich-thuoc";

const goi = (ma: string) => GET(new NextRequest(`http://x/api/pub-anh/kiem-toan/${ma}`), { params: Promise.resolve({ ma }) });
const dong = (b64: string) => JSON.stringify({ mime: "image/webp", b64, luc: "2026-12-05T00:00:00.000Z" });

beforeEach(() => {
  m.phien = { user: { id: "u1" } };
  m.quyen = true;
  m.doc = 0;
  m.bang.clear();
  m.bang.set(`${KIEM_TOAN_ANH_NGHI_PAGE_KEY}|${MA}`, dong(BYTE_GIA.toString("base64")));
});

describe("GET /api/pub-anh/kiem-toan/<mã>", () => {
  it("[KTA-01] vô danh ⇒ 404 và không đọc kho", async () => {
    m.phien = null;
    const r = await goi(MA);
    expect(r.status).toBe(404);
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(m.doc).toBe(0);
  });

  it("[KTA-02] admin sống + có quyền ⇒ 200, đúng byte, không cache chung", async () => {
    const r = await goi(MA);
    expect(r.status).toBe(200);
    expect(Buffer.from(await r.arrayBuffer()).equals(BYTE_GIA)).toBe(true);
    expect(r.headers.get("content-type")).toBe("image/webp");
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.headers.get("x-robots-tag")).toContain("noindex");
    expect(r.headers.get("x-kiem-toan-sha256")).toBe(SHA_GIA);
  });

  it("[KTA-03] phiên chết ⇒ 404", async () => {
    m.phien = null;
    expect((await goi(MA)).status).toBe(404);
  });

  it("[KTA-04] thiếu site-content:view ⇒ 404", async () => {
    m.quyen = false;
    expect((await goi(MA)).status).toBe(404);
    expect(m.doc).toBe(0);
  });

  it("[KTA-05] mã không thuộc danh sách nghi ⇒ 404 kể cả admin", async () => {
    const khac = "0123456789abcdef0123456789abcdef";
    m.bang.set(`${KIEM_TOAN_ANH_NGHI_PAGE_KEY}|${khac}`, dong(BYTE_GIA.toString("base64")));
    expect((await goi(khac)).status).toBe(404);
    expect((await goi("../../etc/passwd")).status).toBe(404);
    expect(m.doc).toBe(0);
  });

  it("[KTA-06] dòng kho bị sửa / hỏng / thiếu ⇒ 404", async () => {
    m.bang.set(`${KIEM_TOAN_ANH_NGHI_PAGE_KEY}|${MA}`, dong(Buffer.from("byte-khac").toString("base64")));
    expect((await goi(MA)).status).toBe(404);
    m.bang.set(`${KIEM_TOAN_ANH_NGHI_PAGE_KEY}|${MA}`, "{hỏng");
    expect((await goi(MA)).status).toBe(404);
    m.bang.set(`${KIEM_TOAN_ANH_NGHI_PAGE_KEY}|${MA}`, JSON.stringify({ mime: "image/png", b64: BYTE_GIA.toString("base64"), luc: "x" }));
    expect((await goi(MA)).status).toBe(404);
    m.bang.clear();
    expect((await goi(MA)).status).toBe(404);
  });
});

describe("[KTA-07] tệp gốc vẫn ở public/ (Owner 06/12 giữ ảnh), metadata giữ nguyên", () => {
  // Owner 06/12 (Release Scope Lock): RC lên main lấy #1428 CHỈ phần mã, BỎ 6 lệnh xoá ⇒ tệp gốc của bốn ảnh nghi VẪN ở public/.
  // Ca này ghim đúng quyết định đó (bản trên test khẳng định ngược lại — khi đồng bộ main→test phải chọn bản test).
  it("tệp của bốn ảnh nghi vẫn còn trong public/ (đúng 6 đường dẫn của #1428)", () => {
    for (const ma of ANH_NGHI_CHUA_DUYET) {
      const g = BAN_GOC_ANH_NGHI[ma];
      expect(g, ma).toBeDefined();
      for (const p of g.duongDan) expect(existsSync(resolve(process.cwd(), p)), p).toBe(true);
      expect(existsSync(resolve(process.cwd(), `public/pub/${ma}.webp`)), ma).toBe(true);
    }
  });

  it("Admin catalog: ô nghi giữ kích thước, ảnh mặc định trỏ route kiểm toán; ô thường giữ /pub", () => {
    for (const ma of ANH_NGHI_CHUA_DUYET) {
      const o = layOAnh(ma);
      expect(o, ma).not.toBeNull();
      expect(o!.macDinh).toBe(urlKiemToan(ma));
      expect([o!.w, o!.h]).toEqual([BAN_GOC_ANH_NGHI[ma].w, BAN_GOC_ANH_NGHI[ma].h]);
    }
    const thuong = Object.keys(KICH_THUOC_ANH).filter((ma) => !ANH_NGHI_CHUA_DUYET.has(ma));
    expect(thuong.length).toBeGreaterThan(0);
    for (const ma of thuong) expect(layOAnh(ma)!.macDinh, ma).toBe(`/pub/${ma}.${KICH_THUOC_ANH[ma]![2]}`);
  });
});
