"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { khoaBatDauThi, khoaLuotThi } from "@/lib/lms/ban-nop-db";
import { chuanHoaCau, type CauHoiGoc } from "@/lib/lms/cham-bai/chuan-hoa";
import { chotLuotTrongTx, hanCuaLuotDangLuu, khoaDongLuot, CHON_LUOT_DE_CHOT } from "@/lib/lms/chot-luot";
import { cotGhim, docAnhChupDe, docCauHoiSong, dungAnhChupDe, hanHieuLuc, CHON_DE_GHIM } from "@/lib/lms/de-ghim";
import {
  LOI_BAI_THI_DA_DOI,
  LOI_CAU_DA_DOI,
  LOI_CHI_SUA_TREN_APP,
  LOI_CHUA_HET_GIO,
  LOI_LUOT_DA_NOP,
  type BanCauTraLoi,
  type KetQuaLuuCauWeb,
  type KetQuaNopThiWeb,
} from "@/lib/lms/ban-nop-web";
import { cauKhacBanDaThay, chiSuaTrenUngDung, cungCauWeb, revisionCau, revisionTungCau } from "@/lib/mobile-api/toan-ven-bai-nop";
import { kiemBaseRevision } from "@/lib/toan-ven/noi-dung";
import { portalDb, portalTx } from "@/lib/portal/db";
import { requireActiveStudent } from "@/lib/portal/session";
import { LOI_MUC_DANG_AN, mucBaiTapBaiThiDangHien } from "@/lib/portal/muc-tam-an";
import { studentCanAccessExam } from "@/lib/lms/exam-access";

// =============================================================================
// PORTAL EXAM ACTIONS — Phase T2.3
// Học sinh làm bài thi qua "site con". Mọi action verify attempt/exam thuộc
// activeSite.studentId (con đang chọn). LMS-12: cho thi lại tới exam.maxAttempts
// (mỗi lần = 1 ExamAttempt với attemptNo tăng dần).
// =============================================================================

type ActionResult<T = unknown> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

// Ownership đề thi: đề gắn lớp → enrollment active; đề DÙNG CHUNG (classId=null) →
// phải có HomeworkAssignment {studentId, examId} (trước đây chặn cứng `!classId →
// false` = ngõ cụt cho bài về nhà gắn exam dùng chung). Logic tách ra
// lib/lms/exam-access.ts (studentCanAccessExam) để test service-level.

