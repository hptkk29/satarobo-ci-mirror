"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor, type Actor } from "@/lib/auth/actor";
import { passesScope, scopedDb } from "@/lib/db-scope";
import { getEffectiveRoles } from "@/lib/auth/permissions";
import { checkPermission } from "@/lib/auth/check-permission";
import { canManageSessionClass } from "@/app/(admin)/admin/sessions/[id]/_actions";
import { writeAudit } from "@/lib/audit/audit-log";
import { publishEvent } from "@/lib/events/publish";
import type { Prisma } from "@prisma/client";
import { thongBaoLoiXuatBan } from "@/lib/lms/cham-bai/xuat-ban";
import { khoaDongLuot } from "@/lib/lms/chot-luot";
import { CHON_LUOT_CHAM_TAY, chotDiemTrongTx, loiCauDaGo, moTaCauCho, type CauChoChamDto, type DiemChamTay, type KetQuaChotDiem } from "@/lib/lms/cham-tay";
import { kyLienKetCauCho } from "@/lib/lms/cham-tay-lien-ket";
import { loiGoCauKhiConLuotMo } from "@/lib/lms/go-cau-hoi";
import { z } from "zod";
import {
  examSchema,
  ExamStatusEnum,
  type ExamInput,
} from "@/lib/validators/exam";
import {
  QuestionTypeEnum,
  QuestionDifficultyEnum,
} from "@/lib/validators/question";

type Result<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

type Sdb = ReturnType<typeof scopedDb>;

type SessionUser = {
  id?: string | null;
  name?: string | null;
  role?: string | null;
  roles?: string[] | null;
  centerId?: string | null;
  grants?: { action: string; grant: "ALLOW" | "DENY" }[];
};

// LMS-2 / W1-2 — gate phân quyền CHẤM ĐIỂM: GV chỉ chấm bài thi của lớp mình
// dạy/trợ giảng (tái dùng canManageSessionClass: teacherId|assistantId == me);
// Đào tạo/Admin có quyền report-cards:review | training:manage chấm mọi lớp.
// Đề không gắn lớp (exam bank, classId null) → chỉ Đào tạo/Admin.
async function canGradeClassWork(
  user: SessionUser,
  cls: { teacherId: string | null; assistantId: string | null; centerId: string | null } | null,
): Promise<boolean> {
  if (
    cls &&
    (await canManageSessionClass(
      { id: user.id ?? "", role: user.role ?? "", centerId: user.centerId ?? null },
      cls,
    ))
  ) {
    return true;
  }
  return (
    (await checkPermission("report-cards:review")) ||
    (await checkPermission("training:manage"))
  );
}

async function requireRole(): Promise<
  | { ok: true; userId: string; user: SessionUser; actor: Actor; sdb: Sdb }
  | { ok: false; error: string }
> {
  const session = await auth();
  if (!session?.user) return { ok: false, error: "Chưa đăng nhập" };
  if (!(await checkPermission("exams:edit"))) {
    return { ok: false, error: "Không có quyền quản lý đề thi" };
  }
  const actor = await resolveActor(session.user.id);
  return {
    ok: true,
    userId: session.user.id ?? "",
    user: session.user,
    actor,
    sdb: scopedDb(actor),
  };
}

// Loại B (Nhóm 01 L1) — Exam/ExamQuestion/ExamAttempt/ExamAnswer KHÔNG ∈
// SCOPED_MODELS → scopedDb pass-through. Cách ly tay qua lớp gắn đề. Đề NGÂN
// HÀNG (classId null) là nội dung dùng chung 2 cơ sở (câu 74a) → không chặn
// theo cơ sở, gate quyền riêng lo.
// Vá 24/07 — GHI/CHẤM đối xứng ĐỌC: scope per-model qua passesScope("Class"),
// role HO chỉ cross-center khi CÓ quyền classes:* scope ALL (Toại TRAINING@HO
// hết sửa đề/chấm lượt thi lớp CS2). KHÔNG dùng cờ isHoLevel trần.
function classCenterVisible(
  actor: Actor,
  cls: { centerId: string | null } | null | undefined,
): boolean {
  if (!cls) return true; // đề không gắn lớp — exam bank toàn cục (content chủ đích)
  return passesScope("Class", cls, actor);
}

