import { db } from "@/lib/db";
import { chotLuotTrongTx, khoaDongLuot, CHON_LUOT_DE_CHOT } from "@/lib/lms/chot-luot";

/**
 * MOBILE-25 — MÁY CHỦ CHỐT lượt thi lớp offline đã QUÁ HẠN mà không client nào nộp (đóng máy, mất mạng, tab còn xung đột). Trước bản này không có cơ chế nào:
 * lượt đứng «đang làm» tới khi có người mở lại trang.
 *  · Chốt đúng bản máy chủ đang giữ, bằng engine chung; `submittedAt` = HẠN CHÓT (sau hạn không câu nào lưu thêm được nên bản chốt không phụ thuộc giờ chạy).
 *  · Chỉ lượt ĐÃ GHIM hạn (`deadlineAt`). Lượt dở tạo trước khi web ghim đề không có hạn trên máy chủ ⇒ KHÔNG đụng, chỉ đếm.
 *  · MẶC ĐỊNH CHỈ BÁO CÁO. Ghi thật cần `choPhepGhi` (env `LMS_CHOT_LUOT_THI_GHI=1`) — bật là quyết định của người vận hành (AUTH-12: không ghi quyền).
 *  · Mỗi lượt một giao dịch, cùng chuỗi khoá với hai đường nộp; đọc lại DƯỚI khoá nên không chấm đè lượt người học vừa nộp.
 *  · Kết quả chỉ có SỐ ĐẾM và mã lượt — không nội dung bài, không mã học viên.
 */
export const BIEN_CHO_PHUT = 5;
const TOI_DA_MOI_LUOT = 100;

export type KetQuaChotHetHan = { cheDo: "CHI_BAO_CAO" | "GHI"; quaHan: number; daChot: number; daBoQua: number; chuaGhimHan: number; loi: string[] };

export async function chotLuotThiHetHan(now: Date, y: { choPhepGhi: boolean }): Promise<KetQuaChotHetHan> {
  const moc = new Date(now.getTime() - BIEN_CHO_PHUT * 60_000);
  const dieuKien = { status: "IN_PROGRESS" as const, deadlineAt: { lt: moc } };
  const [quaHan, chuaGhimHan] = await Promise.all([db.examAttempt.count({ where: dieuKien }), db.examAttempt.count({ where: { status: "IN_PROGRESS", deadlineAt: null } })]);
  const kq: KetQuaChotHetHan = { cheDo: y.choPhepGhi ? "GHI" : "CHI_BAO_CAO", quaHan, daChot: 0, daBoQua: 0, chuaGhimHan, loi: [] };
  if (!y.choPhepGhi) return kq;

  const ds = await db.examAttempt.findMany({ where: dieuKien, orderBy: { deadlineAt: "asc" }, take: TOI_DA_MOI_LUOT, select: { id: true, studentId: true } });
  for (const x of ds) {
    try {
      const chot = await db.$transaction(async (tx) => {
        await khoaDongLuot(tx, x.id, x.studentId);
        const l = await tx.examAttempt.findFirst({ where: { id: x.id, studentId: x.studentId }, select: CHON_LUOT_DE_CHOT });
        if (!l || l.status !== "IN_PROGRESS" || !l.deadlineAt || l.deadlineAt.getTime() >= moc.getTime()) return false;
        await chotLuotTrongTx(tx, l, { nopLuc: l.deadlineAt, now });
        return true;
      });
      if (chot) kq.daChot += 1;
      else kq.daBoQua += 1;
    } catch {
      kq.loi.push(x.id);
    }
  }
  return kq;
}
