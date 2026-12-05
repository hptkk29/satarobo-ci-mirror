/**
 * Ảnh public: NHÁP → XEM TRƯỚC → XUẤT BẢN → KHÔI PHỤC (Owner 04/12/2026, Task 4–5 «Media & Content Audit»).
 *
 * Cùng bảng `SitePageContent`, KHÔNG migration, KHÔNG tenant (SAAS_MIGRATION chưa được cấp quyền — site một pháp nhân):
 *   - bản đang chạy  : pageKey `pub-anh`      (như cũ — trang công khai chỉ đọc dòng này)
 *   - bản nháp       : pageKey `pub-anh-nhap`  contentKey = mã ô, value = `{url,w,h}` hoặc `{"macDinh":true}` (nháp «về ảnh gốc»)
 *   - lịch sử        : pageKey `pub-anh-ls`    contentKey = mã ô, value = mảng ≤ LS_TOI_DA bản đã từng chạy (mới nhất trước)
 * Xuất bản / khôi phục chỉ ghi dòng chứ KHÔNG xoá ảnh trên R2 ⇒ mọi bản cũ trong lịch sử vẫn mở được.
 *
 * Tệp THUẦN (không DB, không React, không `process.env`) ⇒ server action, route xem trước, PubRoot và test dùng chung một luật.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { phanTichGhiDe, type GhiDeAnh } from "./ghi-de-thuan";

export const PUB_ANH_NHAP_PAGE_KEY = "pub-anh-nhap";
export const PUB_ANH_LS_PAGE_KEY = "pub-anh-ls";
export const LS_TOI_DA = 10;

/** Một phiên bản của ô: ảnh thay, hoặc ảnh gốc trong repo (`macDinh`). */
export type BanAnh = { loai: "anh"; anh: GhiDeAnh } | { loai: "mac-dinh" };
export type BanLichSu = BanAnh & { luc: string };

export function dongGoiBan(b: BanAnh): string {
  return b.loai === "mac-dinh" ? JSON.stringify({ macDinh: true }) : JSON.stringify({ url: b.anh.url, w: b.anh.w, h: b.anh.h });
}

function banTuDoiTuong(o: unknown, hosts: readonly string[]): BanAnh | null {
  if (typeof o !== "object" || o === null) return null;
  if ((o as { macDinh?: unknown }).macDinh === true) return { loai: "mac-dinh" };
  const g = phanTichGhiDe(JSON.stringify(o), hosts);
  return g ? { loai: "anh", anh: g } : null;
}

/** Nháp hỏng / host lạ ⇒ `null` (coi như không có nháp — không bao giờ để rác lọt ra trang xem trước). */
export function phanTichBan(raw: string, hosts: readonly string[]): BanAnh | null {
  try {
    return banTuDoiTuong(JSON.parse(raw), hosts);
  } catch {
    return null;
  }
}

export function phanTichLichSu(raw: string | null | undefined, hosts: readonly string[]): BanLichSu[] {
  if (!raw) return [];
  let mang: unknown;
  try {
    mang = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(mang)) return [];
  const ra: BanLichSu[] = [];
  for (const m of mang) {
    const b = banTuDoiTuong(m, hosts);
    const luc = (m as { luc?: unknown })?.luc;
    if (b && typeof luc === "string" && !Number.isNaN(Date.parse(luc))) ra.push({ ...b, luc });
    if (ra.length >= LS_TOI_DA) break;
  }
  return ra;
}

export function dongGoiLichSu(ds: readonly BanLichSu[]): string {
  return JSON.stringify(ds.slice(0, LS_TOI_DA).map((b) => (b.loai === "mac-dinh" ? { macDinh: true, luc: b.luc } : { url: b.anh.url, w: b.anh.w, h: b.anh.h, luc: b.luc })));
}

/** Đẩy bản đang chạy vào đầu lịch sử (bỏ trùng liền kề, cắt LS_TOI_DA). */
export function dayVaoLichSu(ds: readonly BanLichSu[], dangChay: BanAnh, luc: string): BanLichSu[] {
  const dau = ds[0];
  if (dau && dongGoiBan(dau) === dongGoiBan(dangChay)) return ds.slice(0, LS_TOI_DA);
  return [{ ...dangChay, luc }, ...ds].slice(0, LS_TOI_DA);
}

/**
 * Khôi phục bản thứ `i` của lịch sử: bản đó lên chạy, bản đang chạy vào đầu lịch sử (nên «khôi phục» luôn quay lại được).
 * `null` nếu `i` ngoài khoảng.
 */
export function khoiPhucTuLichSu(ds: readonly BanLichSu[], i: number, dangChay: BanAnh, luc: string): { chay: BanAnh; lichSu: BanLichSu[] } | null {
  const chon = Number.isInteger(i) ? ds[i] : undefined;
  if (!chon) return null;
  const conLai = ds.filter((_, j) => j !== i);
  const chay: BanAnh = chon.loai === "mac-dinh" ? { loai: "mac-dinh" } : { loai: "anh", anh: chon.anh };
  return { chay, lichSu: [{ ...dangChay, luc }, ...conLai].slice(0, LS_TOI_DA) };
}