export async function startAttempt(
  examId: string,
): Promise<ActionResult<{ attemptId: string }>> {
  const { ctx, studentId } = await requireActiveStudent({ choHocSinh: true });
  // Tạm ẩn 03/11/2026: action là endpoint công khai nên route 404 chưa đủ — từ chối ở đây (lib/portal/muc-tam-an.ts).
  if (!mucBaiTapBaiThiDangHien()) return { ok: false, error: LOI_MUC_DANG_AN };
  const pdb = portalDb({
    parentUserId: ctx.parentUserId,
    childIds: ctx.children.map((c) => c.id),
  });

  const exam = await pdb.exam.findUnique({
    where: { id: examId },
    select: {
      id: true,
      classId: true,
      status: true,
      openAt: true,
      ...CHON_DE_GHIM,
      _count: { select: { examQuestions: true } },
    },
  });
  if (!exam) return { ok: false, error: "Không tìm thấy đề thi" };
  if (
    !(await studentCanAccessExam({
      studentId,
      examId: exam.id,
      classId: exam.classId,
    }))
  ) {
    return {
      ok: false,
      error: "Đề thi không thuộc lớp hoặc chưa được giao cho con",
    };
  }
  if (exam.status !== "PUBLISHED") {
    return { ok: false, error: "Đề thi chưa mở" };
  }
  if (exam._count.examQuestions === 0) {
    return { ok: false, error: "Đề thi chưa có câu hỏi" };
  }
  const now = Date.now();
  if (exam.openAt && exam.openAt.getTime() > now) {
    return { ok: false, error: "Chưa đến giờ mở đề" };
  }
  if (exam.closeAt && exam.closeAt.getTime() < now) {
    return { ok: false, error: "Đề thi đã đóng" };
  }

  // MOBILE-17 — cùng khoá với ứng dụng (`batDauLuot`): web và app bấm cùng lúc vẫn chỉ ra MỘT lượt dở, nên câu trả lời không bị tách làm hai lượt.
  return portalTx(async (tx): Promise<ActionResult<{ attemptId: string }>> => {
    await khoaBatDauThi(tx, examId, studentId);

    // LMS-12 (thi lại): nếu đang có bài DỞ → trả lại để làm tiếp (không tạo trùng).
    const inProgress = await tx.examAttempt.findFirst({
      where: { examId, studentId, status: "IN_PROGRESS" },
      select: { id: true },
    });
    if (inProgress) {
      return { ok: true, attemptId: inProgress.id };
    }

    // Hết IN_PROGRESS → đếm số lần đã làm; chặn khi đã đạt maxAttempts.
    // maxAttempts null → mặc định 1 lần (đề cũ không cấu hình thi lại).
    const maxAttempts = exam.maxAttempts ?? 1;
    const count = await tx.examAttempt.count({ where: { examId, studentId } });
    if (count >= maxAttempts) {
      return {
        ok: false,
        error: `Đã hết lượt làm bài (tối đa ${maxAttempts} lần)`,
      };
    }

    // MOBILE-25 — ghim đề + hạn chót như ứng dụng: chấm, hiển thị và giờ đều theo bản này. Đề có câu máy không chấm được vẫn bắt đầu (câu đó chờ giáo viên).
    const batDau = new Date();
    const anh = dungAnhChupDe(exam, await docCauHoiSong(tx, examId));
    const created = await tx.examAttempt.create({
      data: { examId, studentId, status: "IN_PROGRESS", attemptNo: count + 1, startedAt: batDau, ...cotGhim(anh, batDau, exam.closeAt) },
      select: { id: true },
    });
    return { ok: true, attemptId: created.id };
  });
}

/** Bản đang lưu của MỘT câu, dưới dạng màn làm bài hiểu được. */
const banCauChoWeb = (h: { answerData: unknown; selectedChoiceIds: string[]; textAnswer: string | null } | null | undefined): BanCauTraLoi => ({
  revision: revisionCau(h),
  selectedChoiceIds: h?.selectedChoiceIds ?? [],
  textAnswer: h?.textAnswer ?? "",
});
const CHON_CAU = { answerData: true, selectedChoiceIds: true, textAnswer: true } as const;

// MOBILE-17 — đầu vào của hai action ghi bài là THÔ (gọi thẳng được). Trần chữ rộng hơn trần của ứng dụng để không bài nào đang lưu được bỗng bị từ chối.
const luuCauSchema = z.object({
  attemptId: z.string().min(1).max(100),
  examQuestionId: z.string().min(1).max(100),
  selectedChoiceIds: z.array(z.string().max(100)).max(100).optional(),
  textAnswer: z.string().max(100_000).nullable().optional(),
  baseRevision: z.string().max(64).nullable().optional(),
});
const daThaySchema = z.record(z.string().max(100), z.string().max(64)).optional();
const LOI_DU_LIEU = "Dữ liệu gửi lên không hợp lệ — tải lại trang rồi thử lại.";
const LOI_LUA_CHON_LA = "Lựa chọn không thuộc câu hỏi — tải lại trang rồi thử lại.";
const LOI_CHI_MOT_DAP_AN = "Câu này chỉ chọn MỘT đáp án — tải lại trang rồi chọn lại. Câu trả lời vừa gửi CHƯA được lưu.";

