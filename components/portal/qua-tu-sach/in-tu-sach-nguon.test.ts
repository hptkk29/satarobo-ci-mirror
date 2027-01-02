/**
 * [HF6-W3-IN] CSS IN của quà Tủ sách trong khung kho Cổng PH; các tệp CSS Public liệt kê dưới đây vẫn không có @media print / @page.
 * [ĐẢO HF4/HF5-F3 — Owner 19/12/2026] Public có MỘT ngoại lệ: `tu-sach-qua-in.css` của worksheet «30 thử thách», mọi luật khoá sau cờ
 * `html[data-tsq-in]` do nút In đặt — canh ở `components/public/goc-gia-dinh/qua/tu-sach/in-worksheet.test.tsx`.
 * Đọc nguồn thật của tệp CSS (không dựng giao diện).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const doc = (p: string) => readFileSync(p, "utf8");
const PUBLIC = [
  "app/(public)/pub-design/tu-sach-qua.css",
  "app/(public)/pub-design/tu-sach-tro-choi.css",
  "app/(public)/pub-design/goc-gia-dinh-qua.css",
  "app/(public)/pub-design/goc-gia-dinh-mo-qua.css",
];
const CONG = doc("components/portal/qua-tu-sach/in-tu-sach-cong.css");

describe("[HF6-W3-IN-01] CSS in KHÔNG ở Public", () => {
  it.each(PUBLIC)("%s không có @media print / @page", (p) => {
    const css = doc(p);
    expect(css).not.toMatch(/@media\s+print/);
    expect(css).not.toMatch(/@page/);
  });
  it("khung kho không bị Public nạp: renderer Public không import CSS in của kho", () => {
    for (const t of ["trang-a4.tsx", "xem-tung-to.tsx", "robot-giay.tsx", "thu-thach.tsx", "stem.tsx", "khong-may-tinh.tsx", "tro-choi-mo-rong.tsx"]) {
      expect(doc(`components/public/goc-gia-dinh/qua/tu-sach/${t}`), t).not.toMatch(/qua-tu-sach|in-tu-sach-cong/);
    }
  });
});

describe("[HF6-W3-IN-02] CSS in của kho: phạm vi .qts-cong, giữ dàn trang gốc", () => {
  it("có @media print, A4 lề 12mm, mỗi trang một tờ, ô lưới 7,6 mm, cỡ chữ pt", () => {
    expect(CONG).toMatch(/@media print\{/);
    expect(CONG).toContain("@page{size:A4;margin:12mm}");
    expect(CONG).toContain(".qts-cong .ggd-trang-in{border:0;border-radius:0;padding:0;margin:0;max-width:none;break-after:page");
    expect(CONG).toContain(".qts-cong .tsq-o{width:7.6mm;height:7.6mm}");
    expect(CONG).toContain(".qts-cong .tsq{font-size:10.5pt;line-height:1.4}");
  });
  it("mọi luật ẩn trang chỉ bật khi trang có khung .qts-cong; không selector Public", () => {
    const khoiIn = CONG.slice(CONG.indexOf("@media print{"), CONG.indexOf("/* Nút «In»"));
    expect(khoiIn).not.toMatch(/\.page\b|ggd-vung-in/);
    expect(khoiIn).toContain("body:has(.qts-cong) *:not(.qts-cong):not(.qts-cong *):not(:has(.qts-cong)){display:none!important}");
    // không có luật toàn cục `body *{display:none}` hay ẩn không điều kiện
    expect(khoiIn).not.toMatch(/(^|\n)\s*body \*\s*\{display:none/);
  });
  it("trình xem từng tờ: bản in hiện đủ mọi tờ, ẩn cột số trang và nút chuyển", () => {
    expect(CONG).toContain(".qts-cong .tsq-cac-to>.ggd-trang-in{display:block!important");
    expect(CONG).toContain(".qts-cong .tsq-xem .tsq-rail,.qts-cong .tsq-xem .tsq-dung,.qts-cong .tsq-xem .tsq-truoc-sau{display:none!important}");
  });
});

describe("[GGD-QA2812-WS] trình xem từng tờ trong Cổng PH không bóp cột nút", () => {
  it("màn rộng: hai cột, thanh nút nằm trên tờ A4; luật không áp khi in", () => {
    const khung = doc("components/portal/qua-tu-sach/khung-qua-tu-sach.css");
    const khoi = khung.slice(khung.indexOf("@media screen and (min-width:1024px){"));
    expect(khoi).toContain(".page.qts-cong .tsq-xem{grid-template-columns:56px minmax(0,794px)");
    for (const lop of ["tsq-hanh", "tsq-cac-to", "tsq-dung"]) expect(khoi).toContain(`.page.qts-cong .tsq-xem .${lop}{grid-column:2;`);
    expect(khoi).not.toContain("grid-column:3");
  });
});