/** Loại B — đề thi theo id từ client: lớp gắn đề (nếu có) phải trong tầm nhìn actor. */
async function examClassVisible(sdb: Sdb, actor: Actor, examId: string): Promise<boolean> {
  const e = await sdb.exam.findUnique({
    where: { id: examId },
    select: { class: { select: { centerId: true } } },
  });
  return !!e && classCenterVisible(actor, e.class);
}

// R7-13 AC1/AC4 — chỉ Đào tạo/Admin (CENTER_MANAGER/SUPER_ADMIN) được sửa đề đã PUBLISHED.
// GV (TEACHER) soạn DRAFT bình thường nhưng KHÔNG sửa/đổi trạng thái đề đã publish (T4).
function canEditPublished(user: SessionUser): boolean {
  const roles = getEffectiveRoles(user);
  return roles.includes("SUPER_ADMIN") || roles.includes("CENTER_MANAGER");
}

// R7-13 PR1 — cấu hình bổ sung của Exam. KHÔNG sửa lib/validators/exam.ts (ngoài
// phạm vi sở hữu ticket) → parse riêng ở đây rồi merge vào data ghi DB.
const SCORING_MODES = ["HIGHEST", "LATEST", "AVERAGE", "FIRST"] as const;
const nullableInt = (min: number) =>
  z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z.coerce.number().int().min(min).nullable(),
  );

const examConfigExtraSchema = z.object({
  maxAttempts: nullableInt(1).optional().transform((v) => v ?? null),
  defaultDueDays: nullableInt(0).optional().transform((v) => v ?? null),
  scoringMode: z
    .preprocess(
      (v) => (v === "" || v == null ? null : v),
      z.enum(SCORING_MODES).nullable(),
    )
    .optional()
    .transform((v) => v ?? null),
  showResultAfterSubmit: z.coerce.boolean().optional(),
});

type ExamConfigExtra = {
  maxAttempts: number | null;
  defaultDueDays: number | null;
  scoringMode: (typeof SCORING_MODES)[number] | null;
  showResultAfterSubmit?: boolean;
};

function parseConfigExtra(input: unknown): ExamConfigExtra {
  const r = examConfigExtraSchema.safeParse(input ?? {});
  if (!r.success) {
    return { maxAttempts: null, defaultDueDays: null, scoringMode: null };
  }
  const out: ExamConfigExtra = {
    maxAttempts: r.data.maxAttempts,
    defaultDueDays: r.data.defaultDueDays,
    scoringMode: r.data.scoringMode,
  };
  if (r.data.showResultAfterSubmit !== undefined) {
    out.showResultAfterSubmit = r.data.showResultAfterSubmit;
  }
  return out;
}

