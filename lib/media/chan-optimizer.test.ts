// @vitest-environment node
import { describe, expect, it } from "vitest";
import { chanAnhKhoQuaOptimizer, TIEN_TO_KHO_BI_CHAN, urlTroVaoKhoAnh } from "./chan-optimizer";
import { TIEN_TO_ANH_ADMIN, TIEN_TO_ANH_KHO } from "./url-anh";

const KHOA = "news/ab/" + "c".repeat(32) + ".webp";
const BS = String.fromCharCode(92);

describe("chặn hẹp /_next/image → route kho ảnh tin tức (kiểm toán L5 #1356 vòng 4 mục 4)", () => {
  it("danh sách tiền tố bị chặn KHỚP đúng hằng route của url-anh.ts (route kho đổi chỗ mà quên chặn ⇒ đỏ)", () => {
    expect([...TIEN_TO_KHO_BI_CHAN].map((p) => `${p}/`)).toEqual([TIEN_TO_ANH_KHO, TIEN_TO_ANH_ADMIN]);
  });

  it("[CẤY-ĐỎ] URL trỏ vào route kho ⇒ CHẶN, dưới mọi cách viết", () => {
    const bi = [
      `/api/news-media/${KHOA}`,
      `/api/news-media/${KHOA}?v=1`,
      `/api/admin/news/media/${KHOA}`,
      `/API/News-Media/${KHOA}`, // hoa/thường
      `/api%2Fnews-media%2F${KHOA}`, // %-mã hoá đường dẫn
      `/api/news%2Dmedia/${KHOA}`, // %-mã hoá một ký tự
      encodeURIComponent(`/api/news-media/${KHOA}`), // mã hoá cả chuỗi (giá trị còn %-escape sau khi tách tham số)
      `%252Fapi%252Fnews-media%252F${KHOA}`, // mã hoá chồng 2 lớp
      `/x/../api/news-media/${KHOA}`, // dot-segment
      `/x/%2e%2e/api/news-media/${KHOA}`,
      `/./api/news-media/${KHOA}`,
      `/api//news-media//${KHOA}`, // dấu // thừa
      ["", "api", "news-media", KHOA].join(BS), // backslash thay cho "/"
      `\t/api/news-media/${KHOA}`, // ký tự điều khiển đầu chuỗi
      `/api/news-med\tia/${KHOA}`, // tab giữa chuỗi bị URL parser bỏ
      `https://satarobo.vn/api/news-media/${KHOA}`, // tuyệt đối
      `//evil.example/api/news-media/${KHOA}`, // protocol-relative (Next cũng từ chối, ta chặn sớm)
      `/api/news-media`, // chính tiền tố
      "/api/news-media/%zz", // %-escape hỏng ⇒ fail-closed
    ];
    for (const u of bi) expect(urlTroVaoKhoAnh(u), JSON.stringify(u)).toBe(true);
  });

  it("URL KHÁC (ảnh V2, CDN, ảnh tĩnh, cùng tiền tố chữ nhưng khác đường dẫn) ⇒ KHÔNG chặn — không làm hỏng ảnh dùng chung", () => {
    const ok = [
      "/images/hero-v2.webp",
      "/uploads/a.png?x=1",
      "/_next/static/media/logo.png",
      "https://cdn.satarobo.vn/news-media/a.png", // CDN: không phải route kho cục bộ
      "https://images.unsplash.com/photo-1?w=800",
      "/api/news-media-khac/a.png", // chỉ khác hậu tố tên (không phải "news-media/")
      "/api/admin/news/medias/a.png",
      "/khoa-hoc/api/news-media/a.png", // tiền tố không ở gốc đường dẫn
    ];
    for (const u of ok) expect(urlTroVaoKhoAnh(u), u).toBe(false);
  });

  it("[HỒI QUY vòng 5] ảnh V2 hợp lệ có %25 / %-escape trong QUERY hoặc trong tên tệp ⇒ KHÔNG chặn (query không bị giải mã; vòng giải mã sau hỏng không bị coi là tấn công)", () => {
    const ok = [
      "/images/hero-v2.webp?v=100%25",
      "/images/hero-v2.webp?v=a%2525b&w=100%25",
      "/images/hero-v2.webp?token=%2Fapi%2Fnews-media%2Fx", // query CHỨA đường dẫn kho nhưng pathname là ảnh V2 ⇒ không đụng
      "/images/100%25-off.png", // %25 trong PATHNAME: giải mã vòng 2 hỏng ⇒ dừng, không chặn
      "/images/a%2520b.png",
      "https://cdn.satarobo.vn/a.png?x=%25%25",
      "/images/%E1%BB%8F.png", // UTF-8 hợp lệ
    ];
    for (const u of ok) expect(urlTroVaoKhoAnh(u), u).toBe(false);
  });

  it("các ca chặn cũ vẫn 400 khi có query kèm theo; %-escape hỏng ở vòng ĐẦU ⇒ fail-closed", () => {
    for (const u of [`/api/news-media/${KHOA}?v=100%25`, `/api%2Fnews-media%2F${KHOA}?x=1#f`, `/api/news-media%3Fx=1`, `/api/admin/news/media/${KHOA}?%25`, "/images/%zz.png"]) {
      expect(urlTroVaoKhoAnh(u), u).toBe(true);
    }
  });

  it("nhiều giá trị url: chặn nếu BẤT KỲ giá trị nào trỏ vào kho; không có url ⇒ không chặn (Next tự báo 400 thiếu tham số)", () => {
    expect(chanAnhKhoQuaOptimizer(["/ok.png", `/api/news-media/${KHOA}`])).toBe(true);
    expect(chanAnhKhoQuaOptimizer(["/ok.png", "/ok2.png"])).toBe(false);
    expect(chanAnhKhoQuaOptimizer([])).toBe(false);
  });
});
