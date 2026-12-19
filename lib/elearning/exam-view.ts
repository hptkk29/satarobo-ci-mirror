import "server-only";

import type { ScopedDb } from "@/lib/actions/factory";
import { cueInlineSchema, laCauChamDuoc, locCauHoiChoNguoiHoc } from "@/lib/elearning/lesson-cue";
import { soLuotChoPhep, thoiDiemMoLai, AN_HAN_GIAY, laCauSo } from "@/lib/elearning/exam-grading";
import { cauSoSchema } from "@/lib/elearning/cham-so";
import { hanChotLuot } from "@/lib/elearning/exam-close-pure";

/**
 * EL-14d — DỰNG DỮ LIỆU TRANG LÀM BÀI.
 *
 * ⚠️ ĐÂY là chỗ chống lộ đề. Trang thi chỉ được nhận NHÃN và MÃ lựa chọn; đáp án
 * đúng (`isCorrect`, `correctIndex`, `explanation`) không bao giờ đi xuống. Bơm cả
 * `contentJson` xuống rồi ẩn ở giao diện là gửi đáp án trong thân phản hồi — không
 * ai thấy trên màn hình, nhưng nó nằm trong tab Network và trong mọi bộ nhớ đệm.
 *
 * ⚠️ Trộn thứ tự làm Ở ĐÂY và TẤT ĐỊNH theo lượt thi — nhưng MÃ lựa chọn giữ nguyên
 * chỉ số gốc. Trộn cả mã thì server chấm theo một thứ tự, client hiện theo thứ tự
 * khác, và người bấm đúng bị chấm sai.
 */

export type CauDeThiChoNguoiHoc = {
  examQuestionId: string;
  stem: string;
  type: string;
  points: number;
  luaChon: { ma: string; nhan: string }[];
  daChon: string[];
  textAnswer: string | null;
  /** Câu NHẬP SỐ: đơn vị hiển thị cạnh ô nhập (CHỈ đơn vị — đáp án/sai số/gợi ý KHÔNG bao giờ đi xuống người học). `null` = không có đơn vị hoặc không phải câu nhập số. */
  donVi?: string | null;
};

export type NenLamBai = {
  tenDe: string;
  durationMin: number;
  passScore: number;
  maxScore: number;
  soLuotConLai: number;
  luotDangLam: {
    attemptId: string;
    conLaiGiay: number;
    cacCau: CauDeThiChoNguoiHoc[];
  } | null;
  ketQuaGanNhat: {
    status: string;
    totalScore: number | null;
    passed: boolean | null;
    /** ISO — lúc nộp (màn «Đã nộp»). `null` = không có mốc. */
    nopLuc?: string | null;
    /** CHỈ khi `PENDING_GRADE`: các câu còn chờ người chấm (số thứ tự trong đề + mã loại). Rỗng = không có/không đọc được. */
    choCham?: { thuTu: number; loai: string }[];
    /**
     * Lượt này do HỆ THỐNG đóng vì hết giờ (màn «Hết giờ làm bài», Figma 308:7554). Suy từ dấu cron để lại: `cron-dong-luot-thi` ghi
     * `submittedAt` = HẠN CHÓT (`startedAt + durationMin`) chính xác đến mili-giây, còn người học nộp luôn ở giờ thật. CHỈ ĐỌC — không đổi
     * luật đóng lượt. Đề bị đổi `durationMin` sau khi lượt đã đóng ⇒ không khớp ⇒ coi như nộp thường (an toàn: chỉ mất nhãn «Hết giờ»).
     */
    hetGio?: boolean;
    /** Chỉ khi `hetGio`: số câu đã có trả lời (chọn hoặc chữ) lúc lượt bị đóng. */
    soCauDaTraLoi?: number;
  } | null;
  /** ISO — chỉ có khi đang chờ giãn cách giữa hai lượt thi; `null` = được thi ngay (nếu còn lượt). Server vẫn là bên từ chối. */
  moLaiLuc: string | null;
  /** Số hiệu chứng nhận của LƯỢT HỌC này (chưa thu hồi) — để màn kết quả dẫn tới; `null` = chưa có. */
  chungNhanCode: string | null;
  /** Màn «Bắt đầu» (Figma 05/12) — CHỈ ĐỌC, không đổi luật thi nào. Số câu của đề. */
  soCau: number;
  /** Tổng số lượt được phép (đã tính mở khoá thêm) — «còn x / tổng». */
  tongLuot: number;
  /** Các loại câu có trong đề (đúng thứ tự xuất hiện, không lặp) — chỉ MÃ LOẠI, không có nội dung/đáp án. */
  dangCau: string[];
};