async function resolveEmployeeId(sdb: Sdb, userId: string): Promise<string | null> {
  if (!userId) return null;
  try {
    const u = await sdb.user.findUnique({
      where: { id: userId },
      select: { employeeId: true },
    });
    return u?.employeeId ?? null;
  } catch {
    return null;
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Exam CRUD
// ──────────────────────────────────────────────────────────────────────────

export async function createExam(
  input: ExamInput,
): Promise<Result<{ examId: string }>> {
  const gate = await requireRole();
  if (!gate.ok) return gate;

  const parsed = examSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  }
  const data = parsed.data;

  if (data.examCode) {
    const dup = await gate.sdb.exam.findUnique({
      where: { examCode: data.examCode },
      select: { id: true },
    });
    if (dup) return { ok: false, error: `Mã đề "${data.examCode}" đã tồn tại` };
  }

  // Loại B — nếu đề gắn lớp: lớp phải trong tầm nhìn actor (sdb.class auto-scope).
  if (data.classId) {
    const cls = await gate.sdb.class.findUnique({
      where: { id: data.classId },
      select: { centerId: true },
    });
    if (!cls || !classCenterVisible(gate.actor, cls)) {
      return { ok: false, error: "Lớp không tồn tại hoặc ngoài phạm vi cơ sở" };
    }
  }

  const createdById = await resolveEmployeeId(gate.sdb, gate.userId);
  const config = parseConfigExtra(input);

  try {
    const e = await gate.sdb.exam.create({
      data: { ...data, ...config, createdById },
      select: { id: true },
    });
    await writeAudit({
      actor: { id: gate.user.id ?? null, name: gate.user.name ?? "?" },
      module: "exams",
      entityType: "Exam",
      entityId: e.id,
      action: "CREATE",
      newValues: { ...data, ...config },
    });
    revalidatePath("/exams");
    return { ok: true, data: { examId: e.id } };
  } catch (err) {
    return {
      ok: false,
      error: `Lỗi cơ sở dữ liệu: ${err instanceof Error ? err.message : "Unknown"}`,
    };
  }
}

export async function createExamAndRedirect(input: ExamInput) {
  const res = await createExam(input);
  if (!res.ok) return res;
  redirect(`/exams/${res.data!.examId}/builder`);
}

/** Lỗi chặn xuất bản của một đề (null = hợp lệ). Đọc câu hỏi qua `scopedDb` của người gọi. */
async function loiXuatBanDe(
  sdb: { examQuestion: { findMany: (args: never) => Promise<unknown> } },
  examId: string,
): Promise<string | null> {
  const rows = (await sdb.examQuestion.findMany({
    where: { examId },
    orderBy: { order: "asc" },
    select: {
      id: true,
      points: true,
      question: {
        select: {
          type: true,
          text: true,
          imageUrl: true,
          correctAnswer: true,
          meta: true,
          choices: { orderBy: { order: "asc" }, select: { id: true, order: true, text: true, isCorrect: true, imageUrl: true } },
        },
      },
    },
  } as never)) as Parameters<typeof thongBaoLoiXuatBan>[0];
  return thongBaoLoiXuatBan(rows);
}

export async function updateExam(
  id: string,
  input: ExamInput,
): Promise<Result> {
  const gate = await requireRole();
  if (!gate.ok) return gate;

  const parsed = examSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  }
  const data = parsed.data;

  const current = await gate.sdb.exam.findUnique({
    where: { id },
    select: { examCode: true, status: true, class: { select: { centerId: true } } },
  });
  if (!current) return { ok: false, error: "Đề thi không tồn tại" };

  // Loại B — đề gắn lớp cơ sở khác → chặn (chống IDOR sửa chéo cơ sở).
  if (!classCenterVisible(gate.actor, current.class)) {
    return { ok: false, error: "Đề thi không tồn tại" };
  }
  // Đổi lớp gắn đề → lớp đích cũng phải trong tầm nhìn actor.
  if (data.classId) {
    const targetCls = await gate.sdb.class.findUnique({
      where: { id: data.classId },
      select: { centerId: true },
    });
    if (!targetCls || !classCenterVisible(gate.actor, targetCls)) {
      return { ok: false, error: "Lớp không tồn tại hoặc ngoài phạm vi cơ sở" };
    }
  }

  // Published-edit guard (AC1/T4): GV không sửa đề đã publish.
  if (current.status === "PUBLISHED" && !canEditPublished(gate.user)) {
    return {
      ok: false,
      error: "Đề đã publish — chỉ Đào tạo/Admin được sửa.",
    };
  }
  // GV cũng không được tự publish (chỉ Đào tạo/Admin chuyển sang PUBLISHED).
  if (
    data.status === "PUBLISHED" &&
    current.status !== "PUBLISHED" &&
    !canEditPublished(gate.user)
  ) {
    return {
      ok: false,
      error: "Chỉ Đào tạo/Admin được publish đề.",
    };
  }

  // Cổng xuất bản (19/11/2026): đề có câu thiếu đáp án / `meta` sai hình sẽ bị chấm 0 âm thầm ⇒ chưa cho PUBLISHED.
  if (data.status === "PUBLISHED" && current.status !== "PUBLISHED") {
    const loiXuatBan = await loiXuatBanDe(gate.sdb, id);
    if (loiXuatBan) return { ok: false, error: loiXuatBan };
  }

  if (data.examCode && data.examCode !== current.examCode) {
    const dup = await gate.sdb.exam.findUnique({
      where: { examCode: data.examCode },
      select: { id: true },
    });
    if (dup && dup.id !== id) {
      return { ok: false, error: `Mã đề "${data.examCode}" đã tồn tại` };
    }
  }

  const config = parseConfigExtra(input);
  try {
    await gate.sdb.exam.update({ where: { id }, data: { ...data, ...config } });
    await writeAudit({
      actor: { id: gate.user.id ?? null, name: gate.user.name ?? "?" },
      module: "exams",
      entityType: "Exam",
      entityId: id,
      action: "UPDATE",
      newValues: { ...data, ...config },
    });
  } catch (err) {
    return {
      ok: false,
      error: `Lỗi cơ sở dữ liệu: ${err instanceof Error ? err.message : "Unknown"}`,
    };
  }

  revalidatePath("/exams");
  revalidatePath(`/exams/${id}/builder`);
  return { ok: true };
}

