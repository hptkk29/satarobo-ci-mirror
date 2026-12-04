"use server";

import { cookies } from "next/headers";
import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { portalDb, portalTx } from "@/lib/portal/db";
import { requireActiveStudent } from "@/lib/portal/session";
import { LOI_MUC_DANG_AN, mucBaiTapBaiThiDangHien } from "@/lib/portal/muc-tam-an";
import { PORTAL_VIEW_COOKIE, type PortalView } from "@/lib/portal/learning";
import { ENROLLMENT_ACTIVE_STATUS_LIST } from "@/lib/enrollment-status";
import { assignmentWindow, formatVnShort } from "@/lib/lms/assignment-window";
import { deserializeQuestionRow } from "@/lib/assignments/question-content-db";
import { chamBai, kiemDapAn, type DapAn } from "@/lib/assignments/lam-bai";
import { docBaiNop, khoaBaiNopCuaHocVien, type BaiNopDb } from "@/lib/lms/ban-nop-db";
import { LOI_BAI_DA_DOI, LOI_TAB_CU, type BanBaiNop, type KetQuaNopBaiWeb } from "@/lib/lms/ban-nop-web";
import { revisionBaiNop } from "@/lib/mobile-api/toan-ven-bai-nop";
import { cungNoiDung, kiemBaseRevision, nhuTapHop } from "@/lib/toan-ven/noi-dung";
import {
  buildPortalSubmissionSchema,
  PORTAL_SUBMISSION_MAX_ANSWERS,
  PORTAL_SUBMISSION_MAX_FILES,
} from "@/lib/validators/portal-submission";

/**
 * R7-14 — chuyển profile hiển thị bài tập: "parent" (tổng quan) ↔ "student" (làm bài).
 * Chỉ là cờ hiển thị trên cùng tài khoản PH (KHÔNG phải login HV riêng). Quyền riêng tư
 * thực thi ở tầng query (lib/portal/learning.ts) bất kể giá trị cookie.
 */
export async function setPortalViewAction(view: PortalView): Promise<void> {
  await requireActiveStudent();
  (await cookies()).set(
    PORTAL_VIEW_COOKIE,
    view === "student" ? "student" : "parent",
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/portal",
    },
  );
  revalidatePath("/portal/bai-tap");
}

// =============================================================================
// PORTAL ASSIGNMENT SUBMIT — Phase T2.4
// Học sinh (qua tài khoản phụ huynh) nộp bài tập. Verify activeSite.studentId.
// =============================================================================

