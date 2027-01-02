// lib/cham-cong/luoi-phan-ca.ts — phần THUẦN của lưới phân ca (dùng được ở client).
//
// Màn `/cham-cong/phan-ca` (MonthGrid) và tệp Excel cùng đếm cột Công/Nghỉ ở ĐÂY — hai bên
// lệch nhau là kế toán đối chiếu file với màn ra hai số.

/**
 * K-01 (luật Sheet): mọi mã làm việc = 1 công; X/P = nghỉ. Cố ý KHÔNG suy từ `isLeave` — hai
 * con số này phải khớp đúng cột tổng của file Sheet mà kế toán đối chiếu.
 */
export function tongCongNghi(cells: Record<number, { code: string | null } | null | undefined>): {
  cong: number;
  nghi: number;
} {
  let cong = 0;
  let nghi = 0;
  for (const c of Object.values(cells)) {
    if (!c?.code) continue;
    if (c.code === "X" || c.code === "P") nghi += 1;
    else cong += 1;
  }
  return { cong, nghi };
}

export const NHAN_THU = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const;

/**
 * Người nào ĐƯỢC LIỆT KÊ ở khối đang xem (chủ dự án chốt 28/11/2026: người Hội sở đi làm ở cơ sở vẫn chỉ hiện ở HO; giáo viên cơ sở không hiện ở HO).
 *   · Có khung ca tuần đang mở ở ĐÂU ĐÓ ⇒ chỉ hiện ở khối có khung. Một ô lẻ chịu công ở khối khác (đơn nghỉ, đổi ca, mã "Làm tại CS1") KHÔNG kéo người sang.
 *   · Chưa có khung ở đâu (mới import ô) ⇒ giữ đường cũ: hiện ở khối có ô — không để ai biến mất khỏi mọi lưới.
 */
export function nguoiThuocKhoi(coSo: string, khungCuaNguoi: ReadonlySet<string> | undefined): boolean {
  return !khungCuaNguoi || khungCuaNguoi.size === 0 || khungCuaNguoi.has(coSo);
}

/**
 * Ô chịu công ở khối khác chỉ ĐỌC khi khối đó CŨNG liệt kê người này (có khung ở đó) — còn chỗ để sửa. Ngược lại phải sửa được ngay tại đây,
 * không thì ô không còn lưới nào sửa được.
 */
export function oCuaKhoiKhac(khoiChiuCong: string, coSo: string, khungCuaNguoi: ReadonlySet<string> | undefined): boolean {
  if (khoiChiuCong === coSo) return false;
  if (!khungCuaNguoi || khungCuaNguoi.size === 0) return true;
  return khungCuaNguoi.has(khoiChiuCong);
}