/**
 * Trộn TẤT ĐỊNH theo một hạt giống.
 *
 * ⚠️ KHÔNG dùng `Math.random()`. Trang này là Server Component, nên nó chạy lại mỗi
 * lượt tải — và trộn ngẫu nhiên nghĩa là thứ tự lựa chọn NHẢY LOẠN mỗi lần người
 * học tải lại trang giữa lúc đang thi. Lựa chọn đã lưu vẫn đúng (mã giữ chỉ số
 * gốc), nhưng người đang làm bài thì mất phương hướng, và họ sẽ nghĩ hệ thống hỏng.
 *
 * Hạt giống là `attemptId` + `questionId`: cùng một lượt thi thì thứ tự cố định,
 * hai người khác nhau thì khác nhau, và hai lượt của cùng một người cũng khác nhau.
 */
function hatGiong(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function tron<T>(a: T[], seed: string): T[] {
  const r = [...a];
  let x = hatGiong(seed) || 1;
  for (let i = r.length - 1; i > 0; i -= 1) {
    // Xorshift32 — đủ đều cho việc đảo thứ tự hiển thị, và tất định.
    x ^= x << 13;
    x >>>= 0;
    x ^= x >> 17;
    x ^= x << 5;
    x >>>= 0;
    const j = x % (i + 1);
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}

export type LuotDangLamChoNguoiHoc = NonNullable<NenLamBai["luotDangLam"]>;

/**
 * DỰNG MÀN LÀM BÀI của MỘT lượt đang mở — chỗ DUY NHẤT dựng nó, hai nơi gọi:
 *   · `nenLamBai` (trang học, Server Component);
 *   · `batDauThi` (Server Action): trả luôn bản này để giao diện mở bài thi NGAY khi action xong, KHÔNG chờ `router.refresh()`
 *     commit (đo TEST 26/10/2026: action ~95 ms nhưng màn thi chỉ hiện sau ~3,9 s).
 * Cùng một hàm ⇒ cùng bộ lọc chống lộ đề (`locCauHoiChoNguoiHoc`: không `isCorrect`/`correctIndex`/`explanation`) và cùng thứ tự
 * trộn tất định theo `attemptId` — hai đường không thể trả hai đề khác nhau cho cùng một lượt.
 */
export async function dungLuotDangLam(
  db: ScopedDb,
  de: { id: string; durationMin: number; shuffleQuestions: boolean; shuffleChoices: boolean },
  luot: { id: string; startedAt: Date },
  nowMs: number = Date.now(),
): Promise<LuotDangLamChoNguoiHoc> {
  const [cacCau, traLoi] = await Promise.all([
    db.trnExamQuestion.findMany({
      where: { examId: de.id },
      select: {
        id: true,
        points: true,
        question: { select: { stem: true, type: true, contentJson: true } },
      },
      orderBy: { orderIndex: "asc" },
    }),
    db.trnExamAnswer.findMany({
      where: { attemptId: luot.id },
      select: { examQuestionId: true, selectedChoiceIds: true, textAnswer: true },
    }),
  ]);
  const cua = new Map(traLoi.map((a) => [a.examQuestionId, a]));

  const dung: CauDeThiChoNguoiHoc[] = cacCau.map((c) => {
    const r = cueInlineSchema.safeParse(c.question.contentJson);
    const loc = r.success && laCauChamDuoc(r.data) ? locCauHoiChoNguoiHoc(r.data) : null;
    // Câu NHẬP SỐ: không có lựa chọn; chỉ lấy ĐƠN VỊ từ nội dung (đã qua khuôn riêng) — không để `contentJson` thô đi xa hơn dòng này.
    const so = laCauSo(c.question.type) ? cauSoSchema.safeParse(c.question.contentJson) : null;
    const a = cua.get(c.id);
    return {
      examQuestionId: c.id,
      stem: c.question.stem,
      type: c.question.type,
      points: c.points,
      // Câu tự luận (và câu hỏng khuôn) không có lựa chọn — người học gõ chữ.
      luaChon:
        de.shuffleChoices && loc ? tron(loc.luaChon, `${luot.id}:${c.id}`) : (loc?.luaChon ?? []),
      daChon: a?.selectedChoiceIds ?? [],
      textAnswer: a?.textAnswer ?? null,
      donVi: so?.success ? (so.data.unit ?? null) : null,
    };
  });

  const troi = Math.floor((nowMs - luot.startedAt.getTime()) / 1000);
  return {
    attemptId: luot.id,
    // ⚠️ Kèm ân hạn, đúng con số server dùng để phán. Hiển thị một hạn CHẶT hơn
    // hạn thật là làm người học hoảng và nộp sớm; lỏng hơn là để họ tin mình còn
    // giờ trong khi server đã đóng.
    conLaiGiay: Math.max(0, de.durationMin * 60 + AN_HAN_GIAY - troi),
    cacCau: de.shuffleQuestions ? tron(dung, luot.id) : dung,
  };
}

export async function nenLamBai(i: {
  db: ScopedDb;
  userId: string;
  enrollmentId: string;
  examId: string;
  /** Chỉ để test đóng băng đồng hồ; mặc định giờ máy chủ. */
  now?: Date;
}): Promise<NenLamBai | null> {
  const de = await i.db.trnExam.findFirst({
    where: { id: i.examId, deletedAt: null, isActive: true },
    select: {
      id: true,
      title: true,
      durationMin: true,
      passScore: true,
      maxScore: true,
      maxAttempts: true,
      shuffleQuestions: true,
      shuffleChoices: true,
      cooldownHours: true,
    },
  });
  // Đề chưa kích hoạt ⇒ `null`, và trang gọi nói rõ vì sao. Hiện khung làm bài trên
  // một đề nháp là cho thi trên thang điểm còn đổi được.
  if (!de) return null;

  const [daThi, soMoKhoa, chungNhan, cauCuaDe] = await Promise.all([
    i.db.trnExamAttempt.findMany({
      where: { examId: de.id, userId: i.userId },
      select: {
        id: true,
        status: true,
        startedAt: true,
        totalScore: true,
        passed: true,
        submittedAt: true,
      },
      orderBy: { attemptNo: "desc" },
    }),
    i.db.trnExamUnlock.count({ where: { examId: de.id, userId: i.userId } }),
    // Chứng nhận của CHÍNH lượt học này (`userId` trong where — của người khác ≡ không có).
    i.db.trnCertificate.findFirst({
      where: { enrollmentId: i.enrollmentId, userId: i.userId, status: { not: "REVOKED" } },
      select: { certCode: true },
    }),
    i.db.trnExamQuestion.findMany({
      where: { examId: de.id },
      select: { id: true, question: { select: { type: true } } },
      orderBy: { orderIndex: "asc" },
    }),
  ]);

  const tran = soLuotChoPhep({ maxAttempts: de.maxAttempts, soLanMoKhoa: soMoKhoa });
  const dangMo = daThi.find((a) => a.status === "IN_PROGRESS") ?? null;
  const daNop = daThi.find((a) => a.status !== "IN_PROGRESS") ?? null;

  // Cùng mốc với cổng của server (`exam-taking.ts`: lần NỘP gần nhất, không phải lúc bắt đầu).
  const nopGanNhat =
    daThi
      .map((a) => a.submittedAt)
      .filter((d): d is Date => d != null)
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
  const moLai = thoiDiemMoLai({ nopLanTruoc: nopGanNhat, cooldownHours: de.cooldownHours, now: i.now ?? new Date() });

  // Màn «Hết giờ làm bài» (Figma 308:7554): lượt hệ thống tự đóng. Xem chú thích ở kiểu `hetGio`.
  const hetGio =
    !!daNop?.submittedAt &&
    daNop.submittedAt.getTime() === hanChotLuot({ startedAt: daNop.startedAt, durationMin: de.durationMin }).getTime();
  let soCauDaTraLoi: number | undefined;
  if (daNop && hetGio) {
    const tl = await i.db.trnExamAnswer.findMany({
      where: { attemptId: daNop.id },
      select: { selectedChoiceIds: true, textAnswer: true },
    });
    soCauDaTraLoi = tl.filter((a) => a.selectedChoiceIds.length > 0 || (a.textAnswer ?? "").trim().length > 0).length;
  }

  const luotDangLam: NenLamBai["luotDangLam"] = dangMo ? await dungLuotDangLam(i.db, de, dangMo) : null;

  // Màn «Đã nộp» (Figma 308:7697): câu nào còn chờ người chấm. `score = null` là «chưa chấm» (khác hẳn 0).
  const choCham: { thuTu: number; loai: string }[] = [];
  if (daNop?.status === "PENDING_GRADE") {
    const chua = await i.db.trnExamAnswer.findMany({
      where: { attemptId: daNop.id, score: null },
      select: { examQuestionId: true },
    });
    const cho = new Set(chua.map((a) => a.examQuestionId));
    cauCuaDe.forEach((c, idx) => {
      if (cho.has(c.id)) choCham.push({ thuTu: idx + 1, loai: c.question.type });
    });
  }

  return {
    tenDe: de.title,
    durationMin: de.durationMin,
    passScore: de.passScore,
    maxScore: de.maxScore,
    soLuotConLai: Math.max(0, tran - daThi.length),
    luotDangLam,
    ketQuaGanNhat: daNop
      ? {
          status: daNop.status,
          totalScore: daNop.totalScore,
          passed: daNop.passed,
          nopLuc: daNop.submittedAt ? daNop.submittedAt.toISOString() : null,
          choCham,
          hetGio,
          ...(soCauDaTraLoi !== undefined ? { soCauDaTraLoi } : {}),
        }
      : null,
    moLaiLuc: moLai ? moLai.toISOString() : null,
    chungNhanCode: chungNhan?.certCode ?? null,
    soCau: cauCuaDe.length,
    tongLuot: tran,
    dangCau: [...new Set(cauCuaDe.map((c) => c.question.type))],
  };
}
