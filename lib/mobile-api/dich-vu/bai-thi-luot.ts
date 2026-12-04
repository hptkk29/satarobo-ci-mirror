import { z } from "zod";

import { db } from "@/lib/db";
import { studentCanAccessExam } from "@/lib/lms/exam-access";
import { CHINH_SACH_MAC_DINH, chieuCauHoi, chuanHoaCau, hoanViTheoHat, kiemDeThi, kiemTraTraLoi, traLoiSchema, type CauHoiGoc, type ChinhSachCham } from "@/lib/lms/cham-bai";
import { traLoiTuHang } from "@/lib/lms/cham-bai/cham-luot";
import { chotLuotTrongTx, khoaDongLuot, CHON_LUOT_DE_CHOT } from "@/lib/lms/chot-luot";
import { cotGhim, docAnhChupDe, docCauHoiSong, dungAnhChupDe, seedHieuLuc, CHON_DE_GHIM, type AnhChupDe } from "@/lib/lms/de-ghim";
import { rateLimit } from "@/lib/rate-limit";

import { kiemBaseRevision } from "@/lib/toan-ven/noi-dung";
import { khoaBatDauThi, khoaLuotThi } from "@/lib/lms/ban-nop-db";

import type { MaHocVienDaKiem } from "../so-huu";
import { cotSongCuaTraLoi, quyetDinhLuuCau, revisionCau, revisionLuot } from "../toan-ven-bai-nop";
import { loiToanVen } from "../toan-ven-loi";
import { LoiApiMobile } from "../xac-thuc/dich-vu";
import { batNeuTat, dieuKienDe, duocXemDiem, kyUrlTepMacDinh, lopCuaHocVien, type KyUrl } from "./hoc-tap";

/**
 * LƯỢT THI cho app (B-LMS3): bắt đầu/tiếp tục · khôi phục bản nháp · lưu từng câu · nộp NGUYÊN TỬ · kết quả · lịch sử.
 *
 * Nguyên tắc (mỗi cái có ca test riêng, tiền tố [BT-]):
 *  · MÁY CHỦ giữ đồng hồ: `ExamAttempt.deadlineAt` = min(bắt đầu + thời lượng, đóng đề). Mất mạng KHÔNG tự gia hạn; app chỉ nhận `conLaiGiay` do máy chủ tính.
 *  · BẢN GHIM ĐỀ: lúc bắt đầu chụp toàn bộ câu + đáp án chuẩn vào `contentSnapshot`; chiếu/xáo/chấm đều theo bản này. `phienBanDe` = băm bản ghim; lệch ⇒ 409 `NOI_DUNG_DA_DOI`.
 *  · KHÔNG đáp án xuống client (hình chiếu ALLOW-LIST — lib/lms/cham-bai/chieu.ts); câu trả lời chỉ chấm ở máy chủ.
 *  · IDEMPOTENT: bắt đầu (có lượt dở ⇒ trả lại chính nó; cùng `khoaGuiLai` ⇒ cùng lượt); lưu theo `thuTuGhi` (cùng nội dung ⇒ bỏ qua; nội dung KHÁC mà số cũ/trùng ⇒ 409, không báo «đã lưu» giả);
 *    nộp lần hai ⇒ trả đúng kết quả đã có.
 *  · CHỐNG GHI ĐÈ (MOBILE-11): đổi câu ĐÃ LƯU phải kèm `baseRevision` của câu đó; `nopLuot` nhận `baseRevision` của CẢ BÀI (tuỳ chọn) và từ chối nếu bài trên máy chủ khác bản app đang thấy.
 *    `revision` suy từ nội dung đang lưu (cột máy chủ chấm không tham gia). Luật thuần: `../toan-ven-bai-nop.ts`.
 *  · CHẤM (MOBILE-25): ENGINE DUY NHẤT dùng chung với web và tác vụ chốt hết giờ (`lib/lms/chot-luot.ts`). Có MỘT câu chờ giáo viên ⇒ cả lượt `CHO_CHAM`.
 *    Đề có câu LỖI/không thuộc 13 dạng ⇒ KHÔNG bắt đầu LƯỢT MỚI trên ứng dụng (422 `DE_CHUA_HO_TRO`); lượt đã có (bắt đầu trên web) vẫn mở và NỘP được, câu đó nằm ở `cauKhongHoTro`.
 *  · HẾT GIỜ: nộp sau hạn chốt đúng bản máy chủ đang giữ, kể cả khi `baseRevision` của app đã cũ (`khacBanDaThay:true`) — sau hạn không bản nào khác lưu được nữa.
 *  · KHÔNG thưởng SataCoin, KHÔNG tự đổi chính sách thi: hai quyết định chưa được Owner duyệt nằm trong `ChinhSachThi` (bên dưới).
 * Trong giao dịch CHỈ dùng `tx` (kết nối có trần nhỏ); mọi lượt của CÙNG lượt thi xếp hàng bằng khoá tư vấn.
 */

