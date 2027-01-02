// lib/portal/khoa-be.ts — KHOÁ CHẾ ĐỘ TRẺ EM của bài DISC (Owner 02/01/2027, P0). THUẦN (không server-only) để test được.
//
// Trước đây chế độ trẻ em chỉ là một lớp phủ ở trình duyệt: tải lại trang, mở tab mới hoặc gõ thẳng địa chỉ là bé đọc được báo cáo của cả nhà.
// Nay «máy này đang ở tay bé» là MỘT cookie httpOnly do máy chủ ký, buộc vào đúng tài khoản + đúng bé (cùng khuôn `portal_hv` ở `hv-token.ts`):
//   · đặt khi phát đề cho bé tự làm, chỉ gỡ khi nhập đúng mã PIN; đăng xuất rồi đăng nhập lại cùng tài khoản thì vẫn khoá;
//   · không có hạn riêng: hết hạn mà tự mở thì bé chỉ việc chờ. Cookie sống tới trần của trình duyệt.
// Khi đang khoá, `proxy.ts` TỪ CHỐI MẶC ĐỊNH mọi trang cổng, mọi API và mọi Server Action, trừ một trang + một API của chính bé (`quyetDinhKhoaBe`).
import type { HostKind, RouteDecision } from "@/lib/auth/route-policy";
import { isInfraPath, isPortalPath, isElearningPath } from "@/lib/auth/route-policy";
import { makeToken, verifyToken } from "@/lib/portal/active-site-token";
import { DUONG_API_BE, DUONG_MAN_BE } from "@/lib/portal/khoa-be-duong";

export const KHOA_BE_MAX_AGE_S = 400 * 24 * 60 * 60;

/** `lam` = đang làm bài; `xong` = đã nộp, chờ ba mẹ mở khoá; `cho-chon` = câu trả lời chưa nghiêng rõ, ba mẹ mở khoá rồi chọn (DISC V3). */
export type TrangThaiBe = "lam" | "xong" | "cho-chon";
export type KhoaBe = { userId: string; thanhVienId: string; trangThai: TrangThaiBe; /** Ba mẹ đã đồng ý lưu câu trả lời trước khi đưa máy (DISC V3). */ luuCau: boolean };

const MA_ID = /^[A-Za-z0-9_-]{1,64}$/;
const TRANG_THAI: readonly string[] = ["lam", "xong", "cho-chon"] satisfies TrangThaiBe[];

const envSlug = () => (process.env.VERCEL_TARGET_ENV ?? process.env.VERCEL_ENV)?.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");

/** Tên kèm môi trường như cookie phiên (`lib/auth.ts`): TEST và PROD chung miền cha, trùng tên là đè khoá của nhau. */
export const tenCookieKhoaBe = () => `sr-${envSlug() || "mac-dinh"}.khoa-be`;
/** CÙNG phạm vi với cookie phiên: phiên dùng được ở host nào thì khoá cũng có mặt ở host đó. */
export const mienCookieKhoaBe = () => (envSlug() ? process.env.AUTH_COOKIE_DOMAIN?.trim() || undefined : undefined);

export function taoTokenKhoaBe(k: KhoaBe, secret: string): string {
  return makeToken(`be1|${k.userId}|${k.thanhVienId}|${k.trangThai}|${k.luuCau ? 1 : 0}`, secret);
}

/** `null` khi sai chữ ký / sai khuôn / khoá của tài khoản khác. */
export function docTokenKhoaBe(token: string | undefined | null, userId: string, secret: string): KhoaBe | null {
  if (!token || token.length > 400) return null;
  const p = verifyToken(token, secret)?.split("|");
  if (!p || p.length !== 5 || p[0] !== "be1") return null;
  const [, chu, thanhVienId, trangThai, luuCau] = p as [string, string, string, string, string];
  if (chu !== userId || !MA_ID.test(thanhVienId) || !TRANG_THAI.includes(trangThai)) return null;
  return { userId, thanhVienId, trangThai: trangThai as TrangThaiBe, luuCau: luuCau === "1" };
}

/** Trang công khai của luồng đăng nhập: không chứa dữ liệu gia đình; đăng xuất không gỡ khoá. */
const DUONG_DANG_NHAP = new Set(["/login", "/kich-hoat", "/quen-mat-khau", "/dang-xuat"]);
/** Form để lại thông tin trên trang công khai: không đọc phiên, không trả dữ liệu tài khoản. */
const API_CONG_KHAI = new Set(["/api/leads"]);

/**
 * Đang khoá thì yêu cầu này đi đâu. `null` = không có ý kiến, luật cũ chạy nguyên vẹn. Gọi cho MỌI host, trước mọi luật khác.
 * Từ chối mặc định: thêm trang / API / action mới thì bé vẫn không vào được, không ai phải nhớ khai thêm.
 */
export function quyetDinhKhoaBe(i: { hostKind: HostKind; pathname: string; method: string; laServerAction: boolean }): RouteDecision | null {
  const { pathname: p } = i;
  const doc = i.method === "GET" || i.method === "HEAD";
  if (p === "/api/auth" || p.startsWith("/api/auth/")) return null;
  if (isInfraPath(p) && !p.startsWith("/api/")) return null;
  // Mã action là TOÀN CỤC: POST mã bất kỳ tới một đường được phép vẫn chạy action đó ⇒ đang khoá thì không action nào chạy, ở mọi đường.
  if (i.laServerAction) return { type: "deny", status: 403 };
  if (p === DUONG_API_BE || API_CONG_KHAI.has(p)) return null;
  if (p.startsWith("/api/")) return { type: "deny", status: 403 };
  if (DUONG_DANG_NHAP.has(p)) return null;
  const trongCong = i.hostKind !== "public" && i.hostKind !== "unknown";
  if (!trongCong && !isPortalPath(p) && !isElearningPath(p)) return null; // trang công khai: không dữ liệu tài khoản trong HTML
  if (!doc) return { type: "deny", status: 403 };
  if (p === DUONG_MAN_BE || (i.hostKind === "portal" && `/portal${p}` === DUONG_MAN_BE)) return null;
  return i.hostKind === "portal" || i.hostKind === "unknown" ? { type: "redirectPath", path: DUONG_MAN_BE } : { type: "redirectHost", host: "portal", path: DUONG_MAN_BE, status: 307 };
}
