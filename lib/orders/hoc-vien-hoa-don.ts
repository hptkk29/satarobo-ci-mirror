// lib/orders/hoc-vien-hoa-don.ts — «HỌC VIÊN ghi trên hoá đơn» của MỘT ĐƠN: mỗi con một khối (20/12/2026). THUẦN — form (client) và action (server) dùng chung.
//
// Khoá của một khối là CHÍNH đứa trẻ (`studentId`, chưa có hồ sơ thì `leadChildId`) — không theo vị trí dòng, không theo tên. Đổi khoá học, xoá một dòng hay
// đổi thứ tự thì ngày sinh / CCCD đã gõ vẫn đi đúng đứa trẻ đó.
import type { HocVienThem } from "@/lib/finance/hoa-don/hoc-vien-them";

export type DanhTinhCon = { studentId?: string | null; leadChildId?: string | null };
export type KhoaCon = `hv:${string}` | `lc:${string}` | "chua-ro";
export type ConTrenDon = { khoa: KhoaCon; studentId: string | null; leadChildId: string | null };
export type KhoiHocVien = { studentId?: string | null; leadChildId?: string | null; ten: string; ngaySinh: string; cccd: string };

const sach = (v: string | null | undefined): string => (v ?? "").trim();

export function khoaCon(d: DanhTinhCon): Exclude<KhoaCon, "chua-ro"> | null {
  if (sach(d.studentId)) return `hv:${sach(d.studentId)}`;
  if (sach(d.leadChildId)) return `lc:${sach(d.leadChildId)}`;
  return null;
}

/** Các con KHÁC NHAU trên các dòng đơn, theo thứ tự xuất hiện. Không dòng nào chỉ ra con ⇒ một khối «chưa rõ» (khách vãng lai gõ tên tay). */
export function conTrenDon(dong: readonly DanhTinhCon[]): ConTrenDon[] {
  const ra = new Map<KhoaCon, ConTrenDon>();
  for (const d of dong) {
    const khoa = khoaCon(d);
    if (!khoa || ra.has(khoa)) continue;
    ra.set(khoa, { khoa, studentId: sach(d.studentId) || null, leadChildId: sach(d.studentId) ? null : sach(d.leadChildId) || null });
  }
  return ra.size > 0 ? [...ra.values()] : [{ khoa: "chua-ro", studentId: null, leadChildId: null }];
}

const khoiTrong = (k: KhoiHocVien): boolean => !sach(k.ten) && !sach(k.ngaySinh) && !sach(k.cccd);

/** Lỗi đầu tiên của danh sách khối so với các dòng đơn, hoặc `null`. */
export function khoiHopLe(khoi: readonly KhoiHocVien[], dong: readonly DanhTinhCon[]): string | null {
  const choPhep = new Set(conTrenDon(dong).map((c) => c.khoa));
  const daGap = new Set<KhoaCon>();
  for (const k of khoi) {
    const khoa: KhoaCon = khoaCon(k) ?? "chua-ro";
    if (!choPhep.has(khoa)) return "Khối học viên ứng với một em không có trên đơn — tải lại trang rồi nhập lại";
    if (daGap.has(khoa)) return "Khối học viên bị trùng một em — tải lại trang rồi nhập lại";
    daGap.add(khoa);
    // Một con: thiếu tên vẫn lưu được (ngày sinh / CCCD nằm ở cột của đơn). Nhiều con: thiếu tên là không biết ô nào của em nào.
    if (khoi.length > 1 && !khoiTrong(k) && !sach(k.ten)) return "Nhập họ và tên học viên cho ngày sinh / CCCD đã khai";
  }
  return null;
}

/** Khối đầu tiên có dữ liệu → ba cột `Order.invoiceStudent*`; các em còn lại → `Order.invoiceHocVienThem`. Khối trống bỏ qua. */
export function tachHocVien(khoi: readonly KhoiHocVien[]): { dau: HocVienThem | null; them: HocVienThem[] } {
  const coChu = khoi
    .filter((k) => !khoiTrong(k))
    .map((k): HocVienThem => ({ ten: sach(k.ten), ngaySinh: sach(k.ngaySinh) || null, cccd: sach(k.cccd) || null }));
  return { dau: coChu[0] ?? null, them: coChu.slice(1) };
}
