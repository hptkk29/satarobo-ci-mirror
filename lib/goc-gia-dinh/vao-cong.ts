/**
 * ĐƯỜNG VÀO THẲNG MODULE TRONG CỔNG từ trang giới thiệu Tủ sách / Sức khỏe / DISC (Owner 29/12/2026, AUTH-01). THUẦN + sessionStorage.
 *
 * Đích sau đăng nhập phải là trang CÔNG KHAI (host công khai PROD đưa mọi `/portal/**` về trang chủ cổng) ⇒ về `/<quà>?vao=cong`, trang đó thấy phiên
 * phụ huynh thì chuyển tiếp sang module. Không sửa `lib/auth/**`, không đổi `proxy.ts`.
 *
 * Bộ quà chỉ được ghi vào tài khoản khi CHÍNH tab này vừa bấm nút có câu báo dùng dữ liệu bên dưới; mở link `?vao=cong` người khác gửi thì chỉ chuyển trang.
 */
import { dichSauDangNhap } from "@/lib/auth/dich-sau-dang-nhap";
import type { NguonQua } from "./hop-dong";

export type QuaVaoCong = NguonQua;
/** Thứ được phép mang sang module: chỉ mã sách bằng chữ số. */
export type ThemVaoCong = { sach?: string | number | null };

/** `sach` không phải 1–12 chữ số (sách giáo khoa có mã 10 số) ⇒ bỏ. Trả `""` hoặc `sach=<số>`. */
export function thamSoVaoCong(them?: ThemVaoCong): string {
  const sach = String(them?.sach ?? "");
  return /^\d{1,12}$/.test(sach) ? `sach=${sach}` : "";
}
const noi = (duong: string, q: string) => (q ? `${duong}${duong.includes("?") ? "&" : "?"}${q}` : duong);

export const dichVaoCong = (qua: QuaVaoCong, them?: ThemVaoCong): string => noi(`/${qua}?vao=cong`, thamSoVaoCong(them));
/** Đường module khi host không có trong bảng (máy dev). */
export const duongTrongApp = (qua: QuaVaoCong, them?: ThemVaoCong): string => noi(`/portal/${qua}`, thamSoVaoCong(them));

const KHOA = "sata.vao-cong.v1";
const HAN_MS = 30 * 60_000;

export function danhDauVuaBam(qua: QuaVaoCong, bayGio = Date.now()): void {
  ghi(KHOA, `${qua}:${bayGio}`); // máy chặn lưu: vẫn vào được Cổng, chỉ không tự ghi bộ quà
}

/** Đọc MỘT lần rồi xoá. */
export function layDauVuaBam(qua: QuaVaoCong, bayGio = Date.now()): boolean {
  const [q, luc] = (layMotLan(KHOA) ?? "").split(":");
  return q === qua && !!luc && conHan(Number(luc), bayGio);
}

// ── Huỷ / lỗi ở Google ⇒ về lại đúng trang quà (Owner 30/12/2026) ─────────────────────────────────────────────────────
//
// Auth.js đưa mọi lượt hỏng về `/login?error=…` và bỏ đích. Bấm Google ở trang quà thì tab tự nhớ trang đang đứng; `/login` thấy lỗi thì đưa về đó.
// Dấu chỉ nằm trong tab này, hạn 30 phút, đọc một lần; không bao giờ đi qua URL hay máy chủ.

const KHOA_DUONG_VE = "sata.duong-ve.v1";
const KHOA_CHUA_XONG = "sata.dang-nhap-chua-xong.v1";
export const CHU_CHUA_DANG_NHAP_XONG = "Chưa đăng nhập xong. Kết quả vẫn còn, ba mẹ thử lại khi sẵn sàng.";

/** Chỉ các trang Góc gia đình, so theo ĐOẠN đường; phải đã ở dạng chuẩn (không `..`, không host khác). */
export function duongVeHopLe(duong: unknown): duong is string {
  return typeof duong === "string" && /^\/(disc|suc-khoe|tu-sach|goc-gia-dinh)([/?]|$)/.test(duong) && dichSauDangNhap(duong) === duong;
}

