// [HF5-W5-E01] CTA «Xem các bộ quà khác» của thư hồ sơ DISC (E01) về `/goc-gia-dinh` theo môi trường (ĐẢO HF5 §3, Owner 19/12/2026) — chỉ dựng mẫu, không gửi.
import { describe, expect, it } from "vitest";
import { mauThuHoSo } from "./email-ho-so-mau";
import { KQ_DISC_GIA_DAY_DU } from "@/lib/email/mau-goc-gia-dinh/kq-disc-gia";

describe("[FA-W1-E01] nối E01 kết quả vào adapter — chỉ mock/dựng mẫu, không gửi", () => {
  const goc = "https://test.satarobo.vn";
  const co = { link: `${goc}/disc/xem#v2.a.bbbbbbbbbbbbbbbbbbbb`, hetHan: new Date("2026-12-16T16:59:00Z"), goc };
  it("có kết quả + email đã xác minh ⇒ thư hiển thị điểm thật", () => {
    const m = mauThuHoSo({ ...co, ketQua: KQ_DISC_GIA_DAY_DU, emailDaXacMinh: true });
    expect(m.text).toContain("Chủ động (Rô Xung Phong): 72/100");
    expect(m.html).not.toMatch(/<script|<svg/i);
  });
  it("email CHƯA xác minh (hoặc vắng cờ) ⇒ vẫn là thư liên kết, KHÔNG có điểm của trẻ", () => {
    for (const x of [{ ketQua: KQ_DISC_GIA_DAY_DU, emailDaXacMinh: false }, { ketQua: KQ_DISC_GIA_DAY_DU }]) {
      const m = mauThuHoSo({ ...co, ...x });
      expect(m.text).not.toContain("/100");
      expect(m.text).toContain(co.link);
    }
  });
  it("không truyền gì thêm ⇒ hành vi cũ", () => {
    expect(mauThuHoSo(co).text).toContain(co.link);
  });
});

const HET_HAN = new Date("2026-12-16T16:59:00Z");
const dung = (goc: string) => mauThuHoSo({ link: `${goc}/disc/xem#v2.a.bbbbbbbbbbbbbbbbbbbb`, hetHan: HET_HAN, goc });

describe("[HF5-W5-E01] E01 — CTA quà [ĐẢO 19/12/2026: về /goc-gia-dinh, không vào Cổng PH]", () => {
  it("[ĐẢO 19/12/2026] gốc TEST ⇒ https://test.satarobo.vn/goc-gia-dinh; KHÔNG còn vào Cổng PH", () => {
    const m = dung("https://test.satarobo.vn");
    expect(m.text).toContain("Xem các bộ quà khác: https://test.satarobo.vn/goc-gia-dinh");
    expect(m.html).toContain('href="https://test.satarobo.vn/goc-gia-dinh"');
    expect(m.html + m.text).not.toMatch(/qua-tang|hocvien\.satarobo\.vn|callbackUrl/);
  });
  it("[ĐẢO 19/12/2026] gốc PROD ⇒ https://satarobo.vn/goc-gia-dinh (không còn hocvien.satarobo.vn/qua-tang)", () => {
    const m = dung("https://satarobo.vn");
    expect(m.html).toContain('href="https://satarobo.vn/goc-gia-dinh"');
    expect(m.html + m.text).not.toMatch(/qua-tang|hocvien\.satarobo\.vn|callbackUrl/);
  });
  it("gốc chưa đo (không phải satarobo.vn/test) ⇒ khối quà BẮT BUỘC của E01 lùi về trang thật /goc-gia-dinh, thư hồ sơ KHÔNG hỏng", () => {
    const m = dung("https://x.test");
    expect(m.text).toContain("Xem các bộ quà khác: https://x.test/goc-gia-dinh");
  });
});