export async function deleteExam(id: string): Promise<Result> {
  const gate = await requireRole();
  if (!gate.ok) return gate;

  // Loại B — chống IDOR xoá đề của lớp cơ sở khác.
  if (!(await examClassVisible(gate.sdb, gate.actor, id))) {
    return { ok: false, error: "Đề thi không tồn tại" };
  }

  const attempts = await gate.sdb.examAttempt.count({ where: { examId: id } });
  if (attempts > 0) {
    return {
      ok: false,
      error: `Đề thi có ${attempts} lần làm bài — không thể xoá. Đổi sang ARCHIVED thay vì xoá.`,
    };
  }

  try {
    await gate.sdb.exam.delete({ where: { id } });
  } catch (err) {
    return {
      ok: false,
      error: `Không xoá được: ${err instanceof Error ? err.message : "Unknown"}`,
    };
  }
  revalidatePath("/exams");
  return { ok: true };
}

export async function deleteExamAndRedirect(id: string): Promise<Result> {
  const res = await deleteExam(id);
  if (!res.ok) return res;
  redirect("/exams");
}

// ──────────────────────────────────────────────────────────────────────────
// ExamQuestion management
// ──────────────────────────────────────────────────────────────────────────

const AddQuestionSchema = z.object({
  examId: z.string().min(1),
  questionId: z.string().min(1),
  points: z.coerce.number().min(0).default(1),
});

export async function addQuestionToExam(
  input: z.infer<typeof AddQuestionSchema>,
): Promise<Result> {
  const gate = await requireRole();
  if (!gate.ok) return gate;

  const parsed = AddQuestionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  }
  const { examId, questionId, points } = parsed.data;

  // Loại B — chống IDOR thêm câu hỏi vào đề của lớp cơ sở khác.
  if (!(await examClassVisible(gate.sdb, gate.actor, examId))) {
    return { ok: false, error: "Đề thi không tồn tại" };
  }

  const existing = await gate.sdb.examQuestion.findUnique({
    where: { examId_questionId: { examId, questionId } },
    select: { id: true },
  });
  if (existing) return { ok: false, error: "Câu hỏi đã có trong đề" };

  try {
    const count = await gate.sdb.examQuestion.count({ where: { examId } });
    await gate.sdb.examQuestion.create({
      data: { examId, questionId, order: count + 1, points },
    });
  } catch (err) {
    return {
      ok: false,
      error: `Lỗi cơ sở dữ liệu: ${err instanceof Error ? err.message : "Unknown"}`,
    };
  }
  revalidatePath(`/exams/${examId}/builder`);
  return { ok: true };
}

export async function removeQuestionFromExam(
  examQuestionId: string,
): Promise<Result> {
  const gate = await requireRole();
  if (!gate.ok) return gate;

  const eq = await gate.sdb.examQuestion.findUnique({
    where: { id: examQuestionId },
    select: { examId: true, order: true },
  });
  if (!eq) return { ok: false, error: "Không tìm thấy bản ghi" };

  // Loại B — chống IDOR gỡ câu hỏi khỏi đề của lớp cơ sở khác.
  if (!(await examClassVisible(gate.sdb, gate.actor, eq.examId))) {
    return { ok: false, error: "Không tìm thấy bản ghi" };
  }

  try {
    const chan = await gate.sdb.$transaction(async (tx): Promise<string | null> => {
      // Cổng đứng TRƯỚC phép ghi đầu tiên: lượt đang làm / chờ chấm đã ghim câu này cần dòng `ExamQuestion` để còn ghi được câu trả lời và điểm.
      const loi = await loiGoCauKhiConLuotMo(tx as unknown as Prisma.TransactionClient, eq.examId, examQuestionId);
      if (loi) return loi;
      await tx.examQuestion.delete({ where: { id: examQuestionId } });
      // Renumber: bring higher orders down by 1 to keep dense sequence
      const higher = await tx.examQuestion.findMany({
        where: { examId: eq.examId, order: { gt: eq.order } },
        orderBy: { order: "asc" },
        select: { id: true, order: true },
      });
      // 2-pass to dodge the unique (examId, order) constraint
      for (let i = 0; i < higher.length; i++) {
        await tx.examQuestion.update({
          where: { id: higher[i].id },
          data: { order: -(higher[i].order) },
        });
      }
      for (let i = 0; i < higher.length; i++) {
        await tx.examQuestion.update({
          where: { id: higher[i].id },
          data: { order: higher[i].order - 1 },
        });
      }
      return null;
    });
    if (chan) return { ok: false, error: chan };
  } catch (err) {
    return {
      ok: false,
      error: `Lỗi cơ sở dữ liệu: ${err instanceof Error ? err.message : "Unknown"}`,
    };
  }

  revalidatePath(`/exams/${eq.examId}/builder`);
  return { ok: true };
}

