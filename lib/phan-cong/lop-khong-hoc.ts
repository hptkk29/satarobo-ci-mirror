// lib/phan-cong/lop-khong-hoc.ts — "Buổi này có DẠY không?" THUẦN — không DB, không đồng hồ.
//
// Chủ dự án chốt 29/11/2026: lớp có phân công nhưng KHÔNG học viên nào có mặt thì không tính là buổi dạy (đứng chính lẫn trợ giảng);
// ca đó tính theo phần còn lại (có phân công trực ⇒ tiền trực nhiều lên). CHỈ áp khi điểm danh ĐÃ ĐỦ — chưa điểm danh KHÔNG phải vắng.
import type { AttendanceStatus, MakeupParticipantAttendance } from "@prisma/client";
import { attendanceCoversRoster } from "@/lib/lms/session-order";

const CO_MAT: readonly AttendanceStatus[] = ["PRESENT", "LATE"];

/**
 * Buổi lớp. "Điểm danh đủ" = buổi ĐÃ CHỐT, hoặc mọi em trong danh sách lớp đã có dòng điểm danh. Mọi dòng có mặt đều tính (kể cả em
 * đã chuyển lớp). `coKhachHocBu` = có em học bù ghé đúng buổi này.
 */
export function buoiLopKhongHoc(p: {
  diemDanh: readonly { studentId: string; status: AttendanceStatus }[];
  daChot: boolean;
  siSo: readonly string[];
  coKhachHocBu: boolean;
}): boolean {
  if (!p.diemDanh.length || p.coKhachHocBu || p.diemDanh.some((d) => CO_MAT.includes(d.status))) return false;
  return p.daChot || attendanceCoversRoster(p.diemDanh.map((d) => d.studentId), p.siSo);
}

/** Case học bù / học vượt: em bị gỡ không tính; còn em chưa điểm danh ⇒ chưa kết luận. */
export function caseBuKhongHoc(thamGia: readonly MakeupParticipantAttendance[]): boolean {
  const con = thamGia.filter((t) => t !== "REMOVED");
  return con.length > 0 && con.every((t) => t === "ABSENT");
}
