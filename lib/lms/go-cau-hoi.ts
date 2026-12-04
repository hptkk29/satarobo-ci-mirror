import type { Prisma } from "@prisma/client";

import { docAnhChupDe } from "@/lib/lms/de-ghim";

/**
 * Cổng GỠ CÂU HỎI khỏi đề. Lượt chấm theo bản đề ghim lúc bắt đầu, nhưng câu trả lời và điểm vẫn cần dòng `ExamQuestion` (khoá ngoại).
 * Gỡ câu khi còn lượt ĐANG LÀM hoặc CHỜ CHẤM đã ghim câu đó thì: người làm không lưu được câu trong đề của mình, và câu chờ không còn chỗ cho giáo viên ghi điểm.
 * Lượt đã chấm xong không bị ảnh hưởng. (Lượt đã có dòng trả lời cho câu này thì khoá ngoại vốn đã chặn.)
 * `null` = được gỡ. Chỉ đọc; gọi trong giao dịch TRƯỚC phép xoá.
 */
export async function loiGoCauKhiConLuotMo(tx: Prisma.TransactionClient, examId: string, examQuestionId: string): Promise<string | null> {
  const mo = await tx.examAttempt.findMany({ where: { examId, status: { in: ["IN_PROGRESS", "SUBMITTED"] } }, select: { contentSnapshot: true } });
  const so = mo.filter((l) => docAnhChupDe(l.contentSnapshot)?.cau.some((q) => q.id === examQuestionId)).length;
  return so === 0
    ? null
    : `Chưa gỡ được: còn ${so} lượt thi đang làm hoặc chờ chấm đã bắt đầu với câu này. Gỡ lúc này thì học viên không lưu được và giáo viên không còn chỗ chấm câu đó. Hãy chờ các lượt ấy được nộp và chấm xong, hoặc tạo đề mới.`;
}
