// lib/hoc-bu/dong-bo-nhan-xet-buoi-goc.ts — nhận xét học bù ĐỒNG BỘ về phiếu nhận xét của BUỔI VẮNG GỐC (chủ dự án chốt 02/12/2026).
//
// Một học viên có nhận xét theo từng buổi (`StudentSessionFeedback`, khoá (buổi, học viên)). Học bù / học vượt hay học thường, nhận xét của
// buổi nào thì ghi vào ĐÚNG chỗ của buổi đó, mọi màn (admin lớp · buổi · hồ sơ học viên · cổng phụ huynh · PDF) đọc MỘT nguồn.
// `MakeupCaseStudent.teacherEvaluation/evaluationRubric` vẫn giữ (phiếu của riêng lượt bù) nhưng mỗi lần ghi phải đẩy bản sao về đây,
// CÙNG giao dịch. Điểm danh của buổi gốc KHÔNG đổi (vẫn VẮNG + nhãn đã bù).
import type { Prisma } from "@prisma/client";
import { phieuCoNoiDung } from "@/lib/hoc-bu/phieu-co-noi-dung";

type Tx = Prisma.TransactionClient;

export async function dongBoNhanXetVeBuoiGoc(tx: Tx, caseStudentId: string): Promise<boolean> {
  const m = await tx.makeupCaseStudent.findUnique({
    where: { id: caseStudentId },
    select: {
      teacherEvaluation: true,
      evaluationRubric: true,
      evaluatedById: true,
      originalSessionId: true,
      makeupNeed: { select: { studentId: true, missedSessionId: true } },
    },
  });
  if (!m) return false;
  const buoiGoc = m.originalSessionId ?? m.makeupNeed.missedSessionId;
  const studentId = m.makeupNeed.studentId;
  if (!buoiGoc || !studentId || !m.evaluatedById) return false;
  if (!phieuCoNoiDung({ teacherEvaluation: m.teacherEvaluation, evaluationRubric: m.evaluationRubric })) return false;
  const rubric = m.evaluationRubric as Prisma.InputJsonValue | null;
  await tx.studentSessionFeedback.upsert({
    where: { classSessionId_studentId: { classSessionId: buoiGoc, studentId } },
    create: {
      classSessionId: buoiGoc,
      studentId,
      comment: m.teacherEvaluation,
      ...(rubric ? { rubric } : {}),
      createdById: m.evaluatedById,
    },
    update: {
      comment: m.teacherEvaluation,
      ...(rubric ? { rubric } : {}),
    },
  });
  return true;
}