/**
 * Dấu «đang ở màn kết quả nào» trang quà tự để trong mục lịch sử (vd Sức khỏe: `sataKetQuaSucKhoe` = tên công cụ). `location.replace` tạo mục MỚI không
 * có dấu nên trang sẽ về danh sách thay vì kết quả ⇒ mang theo và đặt lại. Chỉ khoá `sata…` và tên ngắn; hạn riêng của từng trang vẫn do trang đó kiểm.
 */
function dauLichSu(tho: unknown): Record<string, string> {
  if (typeof tho !== "object" || tho === null) return {};
  return Object.fromEntries(Object.entries(tho).filter((x): x is [string, string] => /^sata[A-Za-z]{1,40}$/.test(x[0]) && typeof x[1] === "string" && /^[a-z0-9-]{1,40}$/.test(x[1])));
}

type DauVe = { t: number; d: string; ls: Record<string, string> };

function layDauVe(khoa: string, bayGio: number): DauVe | null {
  try {
    const o = JSON.parse(layMotLan(khoa) ?? "null") as { t?: unknown; d?: unknown; ls?: unknown } | null;
    if (!o || typeof o.t !== "number" || !conHan(o.t, bayGio) || !duongVeHopLe(o.d)) return null;
    return { t: o.t, d: o.d, ls: dauLichSu(o.ls) };
  } catch {
    return null;
  }
}

/** Gọi lúc bấm nút Google / đăng nhập ở một trang quà. Trang ngoài danh sách ⇒ không ghi. */
export function danhDauDuongVe(bayGio = Date.now()): void {
  const d = window.location.pathname + window.location.search;
  if (duongVeHopLe(d)) ghi(KHOA_DUONG_VE, JSON.stringify({ t: bayGio, d, ls: dauLichSu(window.history.state) } satisfies DauVe));
}

/** `/login` gọi khi đăng nhập Google hỏng: trả trang phải quay về (đồng thời để dấu cho trang đó báo một dòng), hoặc `null` ⇒ ở lại `/login`. */
export function layDuongVe(bayGio = Date.now()): string | null {
  const v = layDauVe(KHOA_DUONG_VE, bayGio);
  if (!v) return null;
  ghi(KHOA_CHUA_XONG, JSON.stringify({ ...v, t: bayGio } satisfies DauVe));
  return v.d;
}

/** Trang quà gọi lúc mở, TRƯỚC khi nội dung trang đọc lịch sử: vừa quay về từ một lượt đăng nhập hỏng? Đọc một lần, đặt lại dấu màn kết quả. */
export function layDauChuaXong(bayGio = Date.now()): boolean {
  const v = layDauVe(KHOA_CHUA_XONG, bayGio);
  if (!v || v.d !== window.location.pathname + window.location.search) return false;
  if (Object.keys(v.ls).length > 0) window.history.replaceState({ ...(window.history.state as Record<string, unknown> | null), ...v.ls }, "");
  return true;
}

/** Đã đăng nhập ⇒ dấu cũ không được kéo một lượt lỗi về sau quay lại đây. */
export function xoaDauDuongVe(): void {
  layMotLan(KHOA_DUONG_VE);
  layMotLan(KHOA_CHUA_XONG);
}

function conHan(luc: number, bayGio: number): boolean {
  const cach = bayGio - luc;
  return cach >= 0 && cach <= HAN_MS;
}

function ghi(khoa: string, v: string): void {
  try {
    window.sessionStorage.setItem(khoa, v);
  } catch {
    /* máy chặn lưu */
  }
}

function layMotLan(khoa: string): string | null {
  try {
    const v = window.sessionStorage.getItem(khoa);
    if (v !== null) window.sessionStorage.removeItem(khoa);
    return v;
  } catch {
    return null;
  }
}
