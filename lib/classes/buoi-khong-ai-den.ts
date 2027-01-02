// lib/classes/buoi-khong-ai-den.ts — "Buổi này cho nghỉ & lùi lịch được không?" THUẦN (màn hình và máy chủ cùng hỏi — luật 12).
//
// 31/12/2026, lớp sata4.17h30-T6.CS2-P302: lớp có đúng một bé, bé không đến, giáo viên điểm danh vắng và chốt buổi ⇒ hệ thống khoá mọi
// đường dời vì "đã điểm danh". Điểm danh TOÀN VẮNG nghĩa là bài chưa được dạy, nên vẫn cho nghỉ và lùi bài sang buổi kế tiếp.
import type { AttendanceStatus } from "@prisma/client";

export const CO_MAT: readonly AttendanceStatus[] = ["PRESENT", "LATE"];

/** Đã có điểm danh và KHÔNG bé nào có mặt. Chưa điểm danh KHÔNG phải vắng. */
export function khongAiDen(p: { soDiemDanh: number; soCoMat: number }): boolean {
  return p.soDiemDanh > 0 && p.soCoMat === 0;
}

/** Nút "Nghỉ & lùi lịch" có hiện không. Bài tập / ảnh / buổi bù đã xếp thì chỉ máy chủ biết và từ chối kèm lý do. */
export function choNghiLuiLich(p: { status: string; soDiemDanh: number; soCoMat: number; soNhanXet: number }): boolean {
  if (p.status === "CANCELLED" || p.soNhanXet > 0) return false;
  return khongAiDen(p) || (p.status !== "COMPLETED" && p.soDiemDanh === 0);
}
