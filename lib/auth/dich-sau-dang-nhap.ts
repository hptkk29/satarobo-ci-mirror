import { sanitizeCallbackUrl } from "@/lib/auth/route-policy";

/** Trang mặc định sau đăng nhập; `proxy.ts` đưa tiếp về đúng khu theo vai. */
export const DICH_MAC_DINH = "/dashboard";

/** Dài hơn thế là dị thường (Location phải gọn, và tránh bị chặn ở proxy/trình duyệt). */
const DO_DAI_TOI_DA = 2048;

const GOC_GIA = "http://dich.invalid";

/**
 * `callbackUrl` (từ URL hoặc ô ẩn của biểu mẫu — người dùng sửa được) → đích AN TOÀN, tương đối, đã percent-encode.
 *
 * Kết quả luôn thoả: bắt đầu bằng đúng MỘT dấu `/`, chỉ ký tự ASCII (nên đưa thẳng vào header `Location` không ném
 * lỗi ngoài Latin-1), không backslash, không ký tự điều khiển, ≤ 2048 ký tự. Không thoả ⇒ `DICH_MAC_DINH`.
 *
 * Vì sao phải chuẩn hoá qua `URL` rồi KIỂM LẠI: `/a/..//host-la` đi qua `sanitizeCallbackUrl` (không bắt đầu bằng `//`)
 * nhưng sau khi gỡ dấu chấm thành `//host-la` — protocol-relative, tức mở chuyển hướng ra ngoài site.
 * Ký tự điều khiển / backslash do `sanitizeCallbackUrl` chặn (xem `[ORD-01]`).
 */
export function dichSauDangNhap(tho: unknown): string {
  if (typeof tho !== "string" || tho === "" || tho.length > DO_DAI_TOI_DA) return DICH_MAC_DINH;
  if (sanitizeCallbackUrl(tho) !== tho) return DICH_MAC_DINH;

  let u: URL;
  try {
    u = new URL(tho, GOC_GIA);
  } catch {
    return DICH_MAC_DINH;
  }
  if (u.origin !== GOC_GIA) return DICH_MAC_DINH;

  const ra = u.pathname + u.search;
  if (ra.length > DO_DAI_TOI_DA) return DICH_MAC_DINH;
  if (!ra.startsWith("/") || ra.startsWith("//") || ra.includes("\\")) return DICH_MAC_DINH;
  if (/[^\x21-\x7e]/.test(ra)) return DICH_MAC_DINH;
  return ra;
}