export async function updateExamQuestionPoints(
  examQuestionId: string,
  points: number,
): Promise<Result> {
  const gate = await requireRole();
  if (!gate.ok) return gate;
  if (!Number.isFinite(points) || points < 0) {
    return { ok: false, error: "Điểm phải >= 0" };
  }

  // Loại B — chống IDOR sửa điểm câu hỏi của đề lớp cơ sở khác.
  const cur = await gate.sdb.examQuestion.findUnique({
    where: { id: examQuestionId },
    select: { examId: true },
  });
  if (!cur || !(await examClassVisible(gate.sdb, gate.actor, cur.examId))) {
    return { ok: false, error: "Không tìm thấy bản ghi" };
  }

  try {
    const eq = await gate.sdb.examQuestion.update({
      where: { id: examQuestionId },
      data: { points },
      select: { examId: true },
    });
    revalidatePath(`/exams/${eq.examId}/builder`);
  } catch (err) {
    return {
      ok: false,
      error: `Lỗi cơ sở dữ liệu: ${err instanceof Error ? err.message : "Unknown"}`,
    };
  }
  return { ok: true };
}

// Reorder questions inside an exam (2-pass to avoid unique conflict).
export async function reorderExamQuestions({
  examId,
  examQuestionIds,
}: {
  examId: string;
  examQuestionIds: string[];
}): Promise<Result> {
  const gate = await requireRole();
  if (!gate.ok) return gate;

  if (!Array.isArray(examQuestionIds) || examQuestionIds.length === 0) {
    return { ok: false, error: "Danh sách rỗng" };
  }

  // Loại B — chống IDOR sắp xếp câu hỏi của đề lớp cơ sở khác.
  if (!(await examClassVisible(gate.sdb, gate.actor, examId))) {
    return { ok: false, error: "Đề thi không tồn tại" };
  }

  const found = await gate.sdb.examQuestion.findMany({
    where: { id: { in: examQuestionIds }, examId },
    select: { id: true },
  });
  if (found.length !== examQuestionIds.length) {
    return { ok: false, error: "Có câu hỏi không thuộc đề thi này" };
  }

  try {
    await gate.sdb.$transaction(async (tx) => {
      for (let i = 0; i < examQuestionIds.length; i++) {
        await tx.examQuestion.update({
          where: { id: examQuestionIds[i] },
          data: { order: -(i + 1) },
        });
      }
      for (let i = 0; i < examQuestionIds.length; i++) {
        await tx.examQuestion.update({
          where: { id: examQuestionIds[i] },
          data: { order: i + 1 },
        });
      }
    });
  } catch (err) {
    return {
      ok: false,
      error: `Reorder thất bại: ${err instanceof Error ? err.message : "Unknown"}`,
    };
  }
  revalidatePath(`/exams/${examId}/builder`);
  return { ok: true };
}

// ──────────────────────────────────────────────────────────────────────────
// Auto-generate exam questions from filter (random over-fetch + shuffle)
// ──────────────────────────────────────────────────────────────────────────

const AutoGenSchema = z.object({
  examId: z.string().min(1),
  lessonId: z.string().nullable().optional(),
  type: QuestionTypeEnum.nullable().optional(),
  difficulty: QuestionDifficultyEnum.nullable().optional(),
  tags: z.array(z.string()).default([]),
  count: z.coerce.number().int().min(1).max(100),
  defaultPoints: z.coerce.number().min(0).default(1),
});

