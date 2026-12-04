import type { Prisma } from "@prisma/client";

import { traLoiSchema } from "@/lib/lms/cham-bai/cham";
import { chamCauHopNhat, coNoiDungTraLoi, lamTronDiem, laCauConCho, type LyDoChoCham } from "@/lib/lms/cham-bai/cham-luot";
import { chuanHoaCau, type CauHoiGoc } from "@/lib/lms/cham-bai/chuan-hoa";
import { moTaDapAnChoNguoiCham, moTaTraLoiChoNguoiCham } from "@/lib/lms/cham-bai/mo-ta-tra-loi";
import { docAnhChupDe, docCauHoiSong, seedHieuLuc } from "@/lib/lms/de-ghim";

/**
 * MOBILE-25 — CHỐT ĐIỂM một lượt đã nộp. Không chấm lại: điểm đã ghi giữ nguyên; câu còn chờ chỉ nhận điểm DO NGƯỜI CHẤM nhập
 * (trước bản này nút «Auto-chấm» chấm lại trên đề đang sống và ghi 0 cho mọi câu chờ chấm).
 * Nơi gọi tự kiểm quyền trước; mọi hàm ở đây chạy trong giao dịch.
 */
type Tx = Prisma.TransactionClient;

export const CHON_LUOT_CHAM_TAY = {
  id: true, examId: true, studentId: true, status: true, totalScore: true, passed: true, contentSnapshot: true, seed: true,
  answers: { select: { id: true, examQuestionId: true, answerData: true, selectedChoiceIds: true, textAnswer: true, answeredAt: true, isCorrect: true, score: true, graderNote: true } },
  exam: { select: { passingScore: true } },
} satisfies Prisma.ExamAttemptSelect;
export type LuotChamTay = Prisma.ExamAttemptGetPayload<{ select: typeof CHON_LUOT_CHAM_TAY }>;

export type CauCho = { cau: CauHoiGoc; thuTu: number; hang: LuotChamTay["answers"][number] | null };

/**
 * Các câu còn chờ người chấm, theo đúng bản đề của lượt (lượt chưa ghim ⇒ đề hiện hành).
 * `matCho` = số thứ tự câu CÒN CHỜ mà đã bị gỡ khỏi đề và không có dòng nào: không còn chỗ ghi điểm. Có câu như vậy thì KHÔNG được chốt —
 * bỏ qua là lặng lẽ cho 0 (cổng gỡ câu hỏi ở `removeQuestionFromExam` chặn việc tạo thêm trường hợp này).
 */
export async function docCauCho(tx: Tx, l: LuotChamTay): Promise<{ cho: CauCho[]; matCho: number[] }> {
  const song = await docCauHoiSong(tx, l.examId);
  const anh = docAnhChupDe(l.contentSnapshot);
  const de = anh?.cau ?? song;
  const conTrongDe = new Set(song.map((q) => q.id));
  const trongDeLuot = new Set(de.map((q) => q.id));
  // Câu được thêm vào đề SAU khi bắt đầu mà lượt lại có câu trả lời: không có trong bản đề của lượt nhưng vẫn phải được người chấm nhìn.
  const them = song.filter((q) => !trongDeLuot.has(q.id) && l.answers.some((a) => a.examQuestionId === q.id && coNoiDungTraLoi(a)));
  const cho: CauCho[] = [];
  const matCho: number[] = [];
  [...de, ...them].forEach((cau, i) => {
    const hang = l.answers.find((a) => a.examQuestionId === cau.id) ?? null;
    if (!hang && !conTrongDe.has(cau.id)) {
      // Bỏ trống ở dạng ai cũng trả lời được (0 điểm, không cần dòng) thì thôi; còn lại là câu chờ không còn chỗ chấm.
      if (chamCauHopNhat(cau, null, "").trangThai === "cho_cham") matCho.push(i + 1);
      return;
    }
    if (laCauConCho(cau, hang)) cho.push({ cau, thuTu: i + 1, hang });
  });
  return { cho, matCho };
}

export const loiCauDaGo = (matCho: readonly number[]): string =>
  `Câu ${matCho.join(", ")} còn chờ chấm nhưng đã bị gỡ khỏi đề nên không còn chỗ ghi điểm — CHƯA chốt điểm. Báo quản trị hệ thống xử lý.`;