/** QUYẾT ĐỊNH CHƯA ĐƯỢC OWNER DUYỆT — cô lập ở một chỗ, có test cho cả hai giá trị. */
export type ChinhSachThi = {
  /** Nộp SAU hạn: `NHAN_CAU_DA_LUU` (như web: chấm các câu đã lưu, cờ `tre`) hoặc `TU_CHOI` (422 HET_GIO). Lưu câu mới sau hạn LUÔN bị từ chối. */
  nopTreSauHan: "NHAN_CAU_DA_LUU" | "TU_CHOI";
  cham: ChinhSachCham;
};
export const CHINH_SACH_THI_MAC_DINH: ChinhSachThi = { nopTreSauHan: "NHAN_CAU_DA_LUU", cham: CHINH_SACH_MAC_DINH };

export const GIOI_HAN_THI = {
  batDau: { max: 20, windowMs: 10 * 60_000 },
  luu: { max: 600, windowMs: 10 * 60_000 },
  nop: { max: 20, windowMs: 10 * 60_000 },
} as const;

export const batDauLuotSchema = z.strictObject({ khoaGuiLai: z.string().min(8).max(64) });
export const luuTraLoiSchema = z.strictObject({ phienBanDe: z.string().min(1).max(64), cauHoiId: z.string().min(1).max(64), traLoi: traLoiSchema, thuTuGhi: z.number().int().min(1).max(1_000_000), baseRevision: z.string().min(1).max(64).nullable().optional() });
export const nopLuotSchema = z.strictObject({ phienBanDe: z.string().min(1).max(64), khoaGuiLai: z.string().min(8).max(64), baseRevision: z.string().min(1).max(64).optional() });

const khongThay = () => new LoiApiMobile("NOT_FOUND", 404, "Không tìm thấy dữ liệu.");
const TRAN_CAU = 200;

/** Bản ghim của lượt đã có — hỏng ⇒ lỗi máy chủ nói rõ. */
function docAnhChup(raw: unknown): AnhChupDe {
  const a = docAnhChupDe(raw);
  if (!a) throw new LoiApiMobile("SERVER", 500, "Bản ghim đề của lượt này hỏng — liên hệ trung tâm.");
  return a;
}

// ── DTO ──
export type LuotLamDto = {
  luotId: string; baiThiId: string; tieuDe: string; lanThu: number; soLuotToiDa: number; phienBanDe: string; conLaiGiay: number; tongDiem: number;
  cauHoi: Record<string, unknown>[]; daLuu: Record<string, unknown>;
  /** MOBILE-11: revision của CẢ BÀI đang lưu (gửi lại làm `baseRevision` khi nộp) + revision/số thứ tự TỪNG câu đã lưu (gửi lại khi đổi câu đó). */
  revision: string; daLuuTrangThai: Record<string, { revision: string; thuTuGhi: number }>;
  /** MOBILE-25: câu của lượt mà ứng dụng KHÔNG làm được (chỉ có ở lượt đã bắt đầu nơi khác). Không nằm trong `cauHoi`, không được coi là bỏ trống; máy chủ chuyển giáo viên chấm. Vắng khoá = không có câu nào. */
  cauKhongHoTro?: { cauHoiId: string; diem: number }[];
};
/** `khacBanDaThay` (chỉ khi nộp SAU hạn): bài được chốt KHÁC bản app gửi `baseRevision` — app phải nói rõ, đọc `result` để đối chiếu. */
export type KetQuaNopLuotDto = { trangThai: "CHO_CHAM" | "DA_CHAM"; nopLuc: string; tre: boolean; trungLap: boolean; revision: string; khacBanDaThay?: true };
export type XemLaiDto = { cauHoiId: string; dung: boolean | null; diem: number | null; ghiChu: string | null };
export type KetQuaLuotDto = { luotId: string; tieuDe: string; trangThai: "DANG_LAM" | "CHO_CHAM" | "DA_CHAM"; diem: number | null; tongDiem: number; dat: boolean | null; nhanXet: string | null; nopLuc: string | null; xemLai: XemLaiDto[] | null; /** MOBILE-11: DẤU của bài đã nộp đang lưu (cả bài + từng câu) để app đối chiếu sau timeout; `null` khi còn đang làm. Chỉ dấu, KHÔNG nội dung — đường kết quả giữ nguyên bề mặt «không đáp án». */ baiDaNop: { revision: string; revisionTungCau: Record<string, string> } | null };