export async function autoGenerateExamQuestions(
  input: z.infer<typeof AutoGenSchema>,
): Promise<Result<{ added: number }>> {
  const gate = await requireRole();
  if (!gate.ok) return gate;

  const parsed = AutoGenSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  }
  const { examId, count, defaultPoints } = parsed.data;

  // Loại B — chống IDOR sinh câu hỏi cho đề của lớp cơ sở khác.
  if (!(await examClassVisible(gate.sdb, gate.actor, examId))) {
    return { ok: false, error: "Đề thi không tồn tại" };
  }

  const existing = await gate.sdb.examQuestion.findMany({
    where: { examId },
    select: { questionId: true },
  });
  const existingIds = existing.map((e) => e.questionId);

  // Câu «Nộp video» không vào đề thi online (kể cả khi lọc đúng loại VIDEO: ghi đè bằng `not`).
  const where: Record<string, unknown> = { isPublic: true, type: { not: "VIDEO" } };
  if (parsed.data.lessonId) where.lessonId = parsed.data.lessonId;
  if (parsed.data.type && parsed.data.type !== "VIDEO") where.type = parsed.data.type;
  if (parsed.data.difficulty) where.difficulty = parsed.data.difficulty;
  if (parsed.data.tags.length > 0) where.tags = { hasSome: parsed.data.tags };
  if (existingIds.length > 0) where.id = { notIn: existingIds };

  const candidates = await gate.sdb.question.findMany({
    where,
    select: { id: true },
    take: count * 3,
  });

  if (candidates.length === 0) {
    return { ok: false, error: "Không có câu hỏi nào khớp filter" };
  }

  // Fisher-Yates shuffle
  const shuffled = [...candidates];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const picked = shuffled.slice(0, count);

  const startOrder = existing.length;
  try {
    await gate.sdb.examQuestion.createMany({
      data: picked.map((q, idx) => ({
        examId,
        questionId: q.id,
        order: startOrder + idx + 1,
        points: defaultPoints,
      })),
    });
  } catch (err) {
    return {
      ok: false,
      error: `Lỗi cơ sở dữ liệu: ${err instanceof Error ? err.message : "Unknown"}`,
    };
  }

  revalidatePath(`/exams/${examId}/builder`);
  return { ok: true, data: { added: picked.length } };
}

// ──────────────────────────────────────────────────────────────────────────
// Grade attempt
// ──────────────────────────────────────────────────────────────────────────

/** Cổng chung của hai action đọc/chốt điểm một lượt: quyền quản lý đề → lớp trong tầm nhìn cơ sở → quyền chấm lớp đó. */
async function congChamLuot(attemptId: string) {
  const gate = await requireRole();
  if (!gate.ok) return gate;
  const attempt = await gate.sdb.examAttempt.findUnique({
    where: { id: typeof attemptId === "string" ? attemptId : "" },
    select: { id: true, studentId: true, status: true, exam: { select: { id: true, class: { select: { teacherId: true, assistantId: true, centerId: true } } } } },
  });
  if (!attempt) return { ok: false as const, error: "Không tìm thấy bài làm" };
  // Loại B — lớp gắn đề phải trong tầm nhìn cơ sở actor trước khi xét quyền chấm.
  if (!classCenterVisible(gate.actor, attempt.exam.class)) {
    return { ok: false as const, error: "Không tìm thấy bài làm" };
  }
  if (!(await canGradeClassWork(gate.user, attempt.exam.class))) {
    return { ok: false as const, error: "Không có quyền chấm bài ngoài lớp phụ trách" };
  }
  if (attempt.status === "IN_PROGRESS") {
    return { ok: false as const, error: "Bài làm chưa được nộp (IN_PROGRESS)" };
  }
  return { ok: true as const, gate, attempt };
}

/** Các câu còn chờ người chấm của một lượt đã nộp (nội dung trả lời của học viên ⇒ cùng cổng với chấm). */
export async function layCauChoCham(attemptId: string): Promise<Result<CauChoChamDto[]>> {
  const c = await congChamLuot(attemptId);
  if (!c.ok) return c;
  const doc = await c.gate.sdb.$transaction(async (tx) => {
    const l = await tx.examAttempt.findUnique({ where: { id: attemptId }, select: CHON_LUOT_CHAM_TAY });
    return l ? moTaCauCho(tx as unknown as Prisma.TransactionClient, l) : { cau: [], matCho: [] };
  });
  if (doc.matCho.length > 0) return { ok: false, error: loiCauDaGo(doc.matCho) };
  // Ký NGOÀI giao dịch, sau cổng quyền chấm: tệp học viên nộp chỉ mở được bằng URL ký ngắn hạn.
  return { ok: true, data: await kyLienKetCauCho(doc.cau) };
}

