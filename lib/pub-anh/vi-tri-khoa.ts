/**
 * D2 — hàm dựng KHOÁ VỊ TRÍ dùng chung cho chỗ gọi `<PubAnh vt>` VÀ sổ vị trí (`vi-tri.ts`) ⇒ một nguồn, không gõ khoá hai nơi.
 * Khoá theo danh tính (slug khoá, mã cơ sở, bộ robot + tên mô hình), không theo chỉ số vòng lặp. Tệp thuần, dùng được ở client.
 */
import { doanKhoa, laKhoaViTri } from "./vi-tri-thuan";

/** Thẻ khoá học theo lớp ở trang chủ (tab), theo slug khoá. */
export function vtChonKhoa(slug: string): string {
  return `trang-chu/chon-khoa/${doanKhoa(slug)}`;
}

/** Mô hình robot ở trang chủ: bộ robot + tên mô hình. */
export function vtRobot(boId: string, tenMoHinh: string): string {
  return `trang-chu/robot/${doanKhoa(boId)}/${doanKhoa(tenMoHinh)}`;
}

/** Ảnh của từng cơ sở ở `/lien-he`: khoá gốc của khối (vd `lien-he/co-so/anh`) + mã cơ sở. Khoá gốc thiếu/sai ⇒ không có vị trí. */
export function vtCoSo(goc: string | undefined, maCoSo: string): string | undefined {
  if (!goc) return undefined;
  const vt = `${goc}/${doanKhoa(maCoSo)}`;
  return laKhoaViTri(vt) ? vt : undefined;
}

/** Ảnh trong mega menu «Khoá học» của đầu trang (mọi trang). Mã đặt ở đây (không ở tệp "use client") để sổ vị trí phía server đọc được giá trị. */
export const MA_MEGA_HOC_THU = "0905411cbc3f291c8a60dbbeab1ab8ea";
export const VT_MEGA_HOC_THU = "chung/dau-trang/mega-hoc-thu";

/**
 * Ảnh vẽ trong THÀNH PHẦN (không qua cấu hình trang V3) — Owner 05/12 «Giai đoạn sau D2» mục 3. Mã ảnh đặt cạnh khoá để sổ vị trí phía server
 * đọc được mà không import component (CSS); test [PAV-09] canh tệp thành phần dùng ĐÚNG cặp (mã, khoá) này.
 */
// Linh vật từng màn tài khoản V3 — bảng ở `./linh-vat-xac-thuc` (tên tệp có «xac-thuc» ⇒ `scripts/pub/gen-vi-tri-anh.mjs` xếp đúng nhóm «Đăng nhập & kích hoạt»).
export { LINH_VAT_XAC_THUC, MA_XAC_THUC_ROBOT, VT_XAC_THUC_ROBOT } from "./linh-vat-xac-thuc";
export const MA_404_LINH_VAT = "933e29639ed926731a405c5e0289c62d";
export const VT_404_LINH_VAT = "khong-tim-thay/dau/linh-vat";
export const MA_PHAP_LY_HO_TRO = "2e4a9309e1a6bfcb633b68ee102428e9";
export const VT_PHAP_LY_HO_TRO = "chinh-sach/ho-tro/linh-vat";

/**
 * Ảnh ở khu «Khoá học»: `khoa-hoc/<trang con>/<khu>/<ô>`. Trang con = `danh-sach` (trang `/khoa-hoc`) hoặc slug khoá
 * (`/khoa-hoc/<slug>`, gồm hai trang nhóm `laptrinhrobot`, `luyenthirobosim`). Ô theo danh tính (slug thẻ, tên bước/mô hình), không theo chỉ số.
 */
export const KHOA_HOC_DANH_SACH = "danh-sach";
export function vtKhoaHoc(trangCon: string, khu: string, o: string): string {
  return `khoa-hoc/${doanKhoa(trangCon)}/${doanKhoa(khu)}/${doanKhoa(o)}`;
}

/** Ảnh lớp học của từng cơ sở ở `/ve-chung-toi` (khối «… cơ sở tại Đà Nẵng»). */
export function vtCoSoGioiThieu(maCoSo: string): string {
  return `ve-chung-toi/co-so/anh/${doanKhoa(maCoSo)}`;
}
