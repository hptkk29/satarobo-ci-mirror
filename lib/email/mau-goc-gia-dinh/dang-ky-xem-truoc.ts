// lib/email/mau-goc-gia-dinh/dang-ky-xem-truoc.ts — ĐĂNG KÝ gom các mẫu xem trước theo NGUỒN (FA). Chỉ import mảng của từng tệp nguồn; không chứa nội dung mẫu.
// Thêm mẫu: sửa MỘT tệp `du-lieu-mau-<nguon>.ts` (W1 DISC · W2 Sức khỏe · W3 Tủ sách). Chỉ thêm DÒNG import khi có nguồn mới.
import { boXemTruocEmail } from "./du-lieu-mau";
import { MAU_XEM_TRUOC_DISC } from "./du-lieu-mau-disc";
import { MAU_XEM_TRUOC_SUC_KHOE } from "./du-lieu-mau-suc-khoe";
import { MAU_XEM_TRUOC_TU_SACH } from "./du-lieu-mau-tu-sach";
import { CAC_BIEN_THE_TAI_KHOAN, TAI_KHOAN_GIA, type BienTheTaiKhoan, type MauXemTruoc, type NhomXemTruoc } from "./xem-truoc-kieu";
import type { MauEmail } from "./thanh-phan";

/** Thư ngoài ba nguồn (xác nhận tài khoản, xác nhận trải nghiệm): giữ bộ cố định cũ, KHÔNG có biến thể tài khoản. */
function mauKhac(): MauXemTruoc[] {
  const bo = boXemTruocEmail();
  return [
    { ma: "e04", nhom: "khac", nhan: "E04 · Xác nhận tài khoản", coTaiKhoan: false, dung: () => bo.e04 },
    { ma: "e05", nhom: "khac", nhan: "E05 · Xác nhận buổi trải nghiệm", coTaiKhoan: false, dung: () => bo.e05 },
  ];
}

export function danhSachXemTruoc(): MauXemTruoc[] {
  return [...MAU_XEM_TRUOC_DISC, ...MAU_XEM_TRUOC_SUC_KHOE, ...MAU_XEM_TRUOC_TU_SACH, ...mauKhac()];
}

export const NHAN_NHOM: Record<NhomXemTruoc, string> = { disc: "DISC", "suc-khoe": "Sức khỏe", "tu-sach": "Tủ sách", khac: "Khác" };

export type MucXemTruoc = { ma: string; nhom: NhomXemTruoc; nhan: string; coTaiKhoan: boolean; mau: Record<BienTheTaiKhoan, MauEmail> };

/** Dựng SẴN cả ba biến thể cho mỗi mẫu (máy chủ). Mẫu `coTaiKhoan:false` ⇒ ba biến thể cùng một bản. */
export function dungBoXemTruoc(): MucXemTruoc[] {
  return danhSachXemTruoc().map((d) => {
    const mau = {} as Record<BienTheTaiKhoan, MauEmail>;
    for (const { ma } of CAC_BIEN_THE_TAI_KHOAN) mau[ma] = d.dung(TAI_KHOAN_GIA[d.coTaiKhoan ? ma : "khong"]);
    return { ma: d.ma, nhom: d.nhom, nhan: d.nhan, coTaiKhoan: d.coTaiKhoan, mau };
  });
}
