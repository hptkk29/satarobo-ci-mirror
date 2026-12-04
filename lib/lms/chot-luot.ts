import type { Prisma } from "@prisma/client";

import { chamLuotThi, coNoiDungTraLoi, type KetQuaChamLuot } from "@/lib/lms/cham-bai/cham-luot";
import { CHINH_SACH_MAC_DINH, type ChinhSachCham } from "@/lib/lms/cham-bai/cham";
import { ganTepCauTraLoi, khoaLuotThi } from "@/lib/lms/ban-nop-db";
import { bamAnhChup, docAnhChupDe, docCauHoiSong, dungAnhChupDe, hatMoi, hanHieuLuc, seedHieuLuc, CHON_DE_GHIM, type AnhChupDe, type DeDeGhim } from "@/lib/lms/de-ghim";
import { markHomeworkAfterAttempt } from "@/lib/lms/exam-access";

/**
 * MOBILE-25 — MỘT chỗ KHOÁ + CHỐT một lượt thi. Ba nơi gọi: web `submitAttempt`, ứng dụng `nopLuot`, tác vụ chốt hết giờ.
 * Luật bất biến: CHỈ lượt `IN_PROGRESS` đọc DƯỚI khoá mới được chốt — lượt đã nộp không bao giờ được chấm lại.
 */
type Tx = Prisma.TransactionClient;

/** Chuỗi khoá của một lượt (thứ tự cố định — `ban-nop-db.ts`). Gọi SAU khi đã kiểm sở hữu. */
export async function khoaDongLuot(tx: Tx, attemptId: string, studentId: string): Promise<void> {
  await khoaLuotThi(tx, attemptId);
  await tx.$queryRaw`SELECT "id" FROM "ExamAnswer" WHERE "attemptId" = ${attemptId} ORDER BY "id" FOR UPDATE`;
  await tx.$queryRaw`SELECT "id" FROM "ExamAttempt" WHERE "id" = ${attemptId} AND "studentId" = ${studentId} FOR UPDATE`;
}

export const CHON_LUOT_DE_CHOT = {
  id: true, examId: true, studentId: true, status: true, startedAt: true, submittedAt: true, deadlineAt: true, contentSnapshot: true, contentHash: true, seed: true,
  answers: { select: { id: true, examQuestionId: true, answerData: true, selectedChoiceIds: true, textAnswer: true, answeredAt: true } },
  exam: { select: { ...CHON_DE_GHIM } },
} satisfies Prisma.ExamAttemptSelect;

export type LuotDeChot = {
  id: string; examId: string; studentId: string; status: string; startedAt: Date; submittedAt: Date | null; deadlineAt: Date | null;
  contentSnapshot: unknown; contentHash: string | null; seed: string | null;
  answers: { id: string; examQuestionId: string; answerData: unknown; selectedChoiceIds: string[]; textAnswer: string | null; answeredAt: Date | null }[];
  exam: DeDeGhim;
};

export const hanCuaLuotDangLuu = (l: LuotDeChot): Date => hanHieuLuc(l, l.exam);

export type KetQuaChot = KetQuaChamLuot & { daCham: boolean; tongDiem: number };

/**
 * Chấm bằng engine duy nhất rồi ghi: điểm từng câu, trạng thái lượt, vé tệp, bài về nhà. Gọi TRONG giao dịch, sau `khoaDongLuot`, với bản đọc dưới khoá.
 * Câu chờ giáo viên được ghi một dòng `isCorrect/score = null` (kể cả khi bỏ trống) để màn chấm tay thấy nó. Câu đã bị gỡ khỏi đề sau khi bắt đầu
 * không còn chỗ để ghi dòng (khoá ngoại) nhưng vẫn được tính vào kết quả.
 */
export async function chotLuotTrongTx(tx: Tx, l: LuotDeChot, y: { nopLuc: Date; now: Date; cs?: ChinhSachCham }): Promise<KetQuaChot> {
  if (l.status !== "IN_PROGRESS") throw new Error("chotLuotTrongTx: lượt đã nộp — không chấm lại");
  const song = await docCauHoiSong(tx, l.examId);
  const daGhim = docAnhChupDe(l.contentSnapshot);
  // Lượt dở tạo trước bản này chưa có bản ghim: chấm theo đề hiện hành (như trước) và GHIM LẠI đúng đề đã dùng để chấm.
  const anh: AnhChupDe = daGhim ?? dungAnhChupDe(l.exam, song);
  const seed = l.seed ?? hatMoi();
  const traLoi = new Map(l.answers.map((a) => [a.examQuestionId, a] as const));
  const kq = chamLuotThi({ de: anh.cau, traLoi, hat: seedHieuLuc(seed), cs: y.cs ?? CHINH_SACH_MAC_DINH });

  // Đề đang sống CHỈ để biết câu nào còn chỗ ghi dòng (khoá ngoại) — không tham gia chấm.
  const conTrongDe = new Set(song.map((q) => q.id));
  for (const { cauHoiId, kq: k } of kq.cau) {
    const diem = k.trangThai === "tu_dong" ? { isCorrect: k.dung, score: k.diem } : { isCorrect: null, score: null };
    const hang = traLoi.get(cauHoiId);
    if (hang) await tx.examAnswer.update({ where: { id: hang.id }, data: diem });
    else if (conTrongDe.has(cauHoiId)) await tx.examAnswer.create({ data: { attemptId: l.id, examQuestionId: cauHoiId, ...diem } });
  }
  // Câu trả lời của một câu KHÔNG nằm trong bản đề của lượt (thêm vào đề sau khi bắt đầu): không chấm máy, không xoá — để giáo viên thấy.
  const trongDeLuot = new Set(anh.cau.map((q) => q.id));
  const ngoaiDe = l.answers.filter((a) => !trongDeLuot.has(a.examQuestionId) && coNoiDungTraLoi(a));
  const daCham = !kq.tong.canGiaoVien && ngoaiDe.length === 0;

  await tx.examAttempt.update({
    where: { id: l.id },
    data: {
      ...(daGhim ? {} : { contentSnapshot: anh as unknown as Prisma.InputJsonValue, contentHash: bamAnhChup(anh), seed, deadlineAt: hanCuaLuotDangLuu(l) }),
      ...(daCham ? { status: "GRADED" as const, submittedAt: y.nopLuc, gradedAt: y.now, totalScore: kq.tong.tongDiem, passed: kq.tong.tongDiem >= anh.diemDat } : { status: "SUBMITTED" as const, submittedAt: y.nopLuc }),
    },
  });
  // Tệp «nộp sản phẩm» trong bài ⇒ ATTACHED, nếu không cron dọn vé coi là tệp bỏ dở và xoá bài làm.
  await ganTepCauTraLoi(tx, { attemptId: l.id, studentId: l.studentId, cauTraLoi: l.answers, now: y.now });
  await markHomeworkAfterAttempt(tx, { studentId: l.studentId, examId: l.examId, graded: daCham });
  return { ...kq, daCham, tongDiem: kq.tong.tongDiem };
}