const ChamTaySchema = z
  .array(z.object({ examQuestionId: z.string().min(1).max(100), diem: z.number().min(0), ghiChu: z.string().max(2000).nullable().optional() }))
  .max(500);

/**
 * CHỐT ĐIỂM một lượt đã nộp (MOBILE-25): KHÔNG chấm lại câu đã có điểm, KHÔNG tự cho 0 câu chờ chấm. Còn câu chờ mà thiếu điểm người chấm ⇒ từ chối, không ghi.
 * Lượt đã chấm xong chỉ được cộng lại tổng khi điểm một câu đã được người chấm sửa (`manualGradeAnswer`).
 */
export async function gradeAttempt(attemptId: string, chamTay?: DiemChamTay[]): Promise<Result> {
  const c = await congChamLuot(attemptId);
  if (!c.ok) return c;
  const { gate, attempt } = c;
  const diem = ChamTaySchema.safeParse(chamTay ?? []);
  if (!diem.success) return { ok: false, error: "Điểm gửi lên không hợp lệ" };

  const graderEmployeeId = await resolveEmployeeId(gate.sdb, gate.userId);

  const gradedAt = new Date();
  let ketQua: KetQuaChotDiem;
  try {
    ketQua = await gate.sdb.$transaction(async (txScoped): Promise<KetQuaChotDiem> => {
      const tx = txScoped as unknown as Prisma.TransactionClient;
      // Cùng chuỗi khoá với hai đường nộp (khoá lượt → dòng câu theo `id` → dòng lượt) rồi mới ĐỌC.
      await khoaDongLuot(tx, attemptId, attempt.studentId);
      const l = await tx.examAttempt.findUnique({ where: { id: attemptId }, select: CHON_LUOT_CHAM_TAY });
      if (!l) return { ok: false, error: "Không tìm thấy bài làm" };
      const r = await chotDiemTrongTx(tx, l, { chamTay: diem.data, gradedAt, gradedById: graderEmployeeId });
      // V8.24: báo học viên/phụ huynh «bài thi đã được chấm» (nội dung KHÔNG có điểm). Cùng giao dịch ⇒ chấm xong mà không báo là không xảy ra.
      // CHỈ khi lượt vừa chuyển sang đã chấm hoặc tổng điểm đổi (`doi`): bấm lặp lại không sinh thông báo lặp.
      if (r.ok && r.doi) {
        await publishEvent(
          "exam.attempt.graded",
          { attemptId, examId: attempt.exam.id, studentId: attempt.studentId, gradedAtMs: gradedAt.getTime() },
          { tx, dedupeKey: `exam.attempt.graded:${attemptId}:${gradedAt.getTime()}` },
        );
      }
      return r;
    });
  } catch (err) {
    return {
      ok: false,
      error: `Chấm bài thất bại: ${err instanceof Error ? err.message : "Unknown"}`,
    };
  }
  if (!ketQua.ok) return { ok: false, error: ketQua.error };

  revalidatePath("/exams");
  revalidatePath(`/exams/${attempt.exam.id}/attempts`);
  return { ok: true };
}

// ──────────────────────────────────────────────────────────────────────────
// Manual grade for a single answer (ESSAY / CODE / override auto-grade)
// ──────────────────────────────────────────────────────────────────────────

const ManualGradeSchema = z.object({
  examAnswerId: z.string().min(1),
  isCorrect: z.boolean().nullable(),
  score: z.coerce.number().min(0),
  graderNote: z.string().nullable().optional(),
});