export async function submitAssignment(
  // BGĐ 31/07 — nộp NHIỀU file+ảnh. (2-phase: cột đơn fileUrl/fileName/... trên
  // AssignmentSubmission vẫn được ghi = file ĐẦU TIÊN để màn cũ không vỡ.)
  // SEC — input coi là THÔ (PH gọi thẳng action được): zod validate như đường GV
  // + fileUrl phải thuộc R2 của app (chống stored XSS/phishing nhắm người chấm).
  input: unknown,
): Promise<KetQuaNopBaiWeb> {
  const { ctx, studentId } = await requireActiveStudent({ choHocSinh: true });
  // Tạm ẩn 03/11/2026: action là endpoint công khai nên route 404 chưa đủ — từ chối ở đây (lib/portal/muc-tam-an.ts).
  if (!mucBaiTapBaiThiDangHien()) return { ok: false, error: LOI_MUC_DANG_AN };
  const pdb = portalDb({
    parentUserId: ctx.parentUserId,
    childIds: ctx.children.map((c) => c.id),
  });

  const parsed = buildPortalSubmissionSchema(
    process.env.R2_PUBLIC_URL,
  ).safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu nộp bài không hợp lệ",
    };
  }
  const { assignmentId } = parsed.data;

  const assignment = await pdb.assignment.findUnique({
    where: { id: assignmentId },
    select: {
      id: true,
      classId: true,
      status: true,
      dueAt: true,
      // Site GV 25/08 — cửa nộp bù GV mở; thiếu cột này thì cổng PH đóng bài
      // ngay khi quá hạn và nút "gia hạn" của GV thành nút không làm gì.
      lateUntil: true,
      totalPoints: true,
      allowText: true,
      allowFile: true,
      requireVideo: true,
    },
  });
  if (!assignment) return { ok: false, error: "Không tìm thấy bài tập" };

  // Site GV 25/08 — cửa nộp đi qua ĐÚNG hàm mà màn GV dùng để vẽ nhãn trạng thái.
  // Trước đây ở đây chỉ có `status !== "PUBLISHED"`: quá hạn KHÔNG đóng gì cả, cổng PH
  // nhận bài vô thời hạn và chỉ gắn cờ LATE.
  const now = new Date();
  const win = assignmentWindow(assignment, now);
  // Bài NHÁP chưa ai nộp được ⇒ từ chối ngay. Bài ĐÃ ĐÓNG xét ở dưới, trong khoá: yêu cầu gửi lại y hệt bản đã lưu không được báo thất bại.
  if (win.state === "draft") return { ok: false, error: "Bài tập chưa mở" };
  // Nói rõ VÌ SAO + mốc giờ: "chưa mở hoặc đã đóng" khiến PH không biết nên chờ hay nên xin GV mở nộp bù.
  const loiDongCua = win.until
    ? `Bài tập đã đóng — hết hạn nộp lúc ${formatVnShort(win.until)}. Liên hệ giáo viên nếu cần nộp bù.`
    : "Bài tập đã đóng — liên hệ giáo viên nếu cần nộp bù.";

  const enrolled = await pdb.enrollment.findFirst({
    where: {
      studentId,
      classId: assignment.classId,
      status: { in: ENROLLMENT_ACTIVE_STATUS_LIST },
      deletedAt: null, // FIX-C3
    },
    select: { id: true },
  });
  if (!enrolled) return { ok: false, error: "Bài tập không thuộc lớp của con" };

  // 26/11/2026 — câu hỏi của bài + đáp án từng câu. Đọc câu hỏi Ở SERVER (kèm đáp án đúng để chấm); client chỉ gửi đáp án của mình.
  const cauRows = await pdb.question.findMany({
    where: { assignmentId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: PORTAL_SUBMISSION_MAX_ANSWERS,
    select: {
      id: true,
      type: true,
      text: true,
      correctAnswer: true,
      meta: true,
      points: true,
      choices: { select: { order: true, text: true, isCorrect: true } },
    },
  });
  const cauHoi = cauRows.map((r) => ({ q: deserializeQuestionRow(r), diemCau: r.points }));
  const coCauVideo = cauHoi.some((c) => c.q.type === "video");
  const dapAnTheoCau = new Map<string, DapAn>();
  for (const a of parsed.data.answers ?? []) {
    const c = cauHoi.find((x) => x.q.id === a.questionId);
    // Câu không thuộc bài này (hoặc câu video, vốn không có đáp án gõ/chọn) ⇒ từ chối cả lượt nộp, KHÔNG lặng lẽ bỏ qua: bỏ qua là
    // một client lỗi nộp "thành công" mà không có câu nào được ghi.
    if (!c || c.q.type === "video") return { ok: false, error: "Có câu trả lời không thuộc bài tập này" };
    const loi = kiemDapAn(c.q, a.dapAn);
    if (loi) return { ok: false, error: loi };
    dapAnTheoCau.set(a.questionId, a.dapAn);
  }
  const daCham = chamBai(
    cauHoi.map((c) => ({ q: c.q, diemCau: c.diemCau, dapAn: dapAnTheoCau.get(c.q.id) ?? null })),
    assignment.totalPoints,
  );

  // MOBILE-17 — bài không nhận chữ / không nhận tệp mà yêu cầu CÓ gửi ⇒ TỪ CHỐI. Trước đây máy chủ lặng lẽ bỏ phần đó rồi vẫn báo «đã nộp».
  const textAnswer = parsed.data.textAnswer?.trim() || null;
  if (textAnswer && !assignment.allowText) {
    return { ok: false, error: "Bài này không nhận nội dung chữ — CHƯA nộp. Hãy bỏ phần chữ (chép lại nơi khác nếu cần) rồi nộp lại." };
  }
  const files = parsed.data.files ?? [];
  const giuIds = [...new Set(parsed.data.giuTepIds ?? [])];
  // Bài có câu «Nộp video» BẮT BUỘC cho tệp, dù cờ `allowFile` của bài có thế nào (bài cũ / đường giao khác).
  if (!(assignment.allowFile || coCauVideo) && files.length > 0) {
    return { ok: false, error: "Bài này không nhận tệp đính kèm — CHƯA nộp. Hãy bỏ tệp rồi nộp lại." };
  }
  if (files.length + giuIds.length > PORTAL_SUBMISSION_MAX_FILES) return { ok: false, error: `Tối đa ${PORTAL_SUBMISSION_MAX_FILES} tệp` };

  // Ghi dưới KHOÁ mà ứng dụng và người chấm cùng dùng (lib/lms/ban-nop-db): đọc bản đang lưu SAU khoá, so với bản màn hình đã thấy, rồi mới ghi.
  // portalTx: tx là TransactionClient chuẩn; ownership đã hậu kiểm ở trên. Mọi `return` từ chối đứng TRƯỚC phép ghi đầu tiên.
  const kq = await portalTx(async (tx): Promise<KetQuaNopBaiWeb> => {
    await khoaBaiNopCuaHocVien(tx, assignmentId, studentId);
    const cu = await docBaiNop(tx, assignmentId, studentId);
    if (cu?.status === "GRADED") return { ok: false, ma: "DA_CHAM", error: "Bài đã được chấm — không thể nộp lại" };
    const revisionCu = revisionBaiNop(cu);
    const xungDot = (ma: "REVISION_CONFLICT" | "BASE_REVISION_REQUIRED"): KetQuaNopBaiWeb => ({
      ok: false,
      ma,
      error: ma === "REVISION_CONFLICT" ? LOI_BAI_DA_DOI : LOI_TAB_CU,
      banDangLuu: banDangLuuChoWeb(cu),
    });

    const giu = (cu?.files ?? []).filter((f) => giuIds.includes(f.id));
    // Màn hình giữ một tệp KHÔNG còn trong bài ⇒ nó đang đứng trên bản cũ. Không bao giờ nộp phần còn lại rồi báo thành công.
    if (giu.length !== giuIds.length) return xungDot("REVISION_CONFLICT");

    // GỬI LẠI Y HỆT bản đang lưu (mất phản hồi rồi bấm lại, bấm hai lần) ⇒ thành công, không ghi gì — kể cả khi cửa nộp vừa đóng sau lượt đầu.
    if (cu && (cu.status === "SUBMITTED" || cu.status === "LATE") && laBanDangLuu(cu, { textAnswer, giu, files, dapAn: dapAnTheoCau })) {
      return { ok: true, status: cu.status, revision: revisionCu, tep: banDangLuuChoWeb(cu).tep };
    }
    if (!win.acceptsSubmission) return { ok: false, error: loiDongCua };

    const mimeSauCung = [...giu.map((f) => f.mimeType), ...files.map((f) => f.mimeType)];
    // 12/11/2026 — bài YÊU CẦU VIDEO: phải có ít nhất một tệp video (kiểm ở SERVER; client chỉ nhắc).
    if ((assignment.requireVideo || coCauVideo) && !mimeSauCung.some((m) => (m ?? "").startsWith("video/"))) {
      return { ok: false, error: "Bài này yêu cầu nộp video — hãy quay hoặc chọn một video rồi nộp." };
    }
    // Câu trả lời từng câu cũng là NỘI DUNG: bài trắc nghiệm thuần không có văn bản lẫn tệp mà vẫn là một bài nộp hợp lệ.
    if (!textAnswer && mimeSauCung.length === 0 && dapAnTheoCau.size === 0) {
      return { ok: false, error: cauHoi.length > 0 ? "Hãy trả lời ít nhất một câu hỏi trước khi nộp" : "Vui lòng nhập nội dung hoặc đính kèm file" };
    }

    const duocGhi = kiemBaseRevision(parsed.data.baseRevision, revisionCu);
    if (duocGhi !== "DUOC_GHI") return xungDot(duocGhi === "THIEU_BASE" ? "BASE_REVISION_REQUIRED" : "REVISION_CONFLICT");

    // Nộp trong cửa gia hạn vẫn là LATE — đối chiếu `dueAt` gốc (`countsAsLate`), KHÔNG
    // đối chiếu `lateUntil`: gia hạn là cho nộp bù, không phải xoá dấu nộp trễ trong học bạ.
    const status = win.countsAsLate ? ("LATE" as const) : ("SUBMITTED" as const);
    // 2-phase: cột đơn = file đầu tiên (màn admin/GV cũ vẫn hiện được 1 file).
    const first = giu[0] ?? files[0] ?? null;
    const data = {
      textAnswer,
      fileUrl: first?.fileUrl ?? null,
      fileName: first?.fileName ?? null,
      fileSize: first?.fileSize ?? null,
      mimeType: first?.mimeType ?? null,
      // Cùng mốc `now` đã dùng để xét cửa nộp — hai lần `new Date()` cách nhau vài ms
      // vẫn có thể rơi hai bên hạn nộp và ghi ra bản nộp tự mâu thuẫn với chính nó.
      submittedAt: now,
      status,
    };
    // Chưa có dòng ⇒ `create`, KHÔNG `upsert`: người khác vừa tạo dòng thì đụng khoá duy nhất và ta lùi, thay vì đè.
    const sub = cu
      ? await tx.assignmentSubmission.update({ where: { id: cu.id }, data, select: { id: true } })
      : await tx.assignmentSubmission.create({ data: { assignmentId, studentId, ...data }, select: { id: true } });
    // Nộp lại = bộ câu trả lời MỚI thay hẳn bộ cũ (cùng quy ước với danh sách tệp).
    await tx.assignmentAnswer.deleteMany({ where: { submissionId: sub.id } });
    if (dapAnTheoCau.size > 0) {
      await tx.assignmentAnswer.createMany({
        data: [...dapAnTheoCau].map(([questionId, dapAn]) => {
          const cham = daCham.cau.find((c) => c.id === questionId);
          return {
            submissionId: sub.id,
            questionId,
            answer: dapAn as unknown as Prisma.InputJsonValue,
            autoRatio: cham?.tiLe ?? null,
            autoScore: cham?.diem ?? null,
          };
        }),
      });
    }
    // Tệp: dòng được GIỮ không bị đụng tới (còn `storageKey`/`uploadId` của tệp nộp từ ứng dụng); chỉ gỡ dòng người dùng đã bỏ, rồi thêm tệp mới.
    await tx.assignmentSubmissionFile.deleteMany({ where: { submissionId: sub.id, id: { notIn: giu.map((f) => f.id) } } });
    if (files.length > 0) {
      await tx.assignmentSubmissionFile.createMany({
        data: files.map((f) => ({
          submissionId: sub.id,
          fileUrl: f.fileUrl,
          fileName: f.fileName,
          fileSize: f.fileSize ?? null,
          mimeType: f.mimeType ?? null,
        })),
      });
    }
    const moi = await docBaiNop(tx, assignmentId, studentId);
    return { ok: true, status, revision: revisionBaiNop(moi), tep: banDangLuuChoWeb(moi).tep };
  }).catch((e: unknown): KetQuaNopBaiWeb => {
    if ((e as { code?: string } | null)?.code === "P2002") return { ok: false, ma: "REVISION_CONFLICT", error: LOI_BAI_DA_DOI };
    throw e;
  });
  if (!kq.ok) return kq;

  revalidatePath("/portal/bai-tap");
  revalidatePath(`/portal/bai-tap/${assignmentId}`);
  revalidatePath("/portal/ket-qua");
  revalidatePath(`/assignments/${assignmentId}/edit`);
  return kq;
}

