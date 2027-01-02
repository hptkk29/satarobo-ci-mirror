/**
 * Hotfix P0 02/12 (Owner, D1): Public Site KHÔNG còn đường xuất báo cáo DISC — không nút In / «In hoặc lưu PDF» / tải PNG, không `window.print()`,
 * không luật `@media print` riêng cho bản in kết quả, không mô-đun tải ảnh hồ sơ. Ca này canh để không ai gắn lại.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function tepNguon(goc: string): string[] {
  return readdirSync(goc).flatMap((t) => {
    const p = join(goc, t);
    if (statSync(p).isDirectory()) return tepNguon(p);
    return /\.(tsx?|css)$/.test(t) && !/\.test\.tsx?$/.test(t) ? [p] : [];
  });
}

const PHAM_VI = ["components/public/disc", "app/(public)/disc", "components/public/goc-gia-dinh/qua/disc"];

describe("[GGD-DISC-KHONG-XUAT] không còn đường xuất báo cáo DISC công khai", () => {
  const tep = PHAM_VI.flatMap(tepNguon);
  it("không `window.print()`, không nhãn «In hoặc lưu PDF», không nút tải hồ sơ PNG", () => {
    for (const p of tep) {
      const s = readFileSync(p, "utf8");
      expect(s, p).not.toMatch(/window\.print\s*\(/);
      expect(s, p).not.toMatch(/In hoặc lưu (thành )?PDF/);
      expect(s, p).not.toMatch(/Tải hồ sơ về máy|ảnh PNG\)/);
    }
  });
  it("mô-đun tải ảnh hồ sơ cá nhân hoá đã bị xoá", () => {
    expect(existsSync("components/public/goc-gia-dinh/qua/disc/tai-ho-so.ts")).toBe(false);
  });
  it("disc-v2.css không còn khối «IN / LƯU PDF kết quả DISC» và không luật in cho khối kết quả", () => {
    const css = readFileSync("app/(public)/pub-design/disc-v2.css", "utf8");
    expect(css).not.toContain("IN / LƯU PDF kết quả DISC (V2)");
    expect(css).not.toMatch(/@media print\{[^}]*\.dv2-kq/);
  });
  it("Owner 29/12/2026 (đảo D1 02/12): màn công khai sau khảo sát hiện TOÀN BỘ kết quả, mọi mục mở sẵn; tóm tắt chỉ cho bản ghi cũ", () => {
    const s = readFileSync("components/public/disc/v2/hanh-trinh-v2.tsx", "utf8");
    expect(s).toMatch(/\{dayDu \? \([\s\S]{0,40}<KetQuaV2 ketQua=\{dayDu\} moHet [\s\S]*\) : \([\s\S]{0,40}<ManTomTat /);
  });
});