const giay = (hanChot: Date, now: Date) => Math.max(0, Math.floor((hanChot.getTime() - now.getTime()) / 1000));
type KyTep = Map<string, string | null>;
async function kyAnhCuaDe(cau: readonly CauHoiGoc[], ky: KyUrl): Promise<KyTep> {
  const urls = new Set<string>();
  for (const q of cau) {
    if (q.imageUrl) urls.add(q.imageUrl);
    for (const c of q.choices) if (c.imageUrl) urls.add(c.imageUrl);
    const m = q.meta as { image?: { url?: string } } | null;
    if (q.type === "HOTSPOT" && m?.image?.url) urls.add(m.image.url);
  }
  const kq: KyTep = new Map();
  await Promise.all([...urls].map(async (u) => kq.set(u, await ky(u))));
  return kq;
}

type HangLuot = {
  id: string; examId: string; attemptNo: number; status: string; startedAt: Date; deadlineAt: Date | null; contentSnapshot: unknown; contentHash: string | null; seed: string | null;
  answers: { examQuestionId: string; answerData: unknown; selectedChoiceIds: string[]; textAnswer: string | null; answerSeq: number }[];
};

/** Dựng LuotLam từ bản ghim (không đọc lại đề sống). `luotMoi` = lượt ứng dụng đang tạo: có câu không phục vụ được thì từ chối cả lượt (giao dịch cuộn lại). */
export async function dungLuotLam(l: HangLuot, now: Date, ky: KyUrl = kyUrlTepMacDinh, luotMoi = false): Promise<LuotLamDto> {
  if (!l.contentSnapshot || !l.seed || !l.deadlineAt || !l.contentHash) throw khongThay();
  const a = docAnhChup(l.contentSnapshot);
  const hat = seedHieuLuc(l.seed);
  const kyMap = await kyAnhCuaDe(a.cau, ky);
  const thuTu = a.xaoCau ? hoanViTheoHat(hat, "cau", a.cau.length, false) : a.cau.map((_, i) => i);
  const cauHoi: Record<string, unknown>[] = [];
  const cauKhongHoTro: { cauHoiId: string; diem: number }[] = [];
  const khongPhucVu = (goc: CauHoiGoc, loi: string) => {
    if (luotMoi) throw new LoiApiMobile("DE_CHUA_HO_TRO", 422, loi);
    cauKhongHoTro.push({ cauHoiId: goc.id, diem: goc.points });
  };
  for (const i of thuTu) {
    const goc = a.cau[i]!;
    const c = chuanHoaCau(goc);
    if (!c.ok) { khongPhucVu(goc, "Đề có câu chưa được hỗ trợ trên ứng dụng."); continue; }
    const r = chieuCauHoi(c.cau, { seed: hat, xaoLuaChon: a.xaoLuaChon, kyAnh: (u) => kyMap.get(u) ?? null });
    if (!r.ok) { khongPhucVu(goc, r.loi); continue; }
    cauHoi.push(r.cau);
  }
  const daLuu: Record<string, unknown> = {};
  for (const h of l.answers) {
    const goc = a.cau.find((q) => q.id === h.examQuestionId);
    if (!goc) continue;
    const tl = traLoiTuHang(goc, h);
    if (tl) daLuu[goc.id] = tl;
  }
  const daLuuTrangThai: Record<string, { revision: string; thuTuGhi: number }> = {};
  for (const h of l.answers) {
    const r = revisionCau(h);
    if (r) daLuuTrangThai[h.examQuestionId] = { revision: r, thuTuGhi: h.answerSeq };
  }
  return { luotId: l.id, baiThiId: l.examId, tieuDe: a.tieuDe, lanThu: l.attemptNo, soLuotToiDa: a.soLuotToiDa, phienBanDe: l.contentHash, conLaiGiay: giay(l.deadlineAt, now), tongDiem: a.tongDiem, cauHoi, daLuu, revision: revisionLuot(l.answers), daLuuTrangThai, ...(cauKhongHoTro.length > 0 ? { cauKhongHoTro } : {}) };
}

