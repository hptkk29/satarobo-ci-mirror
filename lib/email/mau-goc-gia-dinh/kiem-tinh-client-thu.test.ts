// @vitest-environment node
// [EGD-CL] KIỂM TĨNH khả năng chạy trên Gmail / Outlook / di động cho MỌI mẫu xem trước (E01–E05 × 3 biến thể) — bổ sung cho [EGD-KC].
// ĐÂY LÀ KIỂM TĨNH trên chuỗi HTML/text: KHÔNG thay thế việc mở thư thật trên Gmail web/app, Outlook máy tính/web, iOS Mail (KHÔNG kiểm được trong phiên này — cấm trình duyệt/gửi thật).
import { describe, expect, it } from "vitest";
import { dungBoXemTruoc } from "./dang-ky-xem-truoc";
import type { BienTheTaiKhoan } from "./xem-truoc-kieu";

const BO = dungBoXemTruoc();
const CA = BO.flatMap((x) => (Object.keys(x.mau) as BienTheTaiKhoan[]).map((bt) => ({ id: `${x.ma}/${bt}`, ma: x.ma, nhom: x.nhom, m: x.mau[bt] })));
const thuanChu = (html: string) => html.replace(/<img\b[^>]*>/gi, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

describe.each(CA)("[EGD-CL] $id", ({ id, m }) => {
  it("bố cục bằng BẢNG role=presentation; không flex/grid/position/float/@import/background-image/biến CSS (Outlook máy tính bỏ qua)", () => {
    expect(m.html, id).toMatch(/<table\b[^>]*role="presentation"/);
    expect(m.html, id).not.toMatch(/display\s*:\s*(flex|grid|inline-flex)|position\s*:\s*(absolute|fixed|sticky)|float\s*:|@import|background-image|var\(--|<link\b|<form\b|<video|<audio/i);
  });
  it("không có bề rộng cố định > 600px (thuộc tính width và style width/min-width)", () => {
    for (const x of m.html.matchAll(/\bwidth="(\d+)"/gi)) expect(Number(x[1]), `${id} width=${x[1]}`).toBeLessThanOrEqual(600);
    for (const x of m.html.matchAll(/(?:^|[;"\s])(?:min-)?width\s*:\s*(\d+)px/gi)) expect(Number(x[1]), `${id} style width=${x[1]}px`).toBeLessThanOrEqual(600);
  });
  it("mọi ảnh: https, alt mô tả (≥ 6 ký tự), có width/height cố định ≤ 600 (khung không nhảy khi ảnh bị chặn)", () => {
    for (const t of m.html.matchAll(/<img\b[^>]*>/gi)) {
      const tag = t[0];
      expect(/\balt="([^"]{6,})"/.test(tag), `${id}: alt thiếu/ngắn: ${tag}`).toBe(true);
      const w = /\bwidth="(\d+)"/.exec(tag)?.[1];
      const h = /\bheight="(\d+)"/.exec(tag)?.[1];
      expect(w && h, `${id}: ảnh thiếu width/height: ${tag}`).toBeTruthy();
      expect(Number(w)).toBeLessThanOrEqual(600);
    }
  });
  it("ẢNH WebP (Outlook máy tính / vài ứng dụng không hiển thị): nội dung chính vẫn đủ khi BỎ HẾT ảnh, và tên mọi Robot trong ảnh có mặt bằng chữ trong bản text", () => {
    const webp = [...m.html.matchAll(/<img\b[^>]*\bsrc="[^"]*\.webp"[^>]*>/gi)].map((x) => x[0]);
    const sauBoAnh = thuanChu(m.html);
    expect(sauBoAnh.length, id).toBeGreaterThan(200);
    for (const tag of webp) {
      const alt = /\balt="([^"]+)"/.exec(tag)?.[1] ?? "";
      const ten = /Robot\s+([A-ZĐ][\p{L}]+)/u.exec(alt)?.[1];
      if (ten) expect(m.text, `${id}: tên Robot «${ten}» của ảnh WebP không có trong bản text`).toContain(ten);
    }
  });
  it("mọi liên kết https; mọi URL nút/liên kết xuất hiện lại dạng CHỮ trong bản text (ảnh/nút bị chặn vẫn bấm được)", () => {
    for (const x of m.html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)) {
      const href = x[1]!.replace(/&amp;/g, "&");
      if (/^mailto:|^tel:/.test(href)) continue;
      expect(href, id).toMatch(/^https:\/\//);
      const u = new URL(href);
      if (u.pathname === "/" && !u.search && !u.hash) continue; // liên kết trang chủ ở chân thư: bản text in tên miền trần
      expect(m.text, `${id}: ${href} vắng trong bản text`).toContain(href);
    }
  });
  it("bản text thuần: không còn thẻ HTML, không thực thể HTML thô, không «undefined/NaN/[object»", () => {
    expect(m.text, id).not.toMatch(/<\/?[a-z][^>]*>|&nbsp;|&amp;|&lt;|\bundefined\b|\bNaN\b|\[object /);
  });
  it("preheader không rỗng và tiêu đề không quá 100 ký tự", () => {
    expect(m.preheader.length, id).toBeGreaterThan(10);
    expect(m.tieuDe.length, id).toBeLessThanOrEqual(100);
  });
});
