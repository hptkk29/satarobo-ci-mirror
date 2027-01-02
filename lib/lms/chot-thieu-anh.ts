// lib/lms/chot-thieu-anh.ts — khi nào được chốt một buổi THIẾU ẢNH. THUẦN; nút và máy chủ cùng hỏi ở đây.
//
// Chủ dự án 31/12/2026: buổi cũ đã đủ điểm danh + nhận xét nhưng không ai chụp ảnh thì kẹt vĩnh viễn, kể cả với quản trị —
// ảnh của một buổi đã qua không chụp lại được. Chỉ Quản trị tối cao được bỏ qua ẢNH, và phải ghi lý do (vào nhật ký).
// Điểm danh và nhận xét KHÔNG bỏ qua được: hai việc đó làm bù lúc nào cũng được.

export const LY_DO_THIEU_ANH_TOI_THIEU = 5;

type Viec = { attendanceDone: boolean; feedbackDone: boolean; photoDone: boolean };

/** Buổi chỉ còn thiếu đúng ảnh. */
export function chiThieuAnh(work: Viec): boolean {
  return work.attendanceDone && work.feedbackDone && !work.photoDone;
}

export function lyDoThieuAnhHopLe(lyDo: string | null): lyDo is string {
  return typeof lyDo === "string" && lyDo.trim().length >= LY_DO_THIEU_ANH_TOI_THIEU;
}

/** Máy chủ: cho chốt dù chưa đủ ba việc? */
export function duocChotThieuAnh(p: { work: Viec; laQuanTriToiCao: boolean; lyDo: string | null }): boolean {
  return p.laQuanTriToiCao && chiThieuAnh(p.work) && lyDoThieuAnhHopLe(p.lyDo);
}