const CHON_LUOT = { id: true, startKey: true, examId: true, attemptNo: true, status: true, startedAt: true, deadlineAt: true, contentSnapshot: true, contentHash: true, seed: true, answers: { select: { examQuestionId: true, answerData: true, selectedChoiceIds: true, textAnswer: true, answerSeq: true } } } as const;

async function gioiHan(khoa: string, c: { max: number; windowMs: number }, thongBao: string): Promise<void> {
  const rl = await rateLimit({ key: khoa, max: c.max, windowMs: c.windowMs });
  if (!rl.success) throw new LoiApiMobile("RATE_LIMITED", 429, thongBao, Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000)));
}

// ── BẮT ĐẦU / TIẾP TỤC ──
export async function batDauLuot(hs: MaHocVienDaKiem, examId: string, parentUserId: string, input: z.infer<typeof batDauLuotSchema>, now: Date = new Date(), ky: KyUrl = kyUrlTepMacDinh): Promise<LuotLamDto> {
  batNeuTat();
  await gioiHan(`thi-bat-dau:${parentUserId}`, GIOI_HAN_THI.batDau, "Bạn bắt đầu bài thi quá nhanh. Vui lòng thử lại sau ít phút.");

  // Quyền xem đề: cùng luật với phần ĐỌC (lớp ghi danh đang học, hoặc đề dùng chung đã giao riêng cho học viên).
  const lop = await lopCuaHocVien(hs);
  if (lop.length === 0) throw khongThay();
  const dk = await dieuKienDe(hs, lop);
  const de = await db.exam.findFirst({
    where: { id: examId, status: dk.status, OR: dk.OR },
    select: { id: true, classId: true, openAt: true, ...CHON_DE_GHIM },
  });
  if (!de) throw khongThay();
  if (!(await studentCanAccessExam({ studentId: hs, examId: de.id, classId: de.classId }))) throw khongThay();

  return db.$transaction(async (tx) => {
    await khoaBatDauThi(tx, examId, hs);

    // Lượt dở (hoặc cùng khoá) ⇒ trả lại chính nó (idempotent). Lượt dở tạo từ WEB chưa có bản ghim ⇒ ghim ngay bây giờ.
    const dang = await tx.examAttempt.findFirst({ where: { examId, studentId: hs, OR: [{ status: "IN_PROGRESS" }, { startKey: input.khoaGuiLai }] }, orderBy: { attemptNo: "desc" }, select: { ...CHON_LUOT } });
    if (dang && dang.status === "IN_PROGRESS" && dang.contentSnapshot) {
      // Lượt ghim từ WEB chưa mang khoá nào ⇒ nhận khoá này: lệnh bắt đầu gửi lại SAU khi đã nộp (mất phản hồi) phải ra «đã nộp», không đẻ lượt mới. Khoá đã thuộc lượt khác thì thôi (ràng buộc duy nhất).
      if (!dang.startKey && !(await tx.examAttempt.count({ where: { examId, studentId: hs, startKey: input.khoaGuiLai } }))) {
        await tx.examAttempt.update({ where: { id: dang.id }, data: { startKey: input.khoaGuiLai } });
      }
      return await dungLuotLam(dang, now, ky);
    }
    if (dang && dang.status !== "IN_PROGRESS") throw new LoiApiMobile("LUOT_DA_NOP", 409, "Lượt thi này đã nộp. Hãy bắt đầu lượt mới bằng khoá gửi lại khác.");

    if (de.openAt && de.openAt.getTime() > now.getTime()) throw new LoiApiMobile("CHUA_MO", 422, "Chưa đến giờ mở đề.");
    if (de.closeAt && de.closeAt.getTime() < now.getTime()) throw new LoiApiMobile("DA_DONG", 422, "Đề thi đã đóng.");

    const cau = await docCauHoiSong(tx, examId);
    if (cau.length === 0) throw new LoiApiMobile("DE_CHUA_HO_TRO", 422, "Đề chưa có câu hỏi.");
    if (cau.length > TRAN_CAU) throw new LoiApiMobile("DE_CHUA_HO_TRO", 422, `Đề có quá ${TRAN_CAU} câu.`);
    // Lượt dở ĐÃ CÓ thì không chặn: chặn là học viên không còn đường nộp trên ứng dụng.
    const kiem = kiemDeThi(cau);
    if (!dang && !kiem.ok) throw new LoiApiMobile("DE_CHUA_HO_TRO", 422, `Đề có ${kiem.loi.length} câu chưa hợp lệ/chưa được hỗ trợ (câu số ${kiem.loi.map((x) => x.thuTu).join(", ")}). Liên hệ giáo viên.`);

    const soLuotToiDa = de.maxAttempts ?? 1;
    const daLam = await tx.examAttempt.count({ where: { examId, studentId: hs } });
    if (!dang && daLam >= soLuotToiDa) throw new LoiApiMobile("HET_LUOT", 422, `Đã hết lượt làm bài (tối đa ${soLuotToiDa} lần).`);

    const anh = dungAnhChupDe(de, cau);

    let luot;
    if (dang) {
      // Lượt dở tạo trước khi web biết ghim đề ⇒ ghim đề + hạt + hạn (giữ nguyên giờ bắt đầu thật của lượt).
      luot = await tx.examAttempt.update({ where: { id: dang.id }, data: { ...cotGhim(anh, dang.startedAt, de.closeAt), startKey: dang.startKey ?? input.khoaGuiLai }, select: { ...CHON_LUOT } });
    } else {
      luot = await tx.examAttempt.create({ data: { examId, studentId: hs, status: "IN_PROGRESS", attemptNo: daLam + 1, startedAt: now, startKey: input.khoaGuiLai, ...cotGhim(anh, now, de.closeAt) }, select: { ...CHON_LUOT } });
    }
    return await dungLuotLam(luot, now, ky, !dang);
  });
}

