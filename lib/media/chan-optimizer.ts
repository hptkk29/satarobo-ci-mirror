// lib/media/chan-optimizer.ts — CHẶN HẸP đường `/_next/image?url=<route kho ảnh tin tức>` (kiểm toán L5 #1356 vòng 4, mục 4).
//
// Vì sao: ảnh kho cục bộ render `unoptimized` (xem url-anh.ts) để gỡ bài có hiệu lực ≤ 60 giây. Nhưng `/_next/image` là điểm cuối công khai: ai gọi
// `/_next/image?url=/api/news-media/news/ab/<khoá>.webp&w=640&q=75` thì optimizer của Next tải ảnh từ route kho rồi GIỮ biến thể tới
// `max(max-age nguồn, minimumCacheTTL = 14400 s)` ⇒ ảnh của bài đã gỡ vẫn phát tới 4 giờ. KHÔNG đổi `images.*` toàn site (ảnh V2 dùng chung) — chỉ từ chối
// đúng các URL trỏ vào route kho (400), ở `proxy.ts` (đường này trước đây KHÔNG qua proxy vì matcher loại `_next/image`; nay có một mục matcher riêng).
//
// Hàm thuần: nhận các giá trị tham số `url`, trả `true` ⇒ phải CHẶN. Fail-closed: không phân tích được ⇒ chặn. CHỈ so PATHNAME (đã chuẩn hoá); query không bị giải mã/so khớp.
// Cố ý KHÔNG import `url-anh.ts` (kéo theo content-schema/zod vào bundle proxy chạy ở MỌI yêu cầu ảnh); test chan-optimizer.test.ts ghim hai danh sách này bằng đúng hằng của url-anh.
export const TIEN_TO_KHO_BI_CHAN = ["/api/news-media", "/api/admin/news/media"] as const;
const TIEN_TO_CHAN = TIEN_TO_KHO_BI_CHAN;

const BASE = "http://n.invalid";
const TOI_DA_VONG_GIAI_MA = 4;

/**
 * Chuẩn hoá RIÊNG pathname của một giá trị `url` (query KHÔNG bị đụng — ảnh V2 hợp lệ có thể có `%25`… trong query; kiểm toán L5 #1356 vòng 5 mục 4):
 * phân tích thành URL (gộp dot-segment, bỏ tab/xuống dòng, `\` ⇒ `/`; URL tuyệt đối/`//host/…` vẫn lấy được pathname) → giải mã %-escape CỦA PATHNAME tới điểm cố định
 * (tối đa 4 vòng; mỗi vòng gộp `/`,`\` liên tiếp rồi phân tích lại để gộp dot-segment và cắt ở `?`/`#` mới lộ ra). `null` = không phân tích được ⇒ chặn.
 * Vòng ĐẦU giải mã hỏng (`%zz`) ⇒ `null`; vòng SAU hỏng (vd. `/images/100%25.png` → `/images/100%.png`) ⇒ dừng ở kết quả tốt cuối — đó là ảnh hợp lệ, không phải bị che giấu.
 */
function chuanHoaPathname(raw: string): string | null {
  let p: string;
  try {
    p = new URL(raw, BASE).pathname;
  } catch {
    return null;
  }
  for (let i = 0; i < TOI_DA_VONG_GIAI_MA; i++) {
    let d: string;
    try {
      d = decodeURIComponent(p);
    } catch {
      if (i === 0) return null;
      break;
    }
    if (d === p) break;
    try {
      p = new URL(d.replace(/[\u005c/]+/g, "/"), BASE).pathname;
    } catch {
      return null;
    }
  }
  return p.replace(/\/{2,}/g, "/").toLowerCase();
}

/** Một giá trị `url` của `/_next/image` có trỏ vào route kho ảnh tin tức (dưới mọi cách viết của PATHNAME: %-mã hoá chồng, `..`, `//`, `\`, tuyệt đối)? */
export function urlTroVaoKhoAnh(raw: string): boolean {
  const p = chuanHoaPathname(raw);
  if (p === null) return true; // không phân tích được ⇒ fail-closed
  return TIEN_TO_CHAN.some((t) => p === t || p.startsWith(`${t}/`));
}

/** `true` ⇒ chặn yêu cầu `/_next/image` này. Nhiều giá trị `url` (Next cũng từ chối) ⇒ chặn nếu BẤT KỲ giá trị nào trỏ vào kho. */
export function chanAnhKhoQuaOptimizer(values: readonly string[]): boolean {
  return values.some(urlTroVaoKhoAnh);
}
