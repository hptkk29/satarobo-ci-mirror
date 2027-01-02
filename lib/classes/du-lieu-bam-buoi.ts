// lib/classes/du-lieu-bam-buoi.ts — "buổi này đang mang dữ liệu gì". Tách khỏi `lib/cham-cong/don/hoan-tac.ts` (28/11/2026): `cancelSession` cần nó để
// ghi nhật ký, mà `hoan-tac` lại import `adjust` ⇒ để nguyên chỗ cũ là import vòng.
import type { Prisma } from "@prisma/client";

/**
 * Số dòng dữ liệu nghiệp vụ đang bám vào một buổi học — buổi BÙ có bất kỳ dòng nào thì đã "phát sinh
 * dữ liệu", gỡ nó là xoá dấu vết của việc đã xảy ra. Đọc TRONG giao dịch (cùng ảnh với phép ghi).
 * Phủ mọi bảng trỏ tới buổi học, kể cả cột phẳng không FK (`Attendance.makeupSessionId`, `MakeupNeed`).
 */
export async function duLieuBamVaoBuoi(tx: Prisma.TransactionClient, sessionId: string): Promise<string[]> {
  const dem: [string, Promise<number>][] = [
    ["điểm danh", tx.attendance.count({ where: { OR: [{ sessionId }, { makeupSessionId: sessionId }] } })],
    ["nhận xét", tx.studentSessionFeedback.count({ where: { classSessionId: sessionId } })],
    ["bài tập về nhà", tx.homeworkAssignment.count({ where: { classSessionId: sessionId } })],
    ["bài tập", tx.assignment.count({ where: { classSessionId: sessionId } })],
    ["ảnh lớp", tx.classSessionMedia.count({ where: { classSessionId: sessionId } })],
    ["ảnh / video", tx.mediaAsset.count({ where: { classSessionId: sessionId } })],
    ["duyệt ảnh", tx.sessionMediaReview.count({ where: { classSessionId: sessionId } })],
    ["đánh giá kỹ năng", tx.studentSkillAssessment.count({ where: { classSessionId: sessionId } })],
    ["phiếu đánh giá", tx.evalResponse.count({ where: { classSessionId: sessionId } })],
    // Bé ghép CHƯA học (SCHEDULED) không phải dữ liệu đã phát sinh: nơi gỡ buổi gọi `doiBuoiGhepTheoBai` đưa bé về buổi cùng bài (31/12/2026).
    ["học bù xếp vào", tx.makeupNeed.count({ where: { makeupSessionId: sessionId, status: { not: "SCHEDULED" } } })],
    ["yêu cầu phụ huynh", tx.parentRequest.count({ where: { sessionId } })],
    ["bài giảng SCORM", tx.scormAttempt.count({ where: { classSessionId: sessionId } })],
  ];
  const so = await Promise.all(dem.map(([, p]) => p));
  return dem.filter((_, i) => so[i]! > 0).map(([ten]) => ten);
}
