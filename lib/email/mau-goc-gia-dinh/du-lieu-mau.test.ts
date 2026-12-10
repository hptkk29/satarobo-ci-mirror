// @vitest-environment node
// Ca [EGD-XT-*] — bộ xem trước cố định: nhìn như thư thật (không placeholder kỹ thuật), không dữ liệu thật.
import { describe, expect, it } from "vitest";
import { boXemTruocEmail, DANH_SACH_XEM_TRUOC } from "./du-lieu-mau";

describe("[EGD-XT-01] bộ xem trước", () => {
  const bo = boXemTruocEmail();
  it("đủ 6 thư, đúng thứ tự danh sách", () => {
    expect(Object.keys(bo)).toEqual(DANH_SACH_XEM_TRUOC.map((d) => d.ma));
  });
  it("không có chữ placeholder kỹ thuật / miền ví dụ / token giả lộ liễu", () => {
    for (const [ma, m] of Object.entries(bo)) {
      const gop = `${m.tieuDe}\n${m.preheader}\n${m.html}\n${m.text}`;
      expect(gop, ma).not.toMatch(/example\.|\.test\b|MAU|KHONG|không dùng được|TODO|placeholder|lorem|xxx/i);
    }
  });
  it("mọi liên kết nút ở miền satarobo.vn (hoặc bản đồ), không dẫn tới hồ sơ thật (chỉ #…)", () => {
    for (const m of Object.values(bo)) {
      for (const h of [...m.html.matchAll(/href="(https:\/\/[^"]+)"/g)].map((x) => x[1]!)) {
        expect(h).toMatch(/^https:\/\/((www\.)?satarobo\.vn|hocvien\.satarobo\.vn|www\.google\.com\/maps)/);
      }
    }
    expect(bo.e01.html).toContain("https://satarobo.vn/disc/xem#");
    expect(bo.e01.html).not.toMatch(/disc\/xem\?/);
  });
  it("CTA E02/E03 trỏ tới trang quà CÓ THẬT (không /suc-khoe/xem, /tu-sach/xem đã 404)", () => {
    expect(bo.e02.html).toContain("https://satarobo.vn/goc-gia-dinh/qua/suc-khoe");
    expect(bo.e02b.html).toContain("https://satarobo.vn/goc-gia-dinh/qua/suc-khoe");
    expect(bo.e03.html).toContain("https://satarobo.vn/goc-gia-dinh/qua/tu-sach");
    for (const m of Object.values(bo)) expect(m.html + m.text).not.toMatch(/\/(suc-khoe|tu-sach)\/xem/);
  });
  it("ngày mẫu đúng thứ (05/12/2026 là Thứ Bảy)", () => {
    expect(new Date("2026-12-05T12:00:00Z").getUTCDay()).toBe(6);
    expect(bo.e05.text).toContain("Thứ Bảy 05/12/2026");
  });
});
