// lib/enrollments/quay-lai-lop-cu.ts — CHUYỂN HỌC VIÊN QUAY LẠI LỚP ĐÃ TỪNG HỌC.
//
// Sự cố 13/12/2026: chuyển A → B rồi không chuyển về A được ("HS đã có enrollment ở lớp đích (status: TRANSFERRED)"), vì mỗi học viên × lớp chỉ có MỘT
// ghi danh chưa xoá mềm. Chủ dự án chốt: Quản lý cơ sở phải tự chuyển được, không nhờ kỹ thuật sửa DB.
// Cách làm: MỞ LẠI chính dòng ghi danh cũ (không xoá, không tạo dòng thứ hai) — biên lai và hoa hồng đang trỏ dòng đó vẫn đúng.
import type { EnrollmentStatus } from "@prisma/client";
import { nhanTrangThaiGhiDanh } from "@/lib/enrollments/ghi-danh-cu-trong-lop";

/** Ghi danh đã kết thúc ở lớp đích mà phép chuyển lớp được mở lại. */
export const TRANG_THAI_MO_LAI = ["TRANSFERRED", "CANCELLED", "WITHDREW"] as const satisfies readonly EnrollmentStatus[];

export type PhanTien = { coGia: boolean; soKhoan: number };

/** THUẦN — `null` ⇒ mở lại được; chuỗi ⇒ câu chặn cho người dùng. */
export function cauChanQuayLai(cuOLopDich: PhanTien & { status: EnrollmentStatus; soHoanTienBaoLuu: number }, dangHoc: PhanTien): string | null {
  const nhan = nhanTrangThaiGhiDanh(cuOLopDich.status);
  if (!(TRANG_THAI_MO_LAI as readonly string[]).includes(cuOLopDich.status)) return `Học viên đã có trong lớp này (trạng thái: ${nhan}).`;
  if (cuOLopDich.soHoanTienBaoLuu > 0) {
    return `Ghi danh cũ của học viên ở lớp này (${nhan}) có hồ sơ hoàn tiền / bảo lưu — liên hệ kế toán trước khi chuyển về.`;
  }
  // Cả hai dòng cùng mang tiền ⇒ phép mang giá + khoản thu sẽ bỏ qua và tiền nằm kẹt ở dòng vừa rời đi.
  if ((cuOLopDich.coGia || cuOLopDich.soKhoan > 0) && (dangHoc.coGia || dangHoc.soKhoan > 0)) {
    return `Cả ghi danh cũ ở lớp này lẫn ghi danh đang học đều có học phí / khoản thu — liên hệ kế toán gộp tiền về một ghi danh trước khi chuyển.`;
  }
  return null;
}
