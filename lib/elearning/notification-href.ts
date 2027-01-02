// lib/elearning/notification-href.ts — đổi href của thông báo sang đường chạy ĐƯỢC trên khu học tập nội bộ.
//
// Chuông thông báo dùng chung API với admin, nên href trong DB phần lớn viết theo đường ADMIN clean-URL
// ("/classes/…", "/don-tu"). Điều hướng thẳng trên host e-learning là bị route-policy đá về trang chủ — bấm mà
// không đi đâu (đúng lỗi 19/08 mà `lib/teacher/notification-href.ts` đã vá cho site GV). Cùng nguyên tắc:
//   • href thuộc khu học tập (`/elearning/…`, hoặc URL tuyệt đối của host e-learning) ⇒ giữ, đổi về dạng
//     có tiền tố `/elearning` (chạy đúng cả trên host thật lẫn localhost/preview);
//   • mọi thứ khác ⇒ `null`: bản chuông hiện chữ, KHÔNG gắn link chết.
//
// THUẦN — test được bằng Vitest.

// Địa chỉ CHÍNH THỨC là `<gốc>/elearning/…` (`lib/auth/hosts.ts`). Host `e-learning.satarobo.vn` CHỈ còn được ĐỌC để các thông
// báo đã lưu trong DB trước 07/12/2026 (href tuyệt đối cũ) vẫn bấm được — không bao giờ được SINH ra nữa (lưới `[EL-URL-*]`).
const HOST_CU = "e-learning.satarobo.vn";
const HOST_CHINH = new Set(["satarobo.vn", "www.satarobo.vn", "test.satarobo.vn"]);

function coTienTo(p: string): string {
  if (p === "/" || p === "") return "/elearning";
  return p === "/elearning" || p.startsWith("/elearning/") ? p : `/elearning${p}`;
}

export function elearningHref(href: string | null): string | null {
  if (!href) return null;
  if (/^https?:\/\//i.test(href)) {
    try {
      const u = new URL(href);
      // Chỉ tin host của khu này; URL tuyệt đối tới host khác ⇒ null.
      if (u.hostname === HOST_CU) return coTienTo(u.pathname) + u.search; // clean URL cũ: `/hoc/x` ⇒ `/elearning/hoc/x`
      if (HOST_CHINH.has(u.hostname) && (u.pathname === "/elearning" || u.pathname.startsWith("/elearning/"))) {
        return u.pathname + u.search; // host chính: BẮT BUỘC đã có tiền tố `/elearning` (đường khác là của site khác)
      }
      return null;
    } catch {
      return null;
    }
  }
  const [path = ""] = href.split("?");
  if (path === "/elearning" || path.startsWith("/elearning/")) return href;
  return null;
}
