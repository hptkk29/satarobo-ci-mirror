// @vitest-environment jsdom
/**
 * [GGD-DISC-CD-01] Câu dẫn ở màn câu hỏi phần CON không được dính khung ảnh dán của trang giới thiệu.
 * Lỗi đã xảy ra (QA lô 11, 375×667): khung ảnh dán mang đúng tên lớp `dv2-dan` mà câu dẫn đang dùng ⇒ câu dẫn bị ép tỉ lệ khung + cắt tràn,
 * câu 1 không còn thấy đáp án nào. Ca này dựng màn THẬT rồi đối chiếu MỌI luật của các tệp CSS trang làm bài bằng `Element.matches`:
 * câu dẫn chỉ được nhận luật về chữ và khoảng cách, không nhận luật tạo khung.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { boDeChoKhach, type BoDeChoKhach } from "@/lib/disc/engine";
import { engineThat } from "@/lib/disc/engine-that";
import { namSinhDuKien, type BacHoc } from "@/lib/disc/ho-so";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { LamBaiV2 } from "./lam-bai";
import { KhoiQuaLandingDisc } from "./landing-qua";

afterEach(cleanup);

/** Các tệp CSS có mặt ở trang làm bài, cộng hai tệp đi theo khối dùng chung. */
const TEP_CSS = [
  "app/(public)/pub-design/disc.css",
  "app/(public)/pub-design/disc-v2.css",
  "app/(public)/pub-design/chung.css",
  "app/(public)/pub-design/ggd2-token.css",
  "app/(public)/pub-design/ggd2-khoi.css",
  "app/(public)/pub-design/goc-gia-dinh-phieu.css",
  "app/(public)/pub-design/ggd2-phieu.css",
  "app/(public)/pub-design/goc-gia-dinh-duong.css",
  "components/public/pub-design/phan-bo-sung.css",
];

/** Thuộc tính biến một dòng chữ thành khung: ép cỡ, cắt tràn, đổi cách đặt, tô nền. */
const TAO_KHUNG = /^(aspect-ratio|overflow(-[xy])?|position|width|height|max-width|max-height|min-height|background(-color)?|border-radius|display)$/;

type Luat = { tep: string; chon: string; thuocTinh: string[] };