export type DiemChamTay = { examQuestionId: string; diem: number; ghiChu?: string | null };
export type KetQuaChotDiem =
  | { ok: true; doi: false }
  | { ok: true; doi: true; tongDiem: number; dat: boolean }
  | { ok: false; error: string; conCho?: number };

/** Mọi `return` từ chối đứng TRƯỚC phép ghi đầu tiên. */
export async function chotDiemTrongTx(tx: Tx, l: LuotChamTay, y: { chamTay: readonly DiemChamTay[]; gradedAt: Date; gradedById: string | null }): Promise<KetQuaChotDiem> {
  if (l.status === "IN_PROGRESS") return { ok: false, error: "Bài làm chưa được nộp (IN_PROGRESS)" };
  const dangCho = l.status === "SUBMITTED";
  const { cho, matCho } = dangCho ? await docCauCho(tx, l) : { cho: [], matCho: [] };
  if (matCho.length > 0) return { ok: false, error: loiCauDaGo(matCho) };
  const diemMoi = new Map(y.chamTay.map((x) => [x.examQuestionId, x] as const));
  if (diemMoi.size !== y.chamTay.length) return { ok: false, error: "Một câu được nhập điểm hai lần" };
  for (const x of y.chamTay) {
    const c = cho.find((k) => k.cau.id === x.examQuestionId);
    if (!c) return { ok: false, error: "Có câu không còn chờ chấm — điểm đã ghi không đổi ở đây. Tải lại trang rồi thử lại." };
    if (!(x.diem >= 0 && x.diem <= c.cau.points)) return { ok: false, error: `Điểm câu ${c.thuTu} phải từ 0 đến ${c.cau.points}` };
  }
  const thieu = cho.filter((c) => !diemMoi.has(c.cau.id));
  if (thieu.length > 0) return { ok: false, error: `Còn ${thieu.length} câu chờ giáo viên chấm (câu ${thieu.map((c) => c.thuTu).join(", ")}) — CHƯA chốt điểm.`, conCho: thieu.length };

  const diem = new Map(l.answers.map((a) => [a.examQuestionId, a.score ?? 0] as const));
  for (const c of cho) diem.set(c.cau.id, diemMoi.get(c.cau.id)!.diem);
  const tong = lamTronDiem([...diem.values()].reduce((n, x) => n + x, 0));
  // Lượt ĐÃ chấm xong: chỉ cộng lại khi điểm một câu đã được người chấm sửa; tổng không đổi ⇒ không ghi gì.
  if (!dangCho && l.totalScore !== null && lamTronDiem(l.totalScore) === tong) return { ok: true, doi: false };

  const anh = docAnhChupDe(l.contentSnapshot);
  const dat = tong >= (anh?.diemDat ?? l.exam.passingScore);
  for (const c of cho) {
    const x = diemMoi.get(c.cau.id)!;
    const du = { score: x.diem, isCorrect: x.diem >= c.cau.points, graderNote: x.ghiChu?.trim() || null };
    if (c.hang) await tx.examAnswer.update({ where: { id: c.hang.id }, data: du });
    else await tx.examAnswer.create({ data: { attemptId: l.id, examQuestionId: c.cau.id, ...du } });
  }
  await tx.examAttempt.update({ where: { id: l.id }, data: { ...(dangCho ? { status: "GRADED" as const } : {}), totalScore: tong, passed: dat, gradedAt: y.gradedAt, gradedById: y.gradedById } });
  return { ok: true, doi: true, tongDiem: tong, dat };
}

const LY_DO: Record<LyDoChoCham, string> = {
  CHAM_TAY: "Dạng câu chấm tay",
  DE_KHONG_CHAM_MAY_DUOC: "Đề câu này không chấm máy được",
  BO_TRONG_CHUA_XAC_NHAN: "Câu cấu trúc không có câu trả lời, và máy chủ không có bằng chứng riêng cho câu này là học viên đã thấy ô để trả lời",
  KHONG_DOC_DUOC: "Máy không đọc được câu trả lời",
  CHU_GAN_DUNG: "Câu trả lời chỉ khác đáp án ở vị trí dấu hoặc ký tự vô hình — máy không kết luận sai",
  THIEU_DON_VI: "Giá trị đúng nhưng câu trả lời không kèm đơn vị — máy không kết luận sai",
};

