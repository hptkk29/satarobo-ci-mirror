// lib/email/mau-goc-gia-dinh/duong-dan-cong.ts — URL vào CỔNG PHỤ HUYNH cho «Khám phá bộ quà tặng» / «Mở quà trong tài khoản» / «Kích hoạt tài khoản»
// (Owner 02/12 §3: CTA KHÔNG được chỉ đưa PH về Public Site `/goc-gia-dinh`). THUẦN: không DB, không env, không hook ⇒ dùng được ở thư, máy chủ và client.
// MỘT nguồn cho Public Site (DISC · Sức khỏe · Tủ sách · trang mở quà) VÀ email E01–E04.
//
// Đích THEO MÔI TRƯỜNG (HF5 W5, đo 02/12 — code proxy/route-policy + phép đo HTTP của Coordinator):
//   · PROD (`satarobo.vn`, `www.`, chính host cổng `hocvien.satarobo.vn`): cổng là HOST RIÊNG ⇒ `https://hocvien.satarobo.vn/qua-tang` | `/kich-hoat`.
//       Chưa đăng nhập ⇒ `decideRoute` (hostKind portal) tự đá `/login?callbackUrl=/qua-tang`, đăng nhập xong quay đúng `/qua-tang`.
//       Không dùng `/login` ở host công khai: nó 307 sang admin rồi về cổng `/` ⇒ MẤT đích; `sanitizeCallbackUrl` cũng không nhận đích chéo host.
//   · TEST (`test.satarobo.vn`): KHÔNG có host cổng riêng — một host, cổng ở path `/portal/*` (proxy BRANCH 3, host «unknown»). Đo trên TEST:
//       `/portal/qua-tang` → 307 `/login` (redirect TRẦN của page, MẤT đích) ⇒ không trỏ thẳng; `/login?callbackUrl=…` → 200; `/kich-hoat` → 200.
//       ⇒ quà = `https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang` (login-form `router.push(callbackUrl)` sau đăng nhập);
//          kích hoạt = `https://test.satarobo.vn/kich-hoat`.
//       Giới hạn đã biết (không sửa ở đây — proxy.ts/CORE-04): PH ĐÃ đăng nhập mở link quà trên TEST bị proxy đưa `/login` → `/portal` (bỏ query) ⇒ về trang chủ cổng, không thẳng hộp quà.
//   · dev/preview/host lạ/rỗng ⇒ `null`: bên gọi ẨN nút/khối, KHÔNG dựng link giả.
// Luôn trả URL TUYỆT ĐỐI https (thư bắt buộc — `urlHttpsTuyetDoi`). So khớp host CHÍNH XÁC (chống `evil-satarobo.vn`, `satarobo.vn.evil.com`).
import { HOST_PORTAL } from "@/lib/disc/rieng-tu-duong-dan";

/** `/tu-sach`, `/suc-khoe`, `/disc` (29–30/12/2026): module trong Cổng; chỉ dùng cho người ĐÃ đăng nhập nên TEST trỏ thẳng `/portal/*`. `/kich-hoat` mở ở mọi host (PUBLIC_OTP_PATHS); `/qua-tang` = hộp «Quà tặng» của Cổng PH. */
export type DuongVaoCong = "/qua-tang" | "/kich-hoat" | "/tu-sach" | "/suc-khoe" | "/disc";

const HOST_PROD: readonly string[] = ["satarobo.vn", "www.satarobo.vn", HOST_PORTAL];
/** Host TEST đã đo (một host, cổng ở `/portal/*`). */
export const HOST_TEST = "test.satarobo.vn";
/** Đường của hộp quà trong app (route group portal) — dùng làm `callbackUrl` trên host không có cổng riêng. */
export const DUONG_QUA_TANG_TRONG_APP = "/portal/qua-tang";

function chuanHoaHost(host: string | null | undefined): string {
  return (host ?? "").trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
}

/** `host` = `window.location.hostname` (hoặc hostname của gốc URL thư). Host lạ/rỗng ⇒ `null`. */
export function urlCongPhuHuynh(host: string | null | undefined, duong: DuongVaoCong): string | null {
  const h = chuanHoaHost(host);
  if (HOST_PROD.includes(h)) return `https://${HOST_PORTAL}${duong}`;
  if (h === HOST_TEST) {
    if (duong === "/tu-sach" || duong === "/suc-khoe" || duong === "/disc") return `https://${HOST_TEST}/portal${duong}`;
    return duong === "/qua-tang"
      ? `https://${HOST_TEST}/login?callbackUrl=${encodeURIComponent(DUONG_QUA_TANG_TRONG_APP)}`
      : `https://${HOST_TEST}${duong}`;
  }
  return null;
}

/**
 * [ĐẢO HF5 §3 — Owner 19/12/2026, phản hồi khách «bấm vào thì ra lại CRM»] CTA quà trong THƯ và trang `/disc/xem` («Xem các bộ quà khác»)
 * về trang Góc gia đình của PUBLIC SITE (`/goc-gia-dinh`), KHÔNG còn vào hộp quà Cổng PH (khách chưa có tài khoản bị đá ra form đăng nhập).
 * Cùng bảng host đã đo: PROD (kể cả gốc là host cổng) ⇒ `https://satarobo.vn/goc-gia-dinh`; TEST ⇒ `https://test.satarobo.vn/goc-gia-dinh`;
 * dev/host lạ/gốc hỏng ⇒ `null` (bên gọi ẩn khối như trước).
 */
export const DUONG_XEM_BO_QUA = "/goc-gia-dinh";
export function urlXemBoQuaTuGoc(goc: string | null | undefined): string | null {
  if (!goc) return null;
  let h: string;
  try {
    h = chuanHoaHost(new URL(goc).hostname);
  } catch {
    return null;
  }
  if (HOST_PROD.includes(h)) return `https://${h === HOST_PORTAL ? "satarobo.vn" : h}${DUONG_XEM_BO_QUA}`;
  if (h === HOST_TEST) return `https://${HOST_TEST}${DUONG_XEM_BO_QUA}`;
  return null;
}

/** Tiện cho thư: nhận cả gốc URL (vd. `https://satarobo.vn`). Gốc không phải URL hợp lệ ⇒ `null`, không ném lỗi. */
export function urlCongPhuHuynhTuGoc(goc: string | null | undefined, duong: DuongVaoCong): string | null {
  if (!goc) return null;
  try {
    return urlCongPhuHuynh(new URL(goc).hostname, duong);
  } catch {
    return null;
  }
}
