import type { Prisma } from "@prisma/client";
import { revisionBaiNop } from "@/lib/mobile-api/toan-ven-bai-nop";

/**
 * MOBILE-17 (P0) — MỘT chỗ KHOÁ + ĐỌC dữ liệu bài nộp mà web, ứng dụng và người chấm cùng ghi. Đường ghi nào cũng phải: khoá ở đây → đọc → so revision → ghi, trong MỘT giao dịch.
 * Thứ tự khoá (đổi thứ tự là khoá chết):
 *  · bài tập: khoá tư vấn (bài, học viên) → dòng `AssignmentSubmission`. Người chấm chỉ khoá dòng.
 *  · lượt thi: khoá tư vấn của LƯỢT → dòng `ExamAnswer` (theo `id`) → dòng `ExamAttempt`.
 * Khoá tư vấn là thứ xếp hàng được cả khi CHƯA có dòng nào; khoá dòng xếp hàng với người ghi không xin khoá tư vấn (người chấm).
 * Chuỗi khoá phải giữ NGUYÊN VĂN: hai phía dùng hai chuỗi khác nhau là không còn khoá gì.
 */
type Tx = Prisma.TransactionClient;

/** Người chấm / ghi nhận hộ đứng trên bản cũ. Ném TRONG giao dịch (QA-05) để không phép ghi nào còn lại; nơi gọi bắt và trả nguyên câu cho người dùng. */
export class LoiBaiNopDaDoi extends Error {}
export const LOI_CHAM_BAN_CU = "Bài nộp đã thay đổi sau khi bạn mở (học viên vừa nộp lại hoặc sửa). Điểm CHƯA được lưu — hãy tải lại trang, xem bản mới rồi chấm.";
export const LOI_CHAM_LOP_BAN_CU = "Có học viên vừa nộp hoặc sửa bài sau khi bạn mở bảng chấm — CHƯA lưu điểm nào. Hãy tải lại trang, xem bài mới rồi chấm lại.";
export const LOI_GHI_NHAN_DE_BAI_DA_NOP = "Học viên đã nộp bài này (trang của bạn đã cũ) — CHƯA ghi gì. Hãy tải lại trang để xem bài đã nộp.";

export const CHON_BAI_NOP = {
  id: true, status: true, textAnswer: true, submittedAt: true,
  files: { select: { id: true, uploadId: true, storageKey: true, fileUrl: true, fileName: true, mimeType: true, fileSize: true }, orderBy: { createdAt: "asc" } },
  answers: { select: { questionId: true, answer: true } },
} satisfies Prisma.AssignmentSubmissionSelect;
export type BaiNopDb = Prisma.AssignmentSubmissionGetPayload<{ select: typeof CHON_BAI_NOP }>;

export const docBaiNop = (tx: Tx, assignmentId: string, studentId: string) => tx.assignmentSubmission.findUnique({ where: { assignmentId_studentId: { assignmentId, studentId } }, select: CHON_BAI_NOP });

/** Khoá của NGƯỜI NỘP (web lẫn ứng dụng) cho một (bài, học viên). Sau lời gọi này, bản đọc được đúng là bản sẽ bị ghi đè. */
export async function khoaBaiNopCuaHocVien(tx: Tx, assignmentId: string, studentId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`lms-nop:${assignmentId}:${studentId}`}, 0))`;
  await tx.$queryRaw`SELECT "id" FROM "AssignmentSubmission" WHERE "assignmentId" = ${assignmentId} AND "studentId" = ${studentId} FOR UPDATE`;
}

/** Khoá của NGƯỜI CHẤM / ghi nhận hộ (theo mã bài nộp). */
export async function khoaDongBaiNop(tx: Tx, submissionId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "AssignmentSubmission" WHERE "id" = ${submissionId} FOR UPDATE`;
}

/**
 * Cổng CHẤM: khoá dòng, đọc lại DƯỚI KHOÁ, đòi đúng bản người chấm đã xem (`revision` màn chấm gửi lên). Điểm không bao giờ rơi lên bản chưa ai xem —
 * chấm xong là bài khoá, học viên không nộp lại được. Gọi trong giao dịch, TRƯỚC phép ghi đầu tiên.
 */
export async function chanChamBanCu(tx: Tx, submissionId: string, revisionDaXem: string | null | undefined): Promise<void> {
  await khoaDongBaiNop(tx, submissionId);
  const b = await tx.assignmentSubmission.findUnique({ where: { id: submissionId }, select: CHON_BAI_NOP });
  const hienTai = revisionBaiNop(b);
  if (hienTai === null) throw new LoiBaiNopDaDoi("HS chưa nộp — không thể chấm");
  if (hienTai !== revisionDaXem) throw new LoiBaiNopDaDoi(LOI_CHAM_BAN_CU);
}

/** Cổng «ghi nhận hộ» (nhập thay bài giấy/Zalo): chỉ khi học viên CHƯA nộp — xét dưới khoá, không theo trang đã mở. */
export async function chanGhiNhanDeBaiDaNop(tx: Tx, submissionId: string): Promise<void> {
  await khoaDongBaiNop(tx, submissionId);
  const b = await tx.assignmentSubmission.findUnique({ where: { id: submissionId }, select: { status: true } });
  if (b?.status !== "NOT_SUBMITTED") throw new LoiBaiNopDaDoi(LOI_GHI_NHAN_DE_BAI_DA_NOP);
}

/** Xếp hàng mọi lượt BẮT ĐẦU của một (đề, học viên) — web và ứng dụng cùng bấm không đẻ hai lượt dở. */
export async function khoaBatDauThi(tx: Tx, examId: string, studentId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`thi-bat-dau:${examId}:${studentId}`}, 0))`;
}

/** Xếp hàng mọi phép LƯU CÂU / NỘP của một lượt. Phải là lời gọi ĐẦU TIÊN trong giao dịch. */
export async function khoaLuotThi(tx: Tx, attemptId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`thi-luot:${attemptId}`}, 0))`;
}

/**
 * Tệp «nộp sản phẩm» đã dùng trong bài được nộp ⇒ vé `ATTACHED`. Đường nộp NÀO bỏ bước này là cron dọn vé «tải lên mà không gắn» (`don-ve-tai-len.ts`) xoá tệp bài làm sau 7 ngày.
 */
export async function ganTepCauTraLoi(tx: Tx, input: { attemptId: string; studentId: string; cauTraLoi: readonly { answerData: unknown }[]; now: Date }): Promise<void> {
  const tepDung = input.cauTraLoi.flatMap((x) => {
    const d = x.answerData as { dang?: unknown; tepIds?: unknown } | null;
    return d && d.dang === "nop_san_pham" && Array.isArray(d.tepIds) ? d.tepIds.filter((t): t is string => typeof t === "string") : [];
  });
  if (tepDung.length > 0) await tx.mobileUpload.updateMany({ where: { id: { in: tepDung }, attemptId: input.attemptId, studentId: input.studentId, status: "UPLOADED" }, data: { status: "ATTACHED", attachedAt: input.now } });
}
