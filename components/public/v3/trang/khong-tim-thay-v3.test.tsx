import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LEGAL_PAGES } from "@/lib/legal-pages";
import { VI_TRI_DUNG_ANH } from "@/lib/pub-anh/vi-tri-dung";
import { Khoi404V3, SO_TRANG_CHINH_SACH } from "./khong-tim-thay-v3";

const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const boChuThich = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("[PUB3-404] trang 404 V3 (Figma 225:289475 · 225:292604)", () => {
  const html = renderToStaticMarkup(<Khoi404V3 />);

  it("[PUB3-404a] một h1 «Ối, robot lạc đường rồi!»; tiêu đề phụ là heading tên ĐÚNG «Không tìm thấy trang» (e2e a0/teacher/elearning nhận 404 bằng tên này)", () => {
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Ối, robot lạc đường rồi!<\/h1>/);
    // «404 · » ẩn khỏi cây truy cập ⇒ tên truy cập của heading đúng bằng «Không tìm thấy trang».
    expect(html).toMatch(/<h2[^>]*><span aria-hidden="true">404 · <\/span>Không tìm thấy trang<\/h2>/);
    expect(html).toContain("robot lạc đường");
  });

  it("[PUB3-404b] host công khai: ba nút (Về trang chủ · Xem khoá học · Đặt học thử) + bốn lối đi tiếp có đích thật", () => {
    for (const href of ['href="/"', 'href="/khoa-hoc"', 'href="/lien-he?free-trial=true"', 'href="/tin-tuc"', 'href="/lien-he"', 'href="/ve-chung-toi"']) {
      expect(html).toContain(href);
    }
    expect(html.match(/class="pub-404-loi-muc"/g)).toHaveLength(4);
    expect(html).toContain("pub-nut--chinh");
  });

  it("[PUB3-404c] số trang chính sách = đúng số liên kết ở chân trang V3 (không chép «13» của Figma)", () => {
    expect(SO_TRANG_CHINH_SACH).toBe(LEGAL_PAGES.length + 3);
    expect(html).toContain(`${SO_TRANG_CHINH_SACH} trang chính sách và điều khoản`);
    const chan = boChuThich(doc("components/public/v3/khung/chan-trang.tsx"));
    const nav = chan.slice(chan.indexOf('aria-label="Chính sách & điều khoản"'), chan.indexOf("</nav>", chan.indexOf('aria-label="Chính sách & điều khoản"')));
    expect(nav.match(/<Link href=/g)).toHaveLength(3);
    expect(nav).toContain("LEGAL_PAGES.map");
  });

  it("[PUB3-404d] ảnh: chỉ linh vật đã duyệt cho «Trang 404» — không ảnh trẻ em của Figma (D-ANH), không thêm vị trí", () => {
    const ids = [...html.matchAll(/(?:\/|%2F)pub(?:\/|%2F)([0-9a-f]{32})\./g)].map((m) => m[1]!);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of new Set(ids)) expect(VI_TRI_DUNG_ANH[id]).toContain("Trang 404");
  });

  it("[PUB3-404e] hai trang not-found: cờ khung V3 chọn thân V3, cờ tắt giữ nguyên V2; không API động của request [NF404-W]", () => {
    const goc = boChuThich(doc("app/not-found.tsx"));
    const nhom = boChuThich(doc("app/(public)/not-found.tsx"));
    for (const s of [goc, nhom]) {
      expect(s).not.toMatch(/next\/headers|cookies\(|headers\(/);
      expect(s).toMatch(/isPublicV3KhungEnabled\(\)/);
      expect(s).toContain("<Khoi404V3 />");
      expect(s).toContain("<Khoi404 />");
    }
    expect(nhom).toMatch(/isPublicV3KhungEnabled\(\) \? <Khoi404V3 \/> : <Khoi404 \/>/);
    // Gốc: MỘT cây, chọn từng chỗ theo cờ — V3 không fx.js, khung V3 nằm trong ChiHienOHostCongKhai (admin/GV/PH không thấy khung tiếp thị);
    // V2 giữ Header + SiteFooter. FloatingCta chỉ một lần (lưới DISC-QA-WIRE-02).
    expect(goc).toContain("<PubRoot fx={!khungV3}>");
    expect(goc).toMatch(/<ChiHienOHostCongKhai>\s*\{khungV3 \? \(\s*<DauTrangV3 [^>]*\/>\s*\) : \(\s*<Header discEnabled=\{discEnabled\} congThongTin=\{congThongTin\} \/>/);
    expect(goc).toMatch(/\{khungV3 \? <Khoi404V3 \/> : <Khoi404 \/>\}/);
    expect(goc).toMatch(/<ChiHienOHostCongKhai>\s*\{khungV3 \? <ChanTrangV3 [^>]*\/> : <SiteFooter \/>\}/);
    expect(goc.match(/<FloatingCta /g)).toHaveLength(1);
    expect(goc).toContain('import "@/app/(public)/pub-design/pub3-token.css";');
  });
});
