import { createHash, createHmac, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";

import type { CauHoiGoc } from "@/lib/lms/cham-bai/chuan-hoa";
import { getSigningSecret } from "@/lib/security/signing-key";

/**
 * MOBILE-25 — BẢN GHIM ĐỀ + HẠN CHÓT của một lượt thi, MỘT chỗ cho web và ứng dụng (trước đây chỉ ứng dụng ghim; web chấm trên đề đang sống).
 * Đây là «chính sách theo bài» của lượt: điểm từng câu, ngưỡng đạt, thời lượng, giờ đóng, số lượt, cờ cho xem kết quả — chụp từ `Exam` lúc BẮT ĐẦU.
 * Cột dùng lại của `ExamAttempt` (không migration): `contentSnapshot`, `contentHash`, `seed`, `deadlineAt`.
 */
export type AnhChupDe = { v: 1; tieuDe: string; thoiLuongPhut: number; tongDiem: number; diemDat: number; xaoCau: boolean; xaoLuaChon: boolean; hienKetQua: boolean; soLuotToiDa: number; cau: CauHoiGoc[] };

/** Các cột của `Exam` đi vào bản ghim. */
export const CHON_DE_GHIM = { title: true, durationMinutes: true, totalPoints: true, passingScore: true, shuffleQuestions: true, shuffleChoices: true, showResultAfterSubmit: true, maxAttempts: true, closeAt: true } as const;
export type DeDeGhim = { title: string; durationMinutes: number; totalPoints: number; passingScore: number; shuffleQuestions: boolean; shuffleChoices: boolean; showResultAfterSubmit: boolean; maxAttempts: number | null; closeAt: Date | null };

export const bamAnhChup = (a: AnhChupDe): string => createHash("sha256").update(JSON.stringify(a)).digest("hex").slice(0, 32);
/** Hạt HIỆU LỰC của lượt: trộn bí mật máy chủ — id mờ/xáo không tính lại được từ dữ liệu DB một mình. */
export const seedHieuLuc = (seed: string): string => createHmac("sha256", getSigningSecret()).update(`lms-seed|${seed}`).digest("hex");
export const hatMoi = (): string => randomBytes(16).toString("hex");

/** `null` = lượt chưa ghim, hoặc bản ghim hỏng. */
export function docAnhChupDe(raw: unknown): AnhChupDe | null {
  const a = raw as AnhChupDe | null | undefined;
  return a && a.v === 1 && Array.isArray(a.cau) ? a : null;
}

/** Hạn chót = min(bắt đầu + thời lượng, đóng đề). */
export function hanCuaLuot(batDau: Date, thoiLuongPhut: number, dongLuc: Date | null): Date {
  const theoGio = new Date(batDau.getTime() + thoiLuongPhut * 60_000);
  return dongLuc && dongLuc.getTime() < theoGio.getTime() ? dongLuc : theoGio;
}

/** Hạn chót HIỆU LỰC của một lượt: cột máy chủ giữ (`deadlineAt`); lượt chưa ghim (tạo trước bản này) tính từ đề hiện hành như cũ. */
export const hanHieuLuc = (luot: { startedAt: Date; deadlineAt: Date | null }, de: { durationMinutes: number; closeAt: Date | null }): Date =>
  luot.deadlineAt ?? hanCuaLuot(luot.startedAt, de.durationMinutes, de.closeAt);

/** Toàn bộ câu + đáp án chuẩn của đề HIỆN HÀNH (chỉ máy chủ đọc). */
export async function docCauHoiSong(tx: Prisma.TransactionClient, examId: string): Promise<CauHoiGoc[]> {
  const qs = await tx.examQuestion.findMany({
    where: { examId },
    orderBy: { order: "asc" },
    select: { id: true, points: true, question: { select: { type: true, text: true, imageUrl: true, correctAnswer: true, meta: true, choices: { orderBy: { order: "asc" }, select: { id: true, order: true, text: true, isCorrect: true, imageUrl: true } } } } },
  });
  return qs.map((q) => ({ id: q.id, type: q.question.type, text: q.question.text, imageUrl: q.question.imageUrl, correctAnswer: q.question.correctAnswer, meta: q.question.meta, choices: q.question.choices, points: q.points }));
}

export function dungAnhChupDe(de: DeDeGhim, cau: CauHoiGoc[]): AnhChupDe {
  return { v: 1, tieuDe: de.title, thoiLuongPhut: de.durationMinutes, tongDiem: de.totalPoints, diemDat: de.passingScore, xaoCau: de.shuffleQuestions, xaoLuaChon: de.shuffleChoices, hienKetQua: de.showResultAfterSubmit, soLuotToiDa: de.maxAttempts ?? 1, cau };
}

/** Bốn cột ghim của một lượt (ghi khi tạo lượt, hoặc ghim bù cho lượt dở tạo trước bản này — giữ giờ bắt đầu thật). */
export function cotGhim(anh: AnhChupDe, batDau: Date, dongLuc: Date | null, seed: string = hatMoi()) {
  return { contentSnapshot: anh as unknown as Prisma.InputJsonValue, contentHash: bamAnhChup(anh), seed, deadlineAt: hanCuaLuot(batDau, anh.thoiLuongPhut, dongLuc) };
}