export async function manualGradeAnswer(
  input: z.infer<typeof ManualGradeSchema>,
): Promise<Result> {
  const gate = await requireRole();
  if (!gate.ok) return gate;

  const parsed = ManualGradeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  }

  const ans = await gate.sdb.examAnswer.findUnique({
    where: { id: parsed.data.examAnswerId },
    select: {
      examQuestion: { select: { points: true } },
      attemptId: true,
      attempt: {
        select: {
          status: true,
          exam: {
            select: { class: { select: { teacherId: true, assistantId: true, centerId: true } } },
          },
        },
      },
    },
  });
  if (!ans) return { ok: false, error: "Không tìm thấy bài trả lời" };
  // Loại B — lớp gắn đề phải trong tầm nhìn cơ sở actor trước khi xét quyền chấm.
  if (!classCenterVisible(gate.actor, ans.attempt.exam.class)) {
    return { ok: false, error: "Không tìm thấy bài trả lời" };
  }
  if (!(await canGradeClassWork(gate.user, ans.attempt.exam.class))) {
    return { ok: false, error: "Không có quyền chấm bài ngoài lớp phụ trách" };
  }
  // MOBILE-17: cùng cổng với «Chấm cả bài» — câu của lượt ĐANG LÀM còn đổi được (web/ứng dụng đang tự lưu), điểm gắn vào đó là chấm nội dung chưa nộp.
  if (ans.attempt.status === "IN_PROGRESS") {
    return { ok: false, error: "Bài làm chưa được nộp (đang làm) — chưa chấm được" };
  }
  if (parsed.data.score > ans.examQuestion.points) {
    return {
      ok: false,
      error: `Điểm vượt quá điểm tối đa của câu (${ans.examQuestion.points})`,
    };
  }

  try {
    await gate.sdb.examAnswer.update({
      where: { id: parsed.data.examAnswerId },
      data: {
        // MOBILE-25: người chấm cho điểm thì câu HẾT chờ — để `isCorrect` trống cùng điểm 0 sẽ bị đọc là «chưa chấm».
        isCorrect: parsed.data.isCorrect ?? parsed.data.score >= ans.examQuestion.points,
        score: parsed.data.score,
        graderNote: parsed.data.graderNote?.trim() || null,
      },
    });
  } catch (err) {
    return {
      ok: false,
      error: `Lỗi cơ sở dữ liệu: ${err instanceof Error ? err.message : "Unknown"}`,
    };
  }

  // Caller is expected to recompute totals via gradeAttempt or refresh.
  return { ok: true };
}

// ──────────────────────────────────────────────────────────────────────────
// Quick status change (DRAFT → PUBLISHED → CLOSED → ARCHIVED)
// ──────────────────────────────────────────────────────────────────────────

const ChangeStatusSchema = z.object({
  examId: z.string().min(1),
  status: ExamStatusEnum,
});

export async function changeExamStatus(
  input: z.infer<typeof ChangeStatusSchema>,
): Promise<Result> {
  const gate = await requireRole();
  if (!gate.ok) return gate;

  const parsed = ChangeStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  }

  // T4 — GV không publish / sửa trạng thái đề đã publish.
  const cur = await gate.sdb.exam.findUnique({
    where: { id: parsed.data.examId },
    select: { status: true, class: { select: { centerId: true } } },
  });
  if (!cur) return { ok: false, error: "Đề thi không tồn tại" };
  // Loại B — chống IDOR đổi trạng thái đề của lớp cơ sở khác.
  if (!classCenterVisible(gate.actor, cur.class)) {
    return { ok: false, error: "Đề thi không tồn tại" };
  }
  const touchesPublished =
    parsed.data.status === "PUBLISHED" || cur.status === "PUBLISHED";
  if (touchesPublished && !canEditPublished(gate.user)) {
    return { ok: false, error: "Chỉ Đào tạo/Admin được publish/đổi trạng thái đề đã publish." };
  }
  // Cổng xuất bản (19/11/2026): xem `loiXuatBanDe`.
  if (parsed.data.status === "PUBLISHED" && cur.status !== "PUBLISHED") {
    const loiXuatBan = await loiXuatBanDe(gate.sdb, parsed.data.examId);
    if (loiXuatBan) return { ok: false, error: loiXuatBan };
  }

  try {
    await gate.sdb.exam.update({
      where: { id: parsed.data.examId },
      data: { status: parsed.data.status },
    });
    await writeAudit({
      actor: { id: gate.user.id ?? null, name: gate.user.name ?? "?" },
      module: "exams",
      entityType: "Exam",
      entityId: parsed.data.examId,
      action: "UPDATE",
      newValues: { status: parsed.data.status },
    });
  } catch (err) {
    return {
      ok: false,
      error: `Lỗi cơ sở dữ liệu: ${err instanceof Error ? err.message : "Unknown"}`,
    };
  }
  revalidatePath("/exams");
  revalidatePath(`/exams/${parsed.data.examId}/builder`);
  return { ok: true };
}
