// Ảnh chia sẻ (og:image) — Owner 04/12/2026: không 404, không ảnh stock ngoài Sata Robo.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { ANH_CHIA_SE_MAC_DINH, voiAnhChiaSe } from "./anh-chia-se";

const doc = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8");
const TRANG = ["app/(public)/page.tsx", "app/(public)/lien-he/page.tsx", "app/(public)/tuyen-dung/page.tsx"];

describe("[OG-01] ảnh chia sẻ mặc định", () => {
  it("[OG-01a] trỏ tệp CÓ THẬT trong public/ của satarobo.vn", () => {
    const u = new URL(ANH_CHIA_SE_MAC_DINH.url);
    expect(u.host).toBe("satarobo.vn");
    expect(existsSync(resolve(process.cwd(), "public", `.${u.pathname}`))).toBe(true);
  });
  it("[OG-01c] ảnh chia sẻ chuẩn 1200×630 — khai báo khớp kích thước THẬT của tệp (đọc SOF của JPEG)", () => {
    expect([ANH_CHIA_SE_MAC_DINH.width, ANH_CHIA_SE_MAC_DINH.height]).toEqual([1200, 630]);
    const b = readFileSync(resolve(process.cwd(), "public", `.${new URL(ANH_CHIA_SE_MAC_DINH.url).pathname}`));
    let i = 2;
    let kt: [number, number] | null = null;
    while (i < b.length - 9) {
      const loai = b[i + 1]!;
      if (b[i] === 0xff && (loai === 0xc0 || loai === 0xc2)) {
        kt = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
        break;
      }
      i += 2 + b.readUInt16BE(i + 2);
    }
    expect(kt).toEqual([1200, 630]);
  });
  it("[OG-01b] trang chủ / liên hệ / tuyển dụng dùng ảnh chia sẻ mặc định; không còn homepage.jpg (404) hay ảnh stock Unsplash trong og", () => {
    for (const f of TRANG) {
      const s = doc(f);
      expect(s, f).toContain("ANH_CHIA_SE_MAC_DINH");
      expect(s, f).not.toContain("/images/og/homepage.jpg");
      expect(s, f).not.toMatch(/pageImages\.(contact|careers)/);
    }
  });
});

describe("[OG-02] og:image cho MỌI trang công khai (Owner 04/12, VI.4)", () => {
  it("[OG-02a] voiAnhChiaSe: chưa có ảnh ⇒ thêm ảnh mặc định; trang đã tự khai ảnh (bìa bài viết, ảnh riêng) ⇒ giữ nguyên", () => {
    const og = voiAnhChiaSe({ type: "website", title: "x" });
    expect(og.images).toEqual([ANH_CHIA_SE_MAC_DINH]);
    expect(og.title).toBe("x");
    const rieng = { type: "article" as const, images: [{ url: "https://cdn.satarobo.vn/uploads/images/bia.jpg", width: 1200, height: 630 }] };
    expect(voiAnhChiaSe(rieng)).toBe(rieng);
  });
  it("[OG-02b] mọi page.tsx dưới app/(public) khai openGraph đều bọc voiAnhChiaSe (Next gộp NÔNG: khai openGraph là mất ảnh của layout)", () => {
    const ds = execFileSync("git", ["ls-files", "app/(public)"], { encoding: "utf8" }).split(/\r?\n/).filter((f) => /\/page\.tsx$/.test(f));
    expect(ds.length).toBeGreaterThan(25);
    const thieu: string[] = [];
    for (const f of ds) {
      const s = doc(f).replace(/\/\/.*$/gm, "");
      const tong = (s.match(/openGraph:/g) ?? []).length;
      const boc = (s.match(/openGraph: voiAnhChiaSe\(/g) ?? []).length;
      if (tong !== boc) thieu.push(`${f} (${boc}/${tong})`);
    }
    expect(thieu).toEqual([]);
  });
  it("[OG-02c] layout gốc có ảnh chia sẻ mặc định (cho trang không tự khai openGraph)", () => {
    expect(doc("app/layout.tsx")).toMatch(/openGraph: \{[^}]*images: \[ANH_CHIA_SE_MAC_DINH\]/);
  });
});