export async function saveAnswer(input: {
  attemptId: string;
  examQuestionId: string;
  selectedChoiceIds?: string[];
  textAnswer?: string | null;
  /** MOBILE-17: revision của câu mà màn hình đã thấy. `null` = màn hình tin là câu chưa lưu; KHÔNG gửi = tab cũ (chỉ được lưu lần đầu). */
  baseRevision?: string | null;
}): Promise<KetQuaLuuCauWeb> {
  const { ctx, studentId } = await requireActiveStudent({ choHocSinh: true });
  // Tạm ẩn 03/11/2026: action là endpoint công khai nên route 404 chưa đủ — từ chối ở đây (lib/portal/muc-tam-an.ts).
  if (!mucBaiTapBaiThiDangHien()) return { ok: false, error: LOI_MUC_DANG_AN };
  const pdb = portalDb({
    parentUserId: ctx.parentUserId,
    childIds: ctx.children.map((c) => c.id),
  });

  // SỞ HỮU trước khi giữ khoá nào: biết `attemptId` của nhà khác thì không được chặn chờ bài của họ.
  const cuaMinh = await pdb.examAttempt.findUnique({
    where: { id: input.attemptId },
    select: { id: true, studentId: true },
  });
  if (!cuaMinh || cuaMinh.studentId !== studentId) {
    return { ok: false, error: "Không tìm thấy bài làm" };
  }

  if (!luuCauSchema.safeParse(input).success) return { ok: false, error: LOI_DU_LIEU };
  const data = {
    selectedChoiceIds: input.selectedChoiceIds ?? [],
    textAnswer: input.textAnswer?.trim() || null,
  };
  const khoaCau = {
    attemptId_examQuestionId: {
      attemptId: input.attemptId,
      examQuestionId: input.examQuestionId,
    },
  };

  // MOBILE-17 — cùng chuỗi khoá với ứng dụng (`luuTraLoi`/`nopLuot`): trạng thái lượt và câu đang lưu được đọc SAU khoá, nên không câu nào đổi được sau khi lượt đã nộp. Mọi `return` từ chối đứng trước phép ghi.
  return portalTx(async (tx): Promise<KetQuaLuuCauWeb> => {
    await khoaLuotThi(tx, input.attemptId);
    const attempt = await tx.examAttempt.findFirst({
      where: { id: input.attemptId, studentId },
      select: { status: true, startedAt: true, deadlineAt: true, contentSnapshot: true, exam: { select: { id: true, durationMinutes: true, closeAt: true } } },
    });
    if (!attempt) return { ok: false, error: "Không tìm thấy bài làm" };
    await tx.$queryRaw`SELECT "id" FROM "ExamAnswer" WHERE "attemptId" = ${input.attemptId} AND "examQuestionId" = ${input.examQuestionId} FOR UPDATE`;
    const cu = await tx.examAnswer.findUnique({ where: khoaCau, select: CHON_CAU });
    // Gửi lại đúng thứ đang lưu (mất phản hồi, kể cả sau khi đã nộp / hết giờ) ⇒ ok, KHÔNG ghi — câu app trả lời giữ nguyên phần cấu trúc.
    // TRỪ câu web không hiển thị được: hai cột của nó rỗng nên «gửi rỗng» trông như trùng — trả revision của nó là coi như màn đã THẤY câu chưa từng thấy.
    if (!chiSuaTrenUngDung(cu?.answerData) && cungCauWeb(cu, data)) return { ok: true, revision: revisionCau(cu) };

    if (attempt.status !== "IN_PROGRESS") {
      return { ok: false, ma: "LUOT_DA_NOP", error: "Bài làm đã nộp — thay đổi này CHƯA được lưu." };
    }
    if (Date.now() > hanHieuLuc(attempt, attempt.exam).getTime()) {
      return { ok: false, ma: "HET_GIO", error: "Đã hết giờ làm bài" };
    }

    // examQuestion phải thuộc đúng đề của attempt (chống chèn câu lạ).
    const eq = await tx.examQuestion.findUnique({
      where: { id: input.examQuestionId },
      select: { id: true, examId: true, points: true, question: { select: { type: true, text: true, correctAnswer: true, meta: true, choices: { select: { id: true, order: true, text: true, isCorrect: true } } } } },
    });
    if (!eq || eq.examId !== attempt.exam.id) {
      return { ok: false, error: "Câu hỏi không hợp lệ" };
    }
    // MOBILE-25 — lựa chọn kiểm theo đúng bản đề của lượt, cùng phép chuẩn hoá màn làm bài dùng để vẽ ô một / nhiều đáp án.
    const anh = docAnhChupDe(attempt.contentSnapshot);
    const goc: CauHoiGoc | undefined = anh ? anh.cau.find((q) => q.id === eq.id) : { id: eq.id, points: eq.points, ...eq.question };
    if (!goc) return { ok: false, error: "Câu hỏi không hợp lệ" };
    if (data.selectedChoiceIds.some((c) => !goc.choices.some((x) => x.id === c))) return { ok: false, error: LOI_LUA_CHON_LA };
    const chuan = chuanHoaCau(goc);
    if (chuan.ok && (chuan.cau.dang === "chon_mot" || chuan.cau.dang === "dung_sai") && data.selectedChoiceIds.length > 1) return { ok: false, error: LOI_CHI_MOT_DAP_AN };

    if (chiSuaTrenUngDung(cu?.answerData)) {
      return { ok: false, ma: "CHI_SUA_TREN_UNG_DUNG", error: LOI_CHI_SUA_TREN_APP, banDangLuu: banCauChoWeb(cu) };
    }
    const duocGhi = kiemBaseRevision(input.baseRevision, revisionCau(cu));
    if (duocGhi !== "DUOC_GHI") {
      return {
        ok: false,
        ma: duocGhi === "THIEU_BASE" ? "BASE_REVISION_REQUIRED" : "REVISION_CONFLICT",
        error: LOI_CAU_DA_DOI,
        banDangLuu: banCauChoWeb(cu),
      };
    }

    // `answerData` (phần cấu trúc của ứng dụng) phải BỎ khi web ghi: ứng dụng và máy chấm di động đọc nó TRƯỚC hai cột này.
    const ghi = { ...data, answerData: Prisma.DbNull, answeredAt: new Date() };
    const moi = cu
      ? await tx.examAnswer.update({ where: khoaCau, data: ghi, select: CHON_CAU })
      : await tx.examAnswer.create({ data: { attemptId: input.attemptId, examQuestionId: input.examQuestionId, ...ghi }, select: CHON_CAU });
    return { ok: true, revision: revisionCau(moi) };
  });
}