/** Khôi phục bản nháp: đọc lượt hiện có (đúng người, còn dở hoặc đã nộp). */
export async function layLuot(hs: MaHocVienDaKiem, attemptId: string, now: Date = new Date(), ky: KyUrl = kyUrlTepMacDinh): Promise<LuotLamDto> {
  batNeuTat();
  const l = await db.examAttempt.findFirst({ where: { id: attemptId, studentId: hs }, select: { ...CHON_LUOT } });
  if (!l || !l.contentSnapshot) throw khongThay();
  if (l.status !== "IN_PROGRESS") throw new LoiApiMobile("LUOT_DA_NOP", 409, "Lượt thi đã nộp.");
  return dungLuotLam(l, now, ky);
}

// ── LƯU TỪNG CÂU ──
/** `revision`/`thuTuGhiDaLuu` mô tả bản ĐANG LƯU của câu sau lượt này. `boQua:true` CHỈ khi nội dung đang lưu đúng bằng nội dung vừa gửi. */
export type KetQuaLuuDto = { conLaiGiay: number; boQua: boolean; revision: string; thuTuGhiDaLuu: number };
export async function luuTraLoi(hs: MaHocVienDaKiem, attemptId: string, parentUserId: string, input: z.infer<typeof luuTraLoiSchema>, now: Date = new Date()): Promise<KetQuaLuuDto> {
  batNeuTat();
  await gioiHan(`thi-luu:${parentUserId}`, GIOI_HAN_THI.luu, "Bạn lưu bài quá nhanh. Vui lòng thử lại sau ít phút.");
  return db.$transaction(async (tx) => {
    await khoaLuotThi(tx, attemptId);
    const l = await tx.examAttempt.findFirst({ where: { id: attemptId, studentId: hs }, select: { id: true, status: true, deadlineAt: true, contentSnapshot: true, contentHash: true, seed: true } });
    if (!l || !l.contentSnapshot || !l.seed || !l.deadlineAt) throw khongThay();
    // KHOÁ DÒNG câu trả lời trước khi đọc: web sửa câu (không xin khoá tư vấn) phải xếp hàng, nên bản đem so đúng là bản sẽ bị ghi đè.
    await tx.$queryRaw`SELECT "id" FROM "ExamAnswer" WHERE "attemptId" = ${attemptId} AND "examQuestionId" = ${input.cauHoiId} FOR UPDATE`;
    const cu = await tx.examAnswer.findUnique({ where: { attemptId_examQuestionId: { attemptId, examQuestionId: input.cauHoiId } }, select: { answerData: true, selectedChoiceIds: true, textAnswer: true, answerSeq: true } });
    const qd = quyetDinhLuuCau({ cu, traLoi: input.traLoi, thuTuGhi: input.thuTuGhi, baseRevision: input.baseRevision });
    // Gửi lại đúng nội dung đã lưu ⇒ đúng kết quả cũ, KỂ CẢ khi lượt đã nộp / đã hết giờ sau lượt đầu (mất phản hồi rồi thử lại).
    if (qd.loai === "BO_QUA" && input.phienBanDe === l.contentHash) return { conLaiGiay: giay(l.deadlineAt, now), boQua: true, revision: revisionCau(cu)!, thuTuGhiDaLuu: cu!.answerSeq };
    if (l.status !== "IN_PROGRESS") throw new LoiApiMobile("LUOT_DA_NOP", 409, "Lượt thi đã nộp — không lưu thêm được.");
    if (input.phienBanDe !== l.contentHash) throw new LoiApiMobile("NOI_DUNG_DA_DOI", 409, "Đề đã thay đổi. Hãy tải lại lượt làm.");
    if (now.getTime() > l.deadlineAt.getTime()) throw new LoiApiMobile("HET_GIO", 422, "Đã hết giờ làm bài.");

    const a = docAnhChup(l.contentSnapshot);
    const goc = a.cau.find((q) => q.id === input.cauHoiId);
    if (!goc) throw new LoiApiMobile("VALIDATION", 400, "Câu hỏi không thuộc lượt làm này.");
    const c = chuanHoaCau(goc);
    if (!c.ok) throw new LoiApiMobile("DE_CHUA_HO_TRO", 422, c.loi);
    const kt = kiemTraTraLoi(c.cau, input.traLoi, seedHieuLuc(l.seed));
    if (!kt.ok) throw new LoiApiMobile("VALIDATION", 400, kt.loi);

    // Tệp nộp sản phẩm: chỉ nhận vé tải lên ĐÃ XÁC MINH của đúng học viên + đúng lượt + đúng câu.
    if (input.traLoi.dang === "nop_san_pham") {
      const ok = await tx.mobileUpload.count({ where: { id: { in: input.traLoi.tepIds }, studentId: hs, purpose: "EXAM_ANSWER", attemptId, examQuestionId: goc.id, status: { in: ["UPLOADED", "ATTACHED"] } } });
      if (ok !== input.traLoi.tepIds.length) throw new LoiApiMobile("TEP_KHONG_HOP_LE", 422, "Tệp chưa tải lên hoặc không thuộc câu hỏi này.");
    }

    // Đến muộn / tái dùng số cho nội dung khác / đè mà không nói đã thấy bản nào ⇒ TỪ CHỐI (trước phép ghi đầu tiên).
    if (qd.loai === "TU_CHOI") throw loiToanVen(qd.ma, { cauHoiId: goc.id, revision: revisionCau(cu), thuTuGhiDaLuu: cu?.answerSeq ?? null });
    const khoaCau = { attemptId_examQuestionId: { attemptId, examQuestionId: goc.id } };
    if (qd.loai === "CHI_GHI_SO") {
      await tx.examAnswer.update({ where: khoaCau, data: { answerSeq: input.thuTuGhi } });
      return { conLaiGiay: giay(l.deadlineAt, now), boQua: false, revision: revisionCau(cu)!, thuTuGhiDaLuu: input.thuTuGhi };
    }

    // Bản sao cho dạng cũ để màn giáo viên trên web vẫn đọc được.
    const tl = input.traLoi;
    const du = { ...cotSongCuaTraLoi(tl), answerData: tl as never, answerSeq: input.thuTuGhi, answeredAt: now };
    const chon = { answerData: true, selectedChoiceIds: true, textAnswer: true } as const;
    // Chưa có dòng ⇒ `create`, không `upsert`: web vừa chèn câu này thì đụng khoá duy nhất và ta lùi thay vì đè.
    const moi = cu
      ? await tx.examAnswer.update({ where: khoaCau, data: du, select: chon })
      : await tx.examAnswer.create({ data: { attemptId, examQuestionId: goc.id, ...du }, select: chon }).catch((e: unknown) => {
          if ((e as { code?: string } | null)?.code === "P2002") throw loiToanVen("REVISION_CONFLICT", { cauHoiId: goc.id });
          throw e;
        });
    return { conLaiGiay: giay(l.deadlineAt, now), boQua: false, revision: revisionCau(moi)!, thuTuGhiDaLuu: input.thuTuGhi };
  });
}