/** Bản chạy + nháp ⇒ bản xem trước. Nháp `mac-dinh` gỡ ảnh thay của ô đó. */
export function tronNhap(chay: Readonly<Record<string, GhiDeAnh>>, nhap: Readonly<Record<string, BanAnh>>): Record<string, GhiDeAnh> {
  const kq: Record<string, GhiDeAnh> = { ...chay };
  for (const [id, b] of Object.entries(nhap)) {
    if (b.loai === "mac-dinh") delete kq[id];
    else kq[id] = b.anh;
  }
  return kq;
}

// ── Vé xem trước ────────────────────────────────────────────────────────────────────────────────────────────────
// Admin (admin.satarobo.vn) và trang công khai (satarobo.vn) là HAI host trên PROD ⇒ phiên đăng nhập không đi theo. Admin có
// `site-content:edit` xin một VÉ ký HMAC (khoá ký chung, tên miền khoá riêng «pub-anh-xem-truoc») sống ≤ VE_SONG_GIAY; route
// công khai kiểm vé rồi mới bật Draft Mode và đặt cookie mang vé. PubRoot chỉ trộn nháp khi Draft Mode bật VÀ vé còn hạn.
// Vé KHÔNG chứa danh tính (chỉ hạn dùng) — ai cầm link trong 30 phút thấy được ảnh NHÁP; chấp nhận được với ảnh trang trí.

export const VE_SONG_GIAY = 30 * 60;
export const COOKIE_VE_XEM_TRUOC = "pub_anh_xt";
const MIEN_KHOA = "pub-anh-xem-truoc:v1:";

function ky(khoa: string, het: number): string {
  return createHmac("sha256", khoa).update(`${MIEN_KHOA}${het}`).digest("base64url");
}

export function taoVe(khoa: string, bayGioMs: number, songGiay = VE_SONG_GIAY): string {
  const het = Math.floor(bayGioMs / 1000) + Math.min(songGiay, VE_SONG_GIAY);
  return `${het}.${ky(khoa, het)}`;
}

/** Số giây còn lại của vé (>0), hoặc 0 nếu vé sai chữ ký / hết hạn / hạn xa quá mức cho phép / sai dạng. */
export function giayConLaiCuaVe(ve: string | null | undefined, khoa: string, bayGioMs: number): number {
  if (!ve || ve.length > 120) return 0;
  const m = /^(\d{10})\.([A-Za-z0-9_-]{43})$/.exec(ve);
  if (!m) return 0;
  const het = Number(m[1]);
  const con = het - Math.floor(bayGioMs / 1000);
  if (con <= 0 || con > VE_SONG_GIAY) return 0;
  const a = Buffer.from(m[2]!);
  const b = Buffer.from(ky(khoa, het));
  return a.length === b.length && timingSafeEqual(a, b) ? con : 0;
}

/** Chỉ cho chuyển về đường dẫn NỘI BỘ của trang công khai (chặn open-redirect, chặn /api, /admin, /portal). */
export function duongXemTruocAnToan(p: string | null | undefined): string {
  if (!p || p.length > 200) return "/";
  if (!/^\/[a-z0-9\-/]*$/.test(p) || p.startsWith("//")) return "/";
  if (/^\/(api|admin|portal|_next)(\/|$)/.test(p)) return "/";
  return p;
}

/** Trang để mở khi xem trước một ô, theo nhóm trang đầu tiên của ô (xem `danh-muc.ts`). */
export const TRANG_CUA_NHOM: Readonly<Record<string, string>> = {
  "Trang chủ": "/",
  "Khoá học": "/khoa-hoc",
  "Về chúng tôi": "/ve-chung-toi",
  "Liên hệ": "/lien-he",
  "Nhượng quyền": "/nhuong-quyen",
  "Nhà đầu tư": "/nha-dau-tu",
  "Tin tức": "/tin-tuc",
  "Tuyển dụng": "/tuyen-dung",
  DISC: "/disc",
  "Chính sách": "/chinh-sach-bao-mat",
};

/**
 * Trang mở khi bấm «Xem trước» một ô. Ưu tiên trang ô đó THẬT SỰ hiển thị lớn nhất (`TRANG_DUNG_ANH`, đo trên TEST) — E2E 04/12: chọn theo
 * nhóm mở `/khoa-hoc` cho ảnh cơ sở ở `/lien-he` (ô không có trên trang đó ⇒ người duyệt không thấy ảnh nháp). Không có trong bảng ⇒ theo nhóm.
 */
export function trangXemTruocCuaO(nhomTrang: readonly string[], trangDung: readonly string[] = []): string {
  for (const t of trangDung) {
    if (duongXemTruocAnToan(t) === t) return t;
  }
  for (const n of nhomTrang) {
    const t = TRANG_CUA_NHOM[n];
    if (t) return t;
  }
  return "/";
}