export async function submitAttempt(
  attemptId: string,
  /** MOBILE-17: revision TỪNG câu mà màn hình đang hiện (`{ [examQuestionId]: revision }`). KHÔNG gửi = tab cũ (chỉ nộp được lượt chưa có câu nào). */
  daThay?: Record<string, string>,
  /** `giuTrang`: không làm mới trang đang mở — màn làm bài còn chữ chưa lưu phải ở lại. `chiKhiHetGio`: đồng hồ trên màn đã hết nhưng còn câu chưa lưu được —
   *  chỉ chốt nếu MÁY CHỦ cũng đã hết giờ (máy người dùng chạy nhanh thì câu đó còn cứu được). */
  tuyChon?: { giuTrang?: boolean; chiKhiHetGio?: boolean },
): Promise<KetQuaNopThiWeb> {
  const { ctx, studentId } = await requireActiveStudent({ choHocSinh: true });
  // Tạm ẩn 03/11/2026: action là endpoint công khai nên route 404 chưa đủ — từ chối ở đây (lib/portal/muc-tam-an.ts).
  if (!mucBaiTapBaiThiDangHien()) return { ok: false, error: LOI_MUC_DANG_AN };
  const pdb = portalDb({
    parentUserId: ctx.parentUserId,
    childIds: ctx.children.map((c) => c.id),
  });

  if (!daThaySchema.safeParse(daThay).success || typeof attemptId !== "string") return { ok: false, error: LOI_DU_LIEU };
  // SỞ HỮU trước khi giữ khoá nào.
  const cuaMinh = await pdb.examAttempt.findUnique({
    where: { id: attemptId },
    select: { id: true, studentId: true },
  });
  if (!cuaMinh || cuaMinh.studentId !== studentId) {
    return { ok: false, error: "Không tìm thấy bài làm" };
  }

  type DaNop = { ket: KetQuaNopThiWeb; examId: string | null };
  let kq: DaNop;
  try {
    kq = await portalTx(async (tx): Promise<DaNop> => {
      // MOBILE-17 — đúng chuỗi khoá của ứng dụng (khoá lượt → dòng câu theo `id` → dòng lượt). Đọc trạng thái + câu SAU khoá: không chấm đè lượt ứng dụng vừa nộp, không chấm bản cũ.
      // Mọi `return` từ chối đứng TRƯỚC phép ghi đầu tiên; lỗi giữa chừng thì ném ⇒ cuộn lại cả giao dịch.
      await khoaDongLuot(tx, attemptId, studentId);
      const attempt = await tx.examAttempt.findFirst({ where: { id: attemptId, studentId }, select: CHON_LUOT_DE_CHOT });
      if (!attempt) return { ket: { ok: false, error: "Không tìm thấy bài làm" }, examId: null };

      const khac = cauKhacBanDaThay(daThay ?? {}, revisionTungCau(attempt.answers));
      if (attempt.status !== "IN_PROGRESS") {
        // Bấm nộp lại sau mất phản hồi, đúng bài đã nộp ⇒ không phải thất bại. Màn đang hiện bài KHÁC ⇒ nói thật.
        if (daThay !== undefined && khac.length === 0) {
          return { ket: { ok: true, graded: attempt.status !== "SUBMITTED" }, examId: attempt.examId };
        }
        return { ket: { ok: false, ma: "LUOT_DA_NOP", error: LOI_LUOT_DA_NOP }, examId: null };
      }
      const now = new Date();
      const tre = now.getTime() > hanCuaLuotDangLuu(attempt).getTime();
      if (tuyChon?.chiKhiHetGio === true && !tre) return { ket: { ok: false, ma: "CHUA_HET_GIO", error: LOI_CHUA_HET_GIO }, examId: null };
      // Còn giờ ⇒ màn phải thấy đúng bản sẽ được chấm. HẾT GIỜ ⇒ chốt bản đang lưu (MOBILE-25): sau hạn không bản nào khác lưu thêm được, từ chối chỉ làm lượt đứng «đang làm» mãi.
      if (khac.length > 0 && !tre) {
        const cauKhac = khac.map((id) => ({ examQuestionId: id, banDangLuu: banCauChoWeb(attempt.answers.find((a) => a.examQuestionId === id)) }));
        return { ket: { ok: false, ma: daThay === undefined ? "BASE_REVISION_REQUIRED" : "REVISION_CONFLICT", error: LOI_BAI_THI_DA_DOI, cauKhac }, examId: null };
      }

      // LMS-5: nộp TRỄ vẫn được FINALIZE theo các câu ĐÃ LƯU (saveAnswer mới là cổng chặn hạn). Chấm bằng engine chung với ứng dụng.
      const chot = await chotLuotTrongTx(tx, attempt, { nopLuc: now, now });
      return {
        ket: {
          ok: true,
          graded: chot.daCham,
          late: tre,
          ...(tre ? { message: "Đã hết giờ — bài được nộp với các câu đã lưu" } : {}),
          ...(khac.length > 0 ? { cauKhacBanDaChot: khac } : {}),
        },
        examId: attempt.examId,
      };
    });
  } catch (err) {
    return {
      ok: false,
      error: `Nộp bài thất bại: ${err instanceof Error ? err.message : "Unknown"}`,
    };
  }
  if (!kq.ket.ok) return kq.ket;
  // `revalidatePath` trong action làm trang đang mở dựng lại ngay (rồi chuyển hướng vì lượt đã nộp) — mất chữ chưa lưu. Các trang liên quan đều `force-dynamic`.
  if (tuyChon?.giuTrang === true || kq.ket.cauKhacBanDaChot) return kq.ket;

  revalidatePath("/portal/bai-thi");
  revalidatePath("/portal/ket-qua");
  revalidatePath(`/exams/${kq.examId}/attempts`);
  return kq.ket;
}