/** Đọc luật lá của một tệp CSS (kể cả trong `@media` / `@supports`); bỏ khung hình `@keyframes`. */
function docLuat(tep: string): Luat[] {
  const css = readFileSync(resolve(process.cwd(), tep), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const ra: Luat[] = [];
  const ngan: string[] = [];
  let dem = "";
  for (const c of css) {
    if (c === "{") {
      ngan.push(dem.trim());
      dem = "";
    } else if (c === "}") {
      const dau = ngan.pop() ?? "";
      if (dem.trim() && !dau.startsWith("@") && !ngan.some((n) => n.startsWith("@keyframes"))) {
        const thuocTinh = dem
          .split(";")
          .map((d) => d.split(":")[0]!.trim().toLowerCase())
          .filter(Boolean);
        for (const chon of tachBoChon(dau)) ra.push({ tep, chon, thuocTinh });
      }
      dem = "";
    } else dem += c;
  }
  return ra;
}

/** Tách «a, b» ở dấu phẩy NGOÀI ngoặc (`:is(a, b)` giữ nguyên). */
function tachBoChon(dau: string): string[] {
  const ra: string[] = [];
  let sau = 0;
  let dem = "";
  for (const c of dau) {
    if (c === "(") sau++;
    if (c === ")") sau--;
    if (c === "," && sau === 0) {
      ra.push(dem.trim());
      dem = "";
    } else dem += c;
  }
  ra.push(dem.trim());
  return ra.filter(Boolean);
}

const TAT_CA = TEP_CSS.flatMap(docLuat);

function khop(el: Element, chon: string): boolean {
  try {
    return el.matches(chon);
  } catch {
    return false; // bộ chọn phần tử giả (`::before`, `::-webkit-…`) không khớp phần tử thật
  }
}

/** Lớp bọc như trang thật: `PubRoot` (`.sr-pub.page`) → vùng hành trình (`.dv2-hanh`). */
const trongTrang = (con: React.ReactNode, vung: string) => (
  <div className="sr-pub page theme-light">
    <div className={`${vung} ${LOP_GGD2}`}>{con}</div>
  </div>
);

const NAM = 2026;
const BAC_DEM_THU: ReadonlyArray<{ ten: string; bacHoc: BacHoc }> = [
  { ten: "mầm non", bacHoc: "MN" },
  { ten: "lớp 1", bacHoc: "1" },
  { ten: "lớp 2", bacHoc: "2" },
  { ten: "lớp 5", bacHoc: "5" },
];
const boCon = (bacHoc: BacHoc) => boDeChoKhach(engineThat, { vai: "HS", bacHoc, namSinh: namSinhDuKien(bacHoc, NAM), namNay: NAM }) as BoDeChoKhach;

const dungManCauHoi = (boDe: BoDeChoKhach) =>
  render(
    trongTrang(
      <LamBaiV2 phan="HS" boDe={boDe} traLoi={{}} cau={0} truoc={12} tong={12 + boDe.cauHoi.length} onTraLoi={() => {}} onCau={() => {}} onXongPhan={() => {}} onLui={() => {}} />,
      "dv2-hanh",
    ),
  );

describe("[GGD-DISC-CD-01] câu dẫn màn câu hỏi phần con không dính luật tạo khung", () => {
  it("đối chứng dương: bộ đọc CSS thấy khung ảnh dán — khung đó CÓ khớp luật ép tỉ lệ và cắt tràn", () => {
    render(trongTrang(<KhoiQuaLandingDisc boQua={boQuaDangBat("disc")!} />, "dv2-ld"));
    const khung = screen.getByTestId("disc-v2-qua-dan");
    const dinh = new Set(TAT_CA.filter((l) => khop(khung, l.chon)).flatMap((l) => l.thuocTinh));
    expect([...dinh]).toEqual(expect.arrayContaining(["aspect-ratio", "overflow", "position"]));
  });

  it("khung ảnh dán còn nguyên bố cục: mảnh nào cũng được đặt chỗ (đổi tên lớp không sót bộ chọn con)", () => {
    render(trongTrang(<KhoiQuaLandingDisc boQua={boQuaDangBat("disc")!} />, "dv2-ld"));
    const manh = Array.from(screen.getByTestId("disc-v2-qua-dan").children);
    expect(manh.length).toBeGreaterThanOrEqual(7);
    // Luật đặt chỗ nào của tệp CSS cũng phải có đích (bộ chọn sót tên cũ thì không khớp mảnh nào) và mảnh nào cũng có `left` + `top`.
    const thieu = manh.filter((m) => {
      const dinh = new Set(TAT_CA.filter((l) => khop(m, l.chon)).flatMap((l) => l.thuocTinh));
      return !(dinh.has("left") && dinh.has("top") && dinh.has("width"));
    });
    expect(thieu.map((m) => m.className)).toEqual([]);
  });

  // `Element.matches` không biết `@media`, nên một bộ chọn sót tên cũ có thể được luật ở bề rộng khác che mất ⇒ chặn thẳng theo tên.
  it("tên lớp `dv2-dan` chỉ còn của câu dẫn: luật nào dùng nó cũng nằm trong vùng hành trình và chỉ chỉnh chữ", () => {
    const dungTen = TAT_CA.filter((l) => /\.dv2-dan(?![-\w])/.test(l.chon));
    expect(dungTen.length).toBeGreaterThan(0);
    const la = dungTen.filter((l) => !/\.dv2-hanh \.dv2-dan$/.test(l.chon) || l.thuocTinh.some((t) => TAO_KHUNG.test(t)));
    expect(la.map((l) => `${l.tep} · ${l.chon}`)).toEqual([]);
  });

  it("đối chứng dương: ít nhất một bộ đề phần con có câu dẫn bỏ lửng", () => {
    const boLung = BAC_DEM_THU.filter((b) => /(…|\.\.\.)\s*$/.test(boCon(b.bacHoc).cauDan ?? ""));
    expect(boLung.map((b) => b.bacHoc)).toEqual(expect.arrayContaining(["MN", "1"]));
  });

  it.each(BAC_DEM_THU)("bộ $ten: dòng câu dẫn chỉ nhận luật chữ / khoảng cách", ({ bacHoc }) => {
    const boDe = boCon(bacHoc);
    expect(boDe.cauDan).toBeTruthy();
    dungManCauHoi(boDe);
    const dan = Array.from(screen.getByTestId("disc-v2-lam-bai").querySelectorAll("p")).filter((p) => p.textContent === boDe.cauDan);
    expect(dan).toHaveLength(1);
    const dinh = TAT_CA.filter((l) => khop(dan[0]!, l.chon));
    // Luật chữ của câu dẫn phải khớp được, nếu không thì phép đối chiếu này không nhìn thấy gì.
    expect(dinh.length).toBeGreaterThan(0);
    const pham = dinh.flatMap((l) => l.thuocTinh.filter((t) => TAO_KHUNG.test(t)).map((t) => `${l.tep} · ${l.chon} · ${t}`));
    expect(pham).toEqual([]);
  });
});
