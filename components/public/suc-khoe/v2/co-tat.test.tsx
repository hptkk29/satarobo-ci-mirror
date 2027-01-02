// @vitest-environment jsdom
/**
 * [SK-FG-OFF] Cờ Góc gia đình V2 TẮT ⇒ giao diện sức khỏe không đổi. `page.tsx` nạp CSS của cả hai nhánh, nên phải chứng minh:
 * (1) mọi luật trong các tệp CSS mới chỉ bám vào lớp mà RIÊNG nhánh V2 dựng; (2) giao diện cũ không mang lớp nào trong số đó.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { SucKhoeTrang } from "../suc-khoe-trang";

afterEach(cleanup);

const TEP = ["suc-khoe-trang-dau.css", "suc-khoe-trang-dau-cu.css", "suc-khoe-cong-cu.css", "suc-khoe-so.css"];
/** Lớp gốc chỉ nhánh V2 dựng ra. */
const GOC_V2 = [".skv", ".skv-truoc", ".skv-cc", ".skv-tab", ".skv-cc-dau", ".skv-cc-chinh", ".skv-cc-ben", ".skv-khung", ".ggd2", ".skvc"];
const coGocV2 = (boChon: string) => GOC_V2.some((l) => new RegExp(`${l.replace(".", "\\.")}(?![\\w-])|\\.skvc?-[\\w-]+`).test(boChon));

/** Tách danh sách bộ chọn ở dấu phẩy NGOÀI ngoặc (`:is(a,b)` giữ nguyên). */
function tach(nhom: string): string[] {
  const ra: string[] = [];
  let sau = 0;
  let dau = 0;
  for (let i = 0; i < nhom.length; i++) {
    if (nhom[i] === "(") sau++;
    else if (nhom[i] === ")") sau--;
    else if (nhom[i] === "," && sau === 0) {
      ra.push(nhom.slice(dau, i));
      dau = i + 1;
    }
  }
  ra.push(nhom.slice(dau));
  return ra.map((x) => x.trim()).filter(Boolean);
}

function boChonCua(tep: string): string[] {
  const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design", tep), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return Array.from(css.matchAll(/([^{}]+)\{/g), (m) => m[1]!.trim())
    .filter((s) => !s.startsWith("@"))
    .flatMap(tach);
}

describe("[SK-FG-OFF] cờ V2 tắt không đổi giao diện", () => {
  it.each(TEP)("%s: mọi bộ chọn nằm trong phạm vi lớp riêng của V2", (tep) => {
    const ds = boChonCua(tep);
    expect(ds.length, "đối chứng: phải đọc được luật thật").toBeGreaterThan(20);
    expect(ds.filter((s) => !s.includes(".page") || !coGocV2(s))).toEqual([]);
  });

  it("giao diện cũ (SucKhoeTrang, không v2) không mang lớp gốc nào của V2", () => {
    const { container } = render(<SucKhoeTrang daMoKhoa={false} />);
    expect(container.querySelector("h1"), "đối chứng: giao diện cũ đã dựng").not.toBeNull();
    for (const l of GOC_V2) expect(container.querySelector(l), l).toBeNull();
    expect(container.querySelector('[class*="skv-"]')).toBeNull();
  });
});