// ── NỘP NGUYÊN TỬ ──
export async function nopLuot(hs: MaHocVienDaKiem, attemptId: string, parentUserId: string, input: z.infer<typeof nopLuotSchema>, now: Date = new Date(), cs: ChinhSachThi = CHINH_SACH_THI_MAC_DINH): Promise<KetQuaNopLuotDto> {
  batNeuTat();
  await gioiHan(`thi-nop:${parentUserId}`, GIOI_HAN_THI.nop, "Bạn nộp bài quá nhanh. Vui lòng thử lại sau ít phút.");
  return db.$transaction(async (tx) => {
    await khoaLuotThi(tx, attemptId);
    // SỞ HỮU trước khi khoá dòng (MOBILE-14): biết `attemptId` của nhà khác thì không được giữ khoá câu trả lời của họ dù chỉ trong một giao dịch ngắn.
    if (!(await tx.examAttempt.count({ where: { id: attemptId, studentId: hs } }))) throw khongThay();
    // Khoá câu trả lời TRƯỚC rồi mới tới lượt, theo `id` — web (`submitAttempt`) xin ĐÚNG cùng chuỗi khoá tư vấn + dòng, nên web đang sửa/nộp phải xếp hàng và bài đem so đúng là bài được chấm.
    // Khoá dòng còn giữ chân người ghi KHÔNG xin khoá tư vấn (người chấm). Khoá tư vấn xin lại lần hai trong cùng giao dịch là vô hại.
    await khoaDongLuot(tx, attemptId, hs);
    const l = await tx.examAttempt.findFirst({ where: { id: attemptId, studentId: hs }, select: CHON_LUOT_DE_CHOT });
    if (!l || !l.contentSnapshot || !l.seed || !l.deadlineAt) throw khongThay();
    const revision = revisionLuot(l.answers);
    // Nộp lần hai (mọi khoá) ⇒ đúng kết quả đã có, không chấm lại, không ghi gì — TRỪ KHI app nói nó đang nộp một bản KHÁC bản đã được chấm.
    if (l.status !== "IN_PROGRESS") {
      if (input.phienBanDe !== l.contentHash || (input.baseRevision !== undefined && input.baseRevision !== revision)) throw loiToanVen("IDEMPOTENCY_CONFLICT", { revision });
      return { trangThai: l.status === "GRADED" || l.status === "REVIEWED" ? "DA_CHAM" : "CHO_CHAM", nopLuc: (l.submittedAt ?? now).toISOString(), tre: l.submittedAt ? l.submittedAt.getTime() > l.deadlineAt.getTime() : false, trungLap: true, revision };
    }
    if (input.phienBanDe !== l.contentHash) throw new LoiApiMobile("NOI_DUNG_DA_DOI", 409, "Đề đã thay đổi. Hãy tải lại lượt làm.");
    const tre = now.getTime() > l.deadlineAt.getTime();
    if (tre && cs.nopTreSauHan === "TU_CHOI") throw new LoiApiMobile("HET_GIO", 422, "Đã hết giờ làm bài.");
    // App nói bài nó đang thấy là bản nào ⇒ khác bản trên máy chủ thì KHÔNG nộp — TRỪ KHI đã hết giờ: không bản nào khác lưu thêm được, từ chối chỉ làm lượt đứng «đang làm» mãi.
    // (Không gửi = app cũ: nộp đúng bài máy chủ đang giữ — nộp không mang nội dung nên không đè gì.)
    const khacBan = input.baseRevision !== undefined && kiemBaseRevision(input.baseRevision, revision) !== "DUOC_GHI";
    if (khacBan && !tre) throw loiToanVen("REVISION_CONFLICT", { revision });

    const kq = await chotLuotTrongTx(tx, l, { nopLuc: now, now, cs: cs.cham });
    return { trangThai: kq.daCham ? "DA_CHAM" : "CHO_CHAM", nopLuc: now.toISOString(), tre, trungLap: false, revision, ...(khacBan ? { khacBanDaThay: true as const } : {}) };
  });
}

