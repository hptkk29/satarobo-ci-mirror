/**
 * TỆP ẢNH NHÁP RIÊNG TƯ (Owner 05/12/2026 «Giai đoạn sau D2» mục 5).
 *
 * Lỗi đo 04/12 trên TEST: ảnh nháp tải thẳng lên bucket R2 CÔNG KHAI (`cdn.satarobo.vn` — quyền công khai là của CẢ bucket, không có
 * «thư mục riêng»), nên bấm «Bỏ nháp» rồi tệp vẫn mở được vô danh bằng đường dẫn. Ảnh có thể có trẻ em.
 *
 * Cách sửa không cần hạ tầng mới (bucket riêng = quyết định Owner/hạ tầng): byte ảnh NHÁP nằm trong `SitePageContent`
 * (pageKey `pub-anh-tep-nhap`, contentKey = mã ngẫu nhiên 32 hex) và chỉ phát qua route có cổng `/api/pub-anh/tep-nhap/<mã>`
 * (admin có `site-content:view` hoặc vé xem trước còn hạn). Chỉ khi XUẤT BẢN, byte mới được đẩy lên bucket công khai và bản chạy
 * nhận URL CDN. Bỏ nháp / ghi đè nháp / nháp về ảnh gốc ⇒ xoá dòng tệp ⇒ không còn gì ở đâu cả.
 *
 * URL nội bộ `/api/pub-anh/tep-nhap/<mã>` CHỈ hợp lệ trong NHÁP (`phanTichNhap`). Bản chạy, lịch sử, «dùng lại ảnh có sẵn» vẫn đi
 * `phanTichGhiDe` (chỉ nhận https + host CDN) ⇒ URL nội bộ không bao giờ lọt ra trang công khai [TNR-04].
 *
 * Tệp THUẦN (không DB, không React, không biến môi trường) — dùng chung cho route, server action, PubRoot và test.
 */
import { CANH_MAX, CANH_MIN, phanTichGhiDe } from "./ghi-de-thuan";
import { phanTichBan, type BanAnh } from "./nhap-thuan";

export const PUB_ANH_TEP_NHAP_PAGE_KEY = "pub-anh-tep-nhap";
export const TIEN_TO_TEP_NHAP = "/api/pub-anh/tep-nhap/";
export const MA_TEP_NHAP_RE = /^[0-9a-f]{32}$/;
/** Trần byte một tệp nháp. Admin đã cắt + nén WebP ≤ 2000px ở trình duyệt (thường < 500 KB). */
export const TEP_NHAP_TOI_DA = 4 * 1024 * 1024;
/** Tệp nháp không còn nháp nào trỏ tới (tải lên rồi lưu nháp thất bại) quá hạn này thì dọn. */
export const TEP_MO_COI_SAU_MS = 24 * 60 * 60 * 1000;

export type MimeAnh = "image/webp" | "image/png" | "image/jpeg";
export const DUOI_THEO_MIME: Readonly<Record<MimeAnh, string>> = { "image/webp": ".webp", "image/png": ".png", "image/jpeg": ".jpg" };

export function urlTepNhap(ma: string): string {
  return `${TIEN_TO_TEP_NHAP}${ma}`;
}

/** Mã tệp nháp nếu `url` ĐÚNG dạng `/api/pub-anh/tep-nhap/<32 hex>` (không host, không query); còn lại `null`. */
export function maTepNhap(url: string | null | undefined): string | null {
  if (typeof url !== "string" || !url.startsWith(TIEN_TO_TEP_NHAP)) return null;
  const ma = url.slice(TIEN_TO_TEP_NHAP.length);
  return MA_TEP_NHAP_RE.test(ma) ? ma : null;
}

/** Nhận dạng ảnh theo BYTE ĐẦU (không tin tên tệp / Content-Type của trình duyệt). Không phải WebP/PNG/JPEG ⇒ `null`. */
export function nhanDangAnh(b: Uint8Array): MimeAnh | null {
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  return null;
}

export type TepNhap = { mime: MimeAnh; b64: string; luc: string };

export function dongGoiTep(t: TepNhap): string {
  return JSON.stringify({ mime: t.mime, b64: t.b64, luc: t.luc });
}

export function phanTichTep(raw: string): TepNhap | null {
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (typeof o !== "object" || o === null) return null;
    const { mime, b64, luc } = o;
    if (mime !== "image/webp" && mime !== "image/png" && mime !== "image/jpeg") return null;
    if (typeof b64 !== "string" || !b64 || typeof luc !== "string") return null;
    return { mime, b64, luc };
  } catch {
    return null;
  }
}

function laCanh(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= CANH_MIN && n <= CANH_MAX;
}

/**
 * Đọc giá trị NHÁP: như `phanTichBan` (ảnh CDN / «ảnh gốc») CỘNG ảnh nháp riêng tư `/api/pub-anh/tep-nhap/<mã>`.
 * CHỈ dùng cho dòng nháp — bản chạy / lịch sử phải đi `phanTichGhiDe` / `phanTichLichSu`.
 */
export function phanTichNhap(raw: string, hosts: readonly string[]): BanAnh | null {
  const b = phanTichBan(raw, hosts);
  if (b) return b;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (typeof o !== "object" || o === null) return null;
    const { url, w, h } = o;
    if (typeof url !== "string" || !maTepNhap(url) || !laCanh(w) || !laCanh(h)) return null;
    return { loai: "anh", anh: { url, w, h } };
  } catch {
    return null;
  }
}

/** Mã tệp nháp mà một giá trị nháp đang trỏ tới (để xoá khi bỏ / ghi đè nháp). */
export function maTepCuaGiaTriNhap(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as { url?: unknown };
    return typeof o?.url === "string" ? maTepNhap(o.url) : null;
  } catch {
    return null;
  }
}

/** Bản chạy không bao giờ được mang URL nội bộ: kiểm cuối trước khi ghi (`phanTichGhiDe` chỉ nhận https + host CDN). */
export function laAnhChayHopLe(url: string, hosts: readonly string[]): boolean {
  return phanTichGhiDe(JSON.stringify({ url, w: CANH_MIN, h: CANH_MIN }), hosts) !== null;
}

/** Tên khoá R2 khi xuất bản: cùng thư mục với upload cũ (`uploads/images/YYYY-MM/`), tên `anh-public-<8 ký tự đầu>-<8 hex>`. */
export function khoaKhoKhiXuatBan(nhan: string, mime: MimeAnh, ngay: Date, ngauNhien8: string): string {
  const goc = nhan.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "anh";
  return `uploads/images/${ngay.toISOString().slice(0, 7)}/anh-public-${goc}-${ngauNhien8}${DUOI_THEO_MIME[mime]}`;
}
