import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * [XT-MM] Màn Đăng nhập V3 nằm gọn MỘT MÀN (Owner 25/12/2026 «trang đăng nhập chỉ nằm trong 1 màn, không bị kéo lên xuống, responsive»).
 * Lưới tĩnh trên CSS — bố cục thật đo bằng trình duyệt (số ghi trong PR) và e2e [BC-03].
 */
const css = readFileSync(join(process.cwd(), "components/public/v3/ui/pub3-xac-thuc.css"), "utf8").replace(/\r\n/g, "\n");

/** Thân của khối @media có điều kiện đúng `dk` (đếm ngoặc, không dựa thụt dòng). */
function khoi(dk: string): string {
  const dau = css.indexOf(`@media ${dk} {`);
  if (dau < 0) throw new Error(`không thấy @media ${dk}`);
  let sau = 0;
  for (let i = css.indexOf("{", dau); i < css.length; i++) {
    if (css[i] === "{") sau++;
    else if (css[i] === "}" && --sau === 0) return css.slice(dau, i + 1);
  }
  throw new Error(`@media ${dk} không đóng ngoặc`);
}

describe("[XT-MM] khung xác thực V3 — một màn, không cuộn dọc", () => {
  it("[XT-MM-01] bỏ zoom ≥1920px cho khung xác thực (zoom nhân cả 100vh ⇒ trang cao hơn khung nhìn)", () => {
    const khung = readFileSync(join(process.cwd(), "app/(public)/pub-design/pub3-khung.css"), "utf8");
    expect(khung).toMatch(/\.page:has\(\[data-pub3="xac-thuc"\]\)\s*\{\s*zoom:\s*1;\s*--pz:\s*1;\s*\}/);
    // Khung phải tự nạp tệp đó và mang đúng dấu `data-pub3="xac-thuc"` — thiếu một trong hai thì luật không có hiệu lực.
    const tsx = readFileSync(join(process.cwd(), "components/public/v3/trang/khung-xac-thuc-v3.tsx"), "utf8");
    expect(tsx).toContain('import "@/app/(public)/pub-design/pub3-khung.css"');
    expect(tsx).toContain('data-pub3="xac-thuc"');
  });

  it("[XT-MM-02] khung cao theo khung nhìn ĐỘNG (100dvh sau 100vh dự phòng), không khoá chiều cao cứng", () => {
    const khung = css.slice(css.indexOf(".page .pub3.pub-xt {"), css.indexOf("/* ── Cột ảnh"));
    expect(khung).toMatch(/min-height:\s*100vh;\s*min-height:\s*100dvh;/);
    expect(khung).not.toMatch(/[^-]height:\s*100d?vh/);
  });

  it("[XT-MM-03] desktop: linh vật, tiêu đề, lề co theo chiều cao khung nhìn; thẻ biểu mẫu canh giữa dọc", () => {
    const k = khoi("(min-width: 1024px)");
    expect(k).toMatch(/\.pub-xt-anh-hinh \{[^}]*width:\s*min\(300px, 44%, 30vh\)/);
    expect(k).toMatch(/\.pub-xt-anh-h \{[^}]*font-size:\s*clamp\([^;]*vh[^;]*\)/);
    expect(k).toMatch(/\.pub-xt-h1 \{[^}]*font-size:\s*clamp\([^;]*vh[^;]*\)/);
    expect(k).toMatch(/\.pub-xt-the-vung \{[^}]*padding-block:\s*clamp\(/);
    expect(k).toMatch(/\.pub-xt-the \{[^}]*margin-block:\s*auto/);
  });

  it("[XT-MM-04] desktop thấp: ẩn dần mô tả rồi ba điểm lợi của cột ảnh — KHÔNG ẩn gì của biểu mẫu", () => {
    expect(khoi("(min-width: 1024px) and (max-height: 799.98px)")).toContain(".pub-xt-anh-mo-ta { display: none; }");
    expect(khoi("(min-width: 1024px) and (max-height: 599.98px)")).toContain(".pub-xt-diem { display: none; }");
    for (const lop of ["pub-xt-the", "pub-xt-bieu-mau", "pub-xt-mo-ta", "pub-xt-chan", "pub-xt-ghi-nho", "pub-xt-phap", "pub-xt-bar"]) {
      expect(css, lop).not.toMatch(new RegExp(`\\.${lop}[ ,][^{}]*\\{[^}]*display:\\s*none`));
    }
  });

  it("[XT-MM-05] một cột: dải ảnh thu gọn khi màn thấp, và nhường chỗ hẳn cho biểu mẫu dưới 760px cao", () => {
    const gon = khoi("(max-width: 1023.98px) and (max-height: 1079.98px)");
    expect(gon).toMatch(/\.pub-xt-anh \{[^}]*min-height:\s*100px/);
    expect(gon).toMatch(/\.pub-xt-anh-hinh \{[^}]*width:\s*72px/);
    expect(khoi("(max-width: 1023.98px) and (max-height: 759.98px)")).toContain(".pub-xt-anh { display: none; }");
  });

  it("[XT-MM-07] có nút Google: màn thấp nén khoảng cách, CHỈ khi khối Google có mặt (vắng ⇒ bố cục cũ không đổi)", () => {
    const k = khoi("(min-width: 1024px) and (max-height: 799.98px), (max-width: 1023.98px) and (max-height: 839.98px)");
    const chon = [...k.slice(k.indexOf("{") + 1).matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1]!.split(",").map((s) => s.trim()));
    expect(chon.length).toBeGreaterThan(5);
    for (const s of chon) expect(s).toContain(".pub-xt:has(.pub-xt-khoi-google)");
    expect(k).not.toContain("display: none");
  });

  it("[XT-MM-06] không tạo vùng cuộn thứ hai, không ghim dải pháp lý (lưới e2e [BC-03])", () => {
    expect(css).not.toMatch(/overflow(-y)?:\s*(auto|scroll)/);
    expect(css).not.toMatch(/position:\s*(fixed|sticky)/);
  });
});