// ── KẾT QUẢ + LỊCH SỬ ──
const TRANG_THAI = { IN_PROGRESS: "DANG_LAM", SUBMITTED: "CHO_CHAM", GRADED: "DA_CHAM", REVIEWED: "DA_CHAM" } as const;

export async function ketQuaLuot(hs: MaHocVienDaKiem, attemptId: string, laHocSinh: boolean): Promise<KetQuaLuotDto> {
  batNeuTat();
  const l = await db.examAttempt.findFirst({
    where: { id: attemptId, studentId: hs },
    select: { id: true, status: true, totalScore: true, passed: true, feedback: true, submittedAt: true, contentSnapshot: true, exam: { select: { title: true, totalPoints: true, showResultAfterSubmit: true } }, answers: { select: { examQuestionId: true, isCorrect: true, score: true, graderNote: true, answerData: true, selectedChoiceIds: true, textAnswer: true } } },
  });
  if (!l) throw khongThay();
  const trangThai = TRANG_THAI[l.status];
  const hienDiem = await duocXemDiem(laHocSinh);
  const lo = trangThai === "DA_CHAM" && l.exam.showResultAfterSubmit && hienDiem;
  let xemLai: XemLaiDto[] | null = null;
  if (lo) {
    const a = l.contentSnapshot ? docAnhChup(l.contentSnapshot) : null;
    const ids = a ? a.cau.map((q) => q.id) : l.answers.map((x) => x.examQuestionId);
    xemLai = ids.map((id) => { const h = l.answers.find((x) => x.examQuestionId === id); return { cauHoiId: id, dung: h?.isCorrect ?? null, diem: h?.score ?? null, ghiChu: h?.graderNote ?? null }; }); // KHÔNG đáp án đúng, chỉ đúng/sai + điểm + ghi chú giáo viên
  }
  return { luotId: l.id, tieuDe: l.exam.title, trangThai, diem: lo ? l.totalScore : null, tongDiem: l.exam.totalPoints, dat: lo ? l.passed : null, nhanXet: trangThai === "DA_CHAM" && l.exam.showResultAfterSubmit ? l.feedback : null, nopLuc: l.submittedAt ? l.submittedAt.toISOString() : null, xemLai, baiDaNop: trangThai === "DANG_LAM" ? null : { revision: revisionLuot(l.answers), revisionTungCau: Object.fromEntries(l.answers.flatMap((h) => { const r = revisionCau(h); return r ? [[h.examQuestionId, r]] : []; })) } };
}