export type CauChoChamDto = { examQuestionId: string; thuTu: number; loai: string; deBai: string; toiDa: number; lyDo: string; traLoi: string; /** Đáp án trong BẢN ĐỀ CỦA LƯỢT — chỉ người chấm thấy. */ dapAn: string | null; lienKet: { nhan: string; url: string | null }[] };
/** Thứ cần ký trước khi gửi cho người chấm. `khoaKho` / `fileUrl` KHÔNG BAO GIỜ rời máy chủ. */
export type CanKy = { nhan: string } & ({ kieu: "tep"; khoaKho: string; tenTep: string } | { kieu: "anh"; fileUrl: string });
export type CauChoThuan = Omit<CauChoChamDto, "lienKet"> & { canKy: CanKy[] };

/** Ảnh người chấm cần thấy: ảnh đề, ảnh của câu chọn trên hình, ảnh các lựa chọn. */
function anhCuaCau(cau: CauHoiGoc): CanKy[] {
  const ds: CanKy[] = [];
  if (cau.imageUrl) ds.push({ kieu: "anh", nhan: "Ảnh đề bài", fileUrl: cau.imageUrl });
  const c = chuanHoaCau(cau);
  if (c.ok && c.cau.dang === "chon_tren_hinh") ds.push({ kieu: "anh", nhan: "Ảnh của câu chọn trên hình", fileUrl: c.cau.hinh.url });
  [...cau.choices].sort((a, b) => a.order - b.order).forEach((x, i) => {
    if (x.imageUrl) ds.push({ kieu: "anh", nhan: `Ảnh lựa chọn ${i + 1}`, fileUrl: x.imageUrl });
  });
  return ds;
}

const tepCuaCau = (c: CauCho): string[] => {
  const p = traLoiSchema.safeParse(c.hang?.answerData);
  return p.success && p.data.dang === "nop_san_pham" ? p.data.tepIds : [];
};

export async function moTaCauCho(tx: Tx, l: LuotChamTay): Promise<{ cau: CauChoThuan[]; matCho: number[] }> {
  if (l.status !== "SUBMITTED") return { cau: [], matCho: [] };
  const { cho, matCho } = await docCauCho(tx, l);
  const veIds = cho.flatMap(tepCuaCau);
  // Vé tệp phải đúng học viên + đúng lượt + dùng cho câu trả lời lượt thi + đã tải lên xong. Từng câu còn đối chiếu `examQuestionId` ở dưới.
  const ve = veIds.length > 0 ? await tx.mobileUpload.findMany({ where: { id: { in: veIds }, studentId: l.studentId, attemptId: l.id, purpose: "EXAM_ANSWER", status: { in: ["UPLOADED", "ATTACHED"] } }, select: { id: true, examQuestionId: true, fileName: true, storageKey: true } }) : [];
  const hat = l.seed ? seedHieuLuc(l.seed) : "";
  const cau = cho.map((c): CauChoThuan => {
    const k = chamCauHopNhat(c.cau, c.hang, hat);
    const cuaCau = ve.filter((v) => v.examQuestionId === c.cau.id);
    const tep = tepCuaCau(c).flatMap((id) => cuaCau.filter((v) => v.id === id));
    const tenTep = new Map(cuaCau.map((v) => [v.id, v.fileName] as const));
    return {
      examQuestionId: c.cau.id,
      thuTu: c.thuTu,
      loai: c.cau.type,
      deBai: c.cau.text,
      toiDa: c.cau.points,
      lyDo: k.trangThai === "cho_cham" ? LY_DO[k.lyDo] : "Bài chờ giáo viên chấm",
      traLoi: moTaTraLoiChoNguoiCham(c.cau, c.hang, hat, tenTep),
      dapAn: moTaDapAnChoNguoiCham(c.cau),
      canKy: [...tep.map((v): CanKy => ({ kieu: "tep", nhan: `Tệp học viên nộp: ${v.fileName}`, khoaKho: v.storageKey, tenTep: v.fileName })), ...anhCuaCau(c.cau)],
    };
  });
  return { cau, matCho };
}