/** Bản đang lưu dưới dạng màn hình hiểu được. Chưa nộp ⇒ bản rỗng, `revision: null`. */
function banDangLuuChoWeb(cu: BaiNopDb | null): BanBaiNop {
  if (!cu || cu.status === "NOT_SUBMITTED") return { revision: null, chu: "", tep: [], dapAn: [] };
  return {
    revision: revisionBaiNop(cu),
    chu: cu.textAnswer ?? "",
    tep: cu.files.map((f) => ({ id: f.id, name: f.fileName, url: f.fileUrl, size: f.fileSize ?? 0, mime: f.mimeType ?? "" })),
    dapAn: cu.answers.map((a) => ({ questionId: a.questionId, dapAn: a.answer as unknown as DapAn })),
  };
}

/** Yêu cầu đang gửi có ĐÚNG BẰNG bản đang lưu không (chữ + câu trả lời + tập tệp). Tệp mới được coi là «đã có» khi trùng cả đường dẫn lẫn tên với một dòng không nằm trong danh sách giữ. */
function laBanDangLuu(cu: BaiNopDb, y: { textAnswer: string | null; giu: BaiNopDb["files"]; files: readonly { fileUrl: string; fileName: string }[]; dapAn: ReadonlyMap<string, DapAn> }): boolean {
  if ((cu.textAnswer ?? "") !== (y.textAnswer ?? "")) return false;
  const dapAnLuu = nhuTapHop(cu.answers.map((a) => ({ c: a.questionId, d: a.answer as unknown })));
  if (!cungNoiDung(dapAnLuu, nhuTapHop([...y.dapAn].map(([c, d]) => ({ c, d: d as unknown }))))) return false;
  const conLai = cu.files.filter((f) => !y.giu.some((g) => g.id === f.id));
  for (const f of y.files) {
    const i = conLai.findIndex((x) => x.fileUrl === f.fileUrl && x.fileName === f.fileName);
    if (i < 0) return false;
    conLai.splice(i, 1);
  }
  return conLai.length === 0;
}