export type LichSuLuotDto = { muc: { luotId: string; lanThu: number; trangThai: "DANG_LAM" | "CHO_CHAM" | "DA_CHAM"; diem: number | null; tongDiem: number; batDauLuc: string; nopLuc: string | null }[] };
export async function lichSuLuot(hs: MaHocVienDaKiem, examId: string, laHocSinh: boolean): Promise<LichSuLuotDto> {
  batNeuTat();
  const lop = await lopCuaHocVien(hs);
  if (lop.length === 0) throw khongThay();
  const dk = await dieuKienDe(hs, lop);
  const de = await db.exam.findFirst({ where: { id: examId, status: dk.status, OR: dk.OR }, select: { totalPoints: true, showResultAfterSubmit: true } });
  if (!de) throw khongThay();
  const hienDiem = await duocXemDiem(laHocSinh);
  const ds = await db.examAttempt.findMany({ where: { examId, studentId: hs }, orderBy: { attemptNo: "desc" }, take: 50, select: { id: true, attemptNo: true, status: true, totalScore: true, startedAt: true, submittedAt: true } });
  return { muc: ds.map((x) => { const t = TRANG_THAI[x.status]; return { luotId: x.id, lanThu: x.attemptNo, trangThai: t, diem: t === "DA_CHAM" && de.showResultAfterSubmit && hienDiem ? x.totalScore : null, tongDiem: de.totalPoints, batDauLuc: x.startedAt.toISOString(), nopLuc: x.submittedAt ? x.submittedAt.toISOString() : null }; }) };
}
