/**
 * «Ghi nhớ đăng nhập trên thiết bị này» (Owner 24/12/2026 «Làm thật»): BỎ tích ⇒ phiên hết khi đóng trình duyệt; TÍCH ⇒ như cũ (30 ngày).
 *
 * Vì sao KHÔNG làm bằng cách bỏ `Expires` khỏi cookie phiên: Auth.js (0.41.2, chiến lược JWT) ĐẶT LẠI cookie phiên kèm `Expires` mới ở MỖI
 * lần đọc phiên — proxy chép Set-Cookie đó ra mọi phản hồi (đo dev 24/12: `/robots.txt` trả `authjs.session-token=…; Expires=+30 ngày`).
 * Bỏ hạn lúc đăng nhập thì request kế tiếp gắn lại 30 ngày, và còn phải vá ở mọi chỗ phát cookie (proxy, handlers, POST thuần, cookie chia mảnh).
 *
 * Cách làm: một cookie ĐÁNH DẤU không hạn (cookie phiên trình duyệt) mang nonce ngẫu nhiên; JWT chỉ giữ BĂM SHA-256 của nonce (claim `phienTam`).
 * Callback `jwt` — cửa mà MỌI lần đọc phiên đều đi qua (proxy, RSC, route handler, `/api/auth/session`; đo dev: `cookies()` đọc được cả trong proxy)
 * — so băm; vắng / lệch cookie ⇒ trả `null` ⇒ Auth.js xoá cookie phiên (fail-closed). Đóng trình duyệt ⇒ cookie đánh dấu mất ⇒ JWT bị từ chối.
 * JWT KHÔNG có claim (tích «Ghi nhớ», hoặc phiên cũ trước tính năng) ⇒ không kiểm gì — y hệt hành vi cũ, không ai bị đăng xuất hàng loạt.
 *
 * Giới hạn (nói rõ với Owner): trình duyệt bật «khôi phục phiên làm việc» giữ lại cả cookie phiên ⇒ «hết khi đóng» là hết sức có thể, không tuyệt đối.
 */
import { cookies } from "next/headers";

export { laPhienTam, TRUONG_CO_CHON, TRUONG_GHI_NHO } from "./phien-tam-truong";

/** Tên cookie đánh dấu: kèm môi trường như cookie phiên (`lib/auth.ts`) ⇒ hai môi trường chung tên miền cha không đè cookie của nhau. */
export function tenCookiePhienTam(envSlug: string | undefined): string {
  return `sr-${envSlug || "mac-dinh"}.phien-tam`;
}

const NHI_PHAN = new TextEncoder();

async function bam(nonce: string): Promise<string> {
  const so = new Uint8Array(await crypto.subtle.digest("SHA-256", NHI_PHAN.encode(nonce)));
  return Array.from(so, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** So hai chuỗi băm hex không rò thời gian theo vị trí ký tự lệch đầu tiên. */
function bangNhau(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let khac = 0;
  for (let i = 0; i < a.length; i++) khac |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return khac === 0;
}

/** 32 byte ngẫu nhiên (base64url) + băm của nó. Nonce chỉ đi vào cookie httpOnly, băm chỉ đi vào JWT (mã hoá). */
export async function taoPhienTam(): Promise<{ nonce: string; bam: string }> {
  const so = crypto.getRandomValues(new Uint8Array(32));
  const nonce = btoa(String.fromCharCode(...so)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return { nonce, bam: await bam(nonce) };
}

/**
 * Đặt cookie đánh dấu trong request đăng nhập (route handler `/api/auth/callback/credentials` hoặc `/api/dang-nhap`) — Next gộp vào phản hồi.
 * KHÔNG `expires` / `maxAge` ⇒ cookie phiên trình duyệt. Cùng `secure` / `domain` với cookie phiên.
 */
export async function datCookiePhienTam(nonce: string, ten: string, opts: { secure: boolean; domain?: string }): Promise<void> {
  (await cookies()).set(ten, nonce, { httpOnly: true, sameSite: "lax", path: "/", secure: opts.secure, ...(opts.domain ? { domain: opts.domain } : {}) });
}

/**
 * Phiên tạm còn hợp lệ không. `bamTrongToken` vắng (không phải chuỗi) ⇒ phiên ghi nhớ ⇒ luôn hợp lệ.
 * Có claim mà đọc cookie lỗi (ngoài phạm vi request) / vắng cookie / lệch băm ⇒ KHÔNG hợp lệ (fail-closed).
 */
export async function phienTamHopLe(bamTrongToken: unknown, ten: string): Promise<boolean> {
  if (typeof bamTrongToken !== "string") return true;
  let giaTri: string | undefined;
  try {
    giaTri = (await cookies()).get(ten)?.value;
  } catch {
    return false;
  }
  if (!giaTri) return false;
  return bangNhau(await bam(giaTri), bamTrongToken);
}
