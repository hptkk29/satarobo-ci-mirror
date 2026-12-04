import { chuanHoaCau, type CauHoiGoc } from "@/lib/lms/cham-bai/chuan-hoa";

/**
 * MOBILE-25 — một câu của đề dưới dạng màn làm bài WEB được phép thấy. LIỆT KÊ từng trường (không bao giờ «bản gốc trừ vài khoá»): đáp án đúng ở lại máy chủ.
 * `chonMot` lấy từ ĐÚNG phép chuẩn hoá mà ứng dụng và máy chấm dùng — trước bản này web vẽ mọi câu `MULTIPLE_CHOICE` thành chọn nhiều, kể cả câu một đáp án.
 * Câu không chuẩn hoá được (đề lỗi) giữ cách vẽ cũ; câu đó đằng nào cũng chờ giáo viên chấm.
 */
export type CauChoWeb = { eqId: string; type: string; text: string; points: number; choices: { id: string; text: string }[]; chonMot: boolean };

export function cauChoWeb(goc: CauHoiGoc): CauChoWeb {
  const r = chuanHoaCau(goc);
  const chonMot = r.ok ? r.cau.dang === "chon_mot" || r.cau.dang === "dung_sai" : goc.type === "TRUE_FALSE";
  return { eqId: goc.id, type: goc.type, text: goc.text, points: goc.points, choices: [...goc.choices].sort((a, b) => a.order - b.order).map((c) => ({ id: c.id, text: c.text })), chonMot };
}
