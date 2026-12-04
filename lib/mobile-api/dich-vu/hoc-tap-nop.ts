import { randomUUID } from "node:crypto";
import { z } from "zod";

import { db } from "@/lib/db";
import { assignmentWindow, formatVnShort } from "@/lib/lms/assignment-window";
import { mucBaiTapBaiThiDangHien } from "@/lib/portal/muc-tam-an";
import { GHI_DANH_DANG_HOC } from "@/lib/portal/trang-thai-ghi-danh";
import { rateLimit } from "@/lib/rate-limit";
import { PORTAL_SUBMISSION_MAX_FILES } from "@/lib/validators/portal-submission";

import type { Prisma } from "@prisma/client";

import { kiemBaseRevision } from "@/lib/toan-ven/noi-dung";
import { docBaiNop, khoaBaiNopCuaHocVien, type BaiNopDb } from "@/lib/lms/ban-nop-db";

import type { MaHocVienDaKiem } from "../so-huu";
import { cungYeuCauNopBai, revisionBaiNop, type TepPhienBan } from "../toan-ven-bai-nop";
import { loiToanVen } from "../toan-ven-loi";
import { LoiApiMobile } from "../xac-thuc/dich-vu";

/**
 * NỘP BÀI TẬP cho app (B-LMS2): `POST /students/:id/learning/assignments/:aid/submissions`. DÙNG LẠI luật của web (`submitAssignment`, `bai-tap/actions.ts`): cửa nộp qua `assignmentWindow`
 * (mở · nộp trễ · đóng), bài đã CHẤM không nộp lại, học viên phải đang ghi danh lớp của bài, bài yêu cầu video phải có video. KHÁC web ở các chỗ có chủ đích:
 *  · IDEMPOTENT theo `khoaGuiLai`: cùng khoá + cùng (chữ, tập vé tệp) ⇒ kết quả cũ; cùng khoá mà nội dung KHÁC ⇒ 409 `IDEMPOTENCY_CONFLICT` (MOBILE-11). Khoá khác mà nội dung
 *    giống bản hiện hành ⇒ coi là gửi trùng, không thêm phiên bản;
 *  · CHỐNG GHI ĐÈ (MOBILE-11): đã có bài đang lưu thì muốn đổi phải gửi `baseRevision` = `revision` đã thấy (thiếu ⇒ 409 `BASE_REVISION_REQUIRED`, cũ ⇒ 409 `REVISION_CONFLICT`).
 *    `revision` suy từ NỘI DUNG đang lưu (web ghi đè không để lại phiên bản vẫn đổi revision). So và ghi cùng giao dịch: khoá tư vấn (giữa các máy dùng app) + khoá DÒNG (với web, vốn không xin khoá tư vấn);
 *  · LỊCH SỬ PHIÊN BẢN (`AssignmentSubmissionVersion`): mỗi lần nộp/nộp lại ghi MỘT dòng bất biến — gồm cả ẢNH CHỤP TẬP TỆP (`filesJson`);
 *  · TỆP đi qua VÉ TẢI LÊN đã XÁC MINH (`tepIds` = id vé, xem tai-len.ts): đúng học viên + đúng bài + trạng thái UPLOADED; gắn xong ⇒ ATTACHED, tệp nằm KHO RIÊNG
 *    (`AssignmentSubmissionFile.storageKey`; `fileUrl` là đường dẫn có phân quyền, không phải URL kho).
 *  · QUY TẮC TẬP TỆP KHI NỘP LẠI (chốt ở đây, có test [NOP-DB-07/12]): CÓ `tepIds` ⇒ THAY toàn bộ tập tệp (như web); KHÔNG có `tepIds` ⇒ GIỮ NGUYÊN tập tệp hiện có (nộp lại chỉ sửa chữ).
 * KHÔNG BAO GIỜ cộng SataCoin / thưởng gì khi nộp bài. Điểm/trạng thái chấm do máy chủ; app không gửi. Trong giao dịch CHỈ dùng `tx`; mọi lượt của CÙNG (bài, học viên) xếp hàng bằng khoá tư vấn.
 */
export const nopBaiTapSchema = z.strictObject({
  khoaGuiLai: z.string().min(8, "Thiếu khoá gửi lại.").max(64),
  vanBan: z.string().max(20000, "Bài làm quá dài.").optional(),
  tepIds: z.array(z.string().min(1).max(64)).max(PORTAL_SUBMISSION_MAX_FILES).optional(),
  /** MOBILE-11: `revision` của bản đang lưu mà app đã thấy. `null` = app tin là chưa nộp gì; KHÔNG gửi = app bản cũ (chỉ được nộp lần đầu). */
  baseRevision: z.string().min(1).max(64).nullable().optional(),
});
export type NopBaiTapInput = z.infer<typeof nopBaiTapSchema>;

/** Trần gửi: 30 lượt / 10 phút theo phụ huynh (nộp + nộp lại; gồm cả gửi lại cùng khoá). */
export const GIOI_HAN_NOP_BAI = { max: 30, windowMs: 10 * 60_000 } as const;

/** `phienBan`/`nopLuc`/`trangThaiNop` là của lượt nộp được trả lời; `revision` LUÔN là của bản ĐANG LƯU lúc này; `laBanHienTai:false` ⇒ nội dung của `phienBan` đã bị bản khác thay. */
export type KetQuaNopBaiDto = { trangThaiNop: "DA_NOP" | "NOP_TRE"; nopLuc: string; trungLap: boolean; phienBan: number; revision: string | null; laBanHienTai: boolean };

const khongThay = () => new LoiApiMobile("NOT_FOUND", 404, "Không tìm thấy dữ liệu.");
const TRANG_THAI = { SUBMITTED: "DA_NOP", LATE: "NOP_TRE" } as const;
const tepKhongHopLe = (m: string) => new LoiApiMobile("TEP_KHONG_HOP_LE", 422, m);
const laVideo = (mime: string | null | undefined) => (mime ?? "").toLowerCase().startsWith("video/");
const cungTap = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every((x) => b.has(x));

type TepMoTa = { fileId: string; uploadId: string | null; tenTep: string; loaiMime: string | null; kichThuoc: number | null };

/** Nội dung của một phiên bản (chữ + tập dòng tệp) có đúng là thứ đang lưu không. */
function laNoiDungDangLuu(cu: BaiNopDb, pb: { textAnswer: string | null; filesJson: unknown }): boolean {
  if (cu.status === "NOT_SUBMITTED" || (cu.textAnswer ?? "") !== (pb.textAnswer ?? "")) return false;
  const tep = Array.isArray(pb.filesJson) ? (pb.filesJson as TepPhienBan[]) : [];
  return cungTap(new Set(tep.map((t) => t.fileId)), new Set(cu.files.map((f) => f.id)));
}

/** Quyền với MỘT bài tập (dùng chung cho nộp và đọc trạng thái): bài người học thấy được + học viên đang ghi danh đúng lớp. Mọi lý do «không thấy» ⇒ cùng một 404. */
async function baiTapCuaHocVien(tx: Prisma.TransactionClient, assignmentId: string, hs: string) {
  const a = await tx.assignment.findUnique({
    where: { id: assignmentId },
    select: { id: true, classId: true, status: true, dueAt: true, lateUntil: true, allowText: true, allowFile: true, requireVideo: true },
  });
  if (!a || (a.status !== "PUBLISHED" && a.status !== "CLOSED")) throw khongThay();
  const ghiDanh = await tx.enrollment.findFirst({ where: { studentId: hs, classId: a.classId, status: { in: [...GHI_DANH_DANG_HOC] }, deletedAt: null }, select: { id: true } });
  if (!ghiDanh) throw khongThay();
  return a;
}

export async function nopBaiTap(hs: MaHocVienDaKiem, assignmentId: string, parentUserId: string, input: NopBaiTapInput, now: Date = new Date()): Promise<KetQuaNopBaiDto> {
  if (!mucBaiTapBaiThiDangHien()) throw khongThay();
  const rl = await rateLimit({ key: `lms-nop:${parentUserId}`, max: GIOI_HAN_NOP_BAI.max, windowMs: GIOI_HAN_NOP_BAI.windowMs });
  if (!rl.success) throw new LoiApiMobile("RATE_LIMITED", 429, "Bạn nộp bài quá nhanh. Vui lòng thử lại sau ít phút.", Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000)));

  return db.$transaction(async (tx) => {
    // KHOÁ (tư vấn + dòng) trước khi đọc: web nộp (cùng khoá) và người chấm (khoá dòng) phải xếp hàng, nên bản đem so ở dưới đúng là bản sẽ bị ghi đè.
    await khoaBaiNopCuaHocVien(tx, assignmentId, hs);

    // 1) Quyền: bài có thật, người học thấy được (không nháp/lưu trữ), học viên đang ghi danh đúng lớp của bài.
    const a = await baiTapCuaHocVien(tx, assignmentId, hs);
    const cu = await docBaiNop(tx, assignmentId, hs);
    const revisionCu = revisionBaiNop(cu);
    const tepIdsGui = [...new Set(input.tepIds ?? [])];

    // 2) GỬI LẠI CÙNG KHOÁ: đúng nội dung cũ ⇒ đúng kết quả cũ (kể cả khi cửa nộp đã đóng sau lượt đầu); nội dung KHÁC ⇒ từ chối, không bao giờ «thành công» với bản cũ.
    if (cu) {
      const lanTruoc = await tx.assignmentSubmissionVersion.findUnique({ where: { submissionId_idempotencyKey: { submissionId: cu.id, idempotencyKey: input.khoaGuiLai } }, select: { versionNo: true, status: true, submittedAt: true, textAnswer: true, filesJson: true } });
      if (lanTruoc) {
        const uploadIdTheoFileId = new Map(cu.files.map((f) => [f.id, f.uploadId]));
        if (!cungYeuCauNopBai({ vanBanGui: (input.vanBan ?? "").trim(), tepIdsGui, allowText: a.allowText, phienBan: lanTruoc, uploadIdTheoFileId })) {
          throw loiToanVen("IDEMPOTENCY_CONFLICT", { revision: revisionCu, phienBan: lanTruoc.versionNo });
        }
        return { trangThaiNop: TRANG_THAI[lanTruoc.status as "SUBMITTED" | "LATE"] ?? "DA_NOP", nopLuc: lanTruoc.submittedAt.toISOString(), trungLap: true, phienBan: lanTruoc.versionNo, revision: revisionCu, laBanHienTai: laNoiDungDangLuu(cu, lanTruoc) };
      }
    }

    // 3) Luật nghiệp vụ của web.
    const cua = assignmentWindow(a, now);
    if (!cua.acceptsSubmission) {
      throw new LoiApiMobile("DA_DONG", 422, cua.until ? `Bài tập đã đóng — hết hạn nộp lúc ${formatVnShort(cua.until)}. Liên hệ giáo viên nếu cần nộp bù.` : "Bài tập đã đóng — liên hệ giáo viên nếu cần nộp bù.");
    }
    if (cu?.status === "GRADED") throw new LoiApiMobile("DA_CHAM", 409, "Bài đã được chấm — không thể nộp lại.");

    const tepIdsMoi = tepIdsGui;
    const coTepMoi = tepIdsMoi.length > 0;
    if (coTepMoi && !a.allowFile) throw tepKhongHopLe("Bài này không nhận tệp đính kèm.");
    const tepHienCo: TepMoTa[] = (cu?.files ?? []).map((f) => ({ fileId: f.id, uploadId: f.uploadId, tenTep: f.fileName, loaiMime: f.mimeType, kichThuoc: f.fileSize }));

    // Vé tệp: đúng học viên + đúng bài + ĐÃ XÁC MINH (UPLOADED), hoặc đã gắn đúng bài nộp này (nộp lại giữ tệp).
    let tapSauCung: TepMoTa[] = tepHienCo;
    let veMoi: { id: string; storageKey: string; fileName: string; declaredMime: string; actualSize: number | null; declaredSize: number }[] = [];
    if (coTepMoi) {
      const ve = await tx.mobileUpload.findMany({ where: { id: { in: tepIdsMoi }, studentId: hs, purpose: "ASSIGNMENT_SUBMISSION", assignmentId, status: { in: ["UPLOADED", "ATTACHED"] } } });
      // MOBILE-17: vé không dùng được mà app đang dựa trên bản CŨ (web/máy khác vừa đổi tập tệp) ⇒ đó là XUNG ĐỘT: app phải đọc lại bản đang lưu, đừng hiểu là «tệp hỏng».
      const veKhongDung = (m: string) => (revisionCu !== null && kiemBaseRevision(input.baseRevision, revisionCu) === "BASE_CU" ? loiToanVen("REVISION_CONFLICT", { revision: revisionCu }) : tepKhongHopLe(m));
      if (ve.length !== tepIdsMoi.length) throw veKhongDung("Có tệp chưa tải lên/chưa xác minh hoặc không thuộc bài này.");
      const dangGan = new Set(tepHienCo.map((f) => f.uploadId).filter((x): x is string => !!x));
      if (ve.some((v) => v.status === "ATTACHED" && !dangGan.has(v.id))) throw veKhongDung("Tệp này đã được gỡ khỏi bài — hãy tải lại tệp đó.");
      veMoi = ve.filter((v) => v.status === "UPLOADED");
      tapSauCung = tepIdsMoi.map((id) => {
        const v = ve.find((x) => x.id === id)!;
        const giu = tepHienCo.find((f) => f.uploadId === id);
        return { fileId: giu?.fileId ?? randomUUID(), uploadId: id, tenTep: v.fileName, loaiMime: v.declaredMime, kichThuoc: v.actualSize ?? v.declaredSize };
      });
    }
    if (tapSauCung.length > PORTAL_SUBMISSION_MAX_FILES) throw tepKhongHopLe(`Tối đa ${PORTAL_SUBMISSION_MAX_FILES} tệp.`);
    const vanBan = a.allowText ? (input.vanBan ?? "").trim() : "";
    if (a.requireVideo && !tapSauCung.some((f) => laVideo(f.loaiMime))) throw new LoiApiMobile("TEP_CHUA_HO_TRO", 422, "Bài này yêu cầu nộp video — hãy tải video lên trước khi nộp.");
    if (!a.allowText && tapSauCung.length === 0) throw new LoiApiMobile("TEP_CHUA_HO_TRO", 422, "Bài này chỉ nhận tệp đính kèm — hãy tải tệp lên trước khi nộp.");
    // MOBILE-17: có tệp hợp lệ nhưng CÒN gửi chữ vào bài không nhận chữ ⇒ TỪ CHỐI. Trước đây máy chủ bỏ chữ rồi vẫn trả «đã nộp».
    if (!a.allowText && (input.vanBan ?? "").trim() !== "") throw new LoiApiMobile("VALIDATION", 400, "Bài này không nhận nội dung chữ — chưa nộp. Hãy bỏ phần chữ rồi nộp lại.");
    if (vanBan.length === 0 && tapSauCung.length === 0) throw new LoiApiMobile("VALIDATION", 400, "Vui lòng nhập nội dung bài làm hoặc đính kèm tệp.");

    // 4) Cùng CHỮ và cùng TẬP TỆP với bản hiện hành (khoá khác) ⇒ không thêm phiên bản (trùng lặp lành tính).
    const tapCu = new Set(tepHienCo.map((f) => f.uploadId ?? f.fileId));
    const tapMoi = new Set(tapSauCung.map((f) => f.uploadId ?? f.fileId));
    if (cu && (cu.textAnswer ?? "") === vanBan && (cu.status === "SUBMITTED" || cu.status === "LATE") && cu.submittedAt && cungTap(tapCu, tapMoi)) {
      const ver = await tx.assignmentSubmissionVersion.aggregate({ where: { submissionId: cu.id }, _max: { versionNo: true } });
      return { trangThaiNop: TRANG_THAI[cu.status], nopLuc: cu.submittedAt.toISOString(), trungLap: true, phienBan: ver._max.versionNo ?? 0, revision: revisionCu, laBanHienTai: true };
    }

    // Từ đây là GHI: đè lên bài đang lưu thì phải chứng minh đã thấy đúng bản đó. Cổng đứng TRƯỚC phép ghi đầu tiên.
    const duocGhi = kiemBaseRevision(input.baseRevision, revisionCu);
    if (duocGhi !== "DUOC_GHI") throw loiToanVen(duocGhi === "THIEU_BASE" ? "BASE_REVISION_REQUIRED" : "REVISION_CONFLICT", { revision: revisionCu });

    // 5) Ghi: bản hiện hành (cột cũ) + tập tệp + MỘT dòng lịch sử. Nộp trong cửa gia hạn vẫn là LATE (đối chiếu hạn gốc).
    const trangThai = cua.countsAsLate ? ("LATE" as const) : ("SUBMITTED" as const);
    const dau = tapSauCung[0];
    const duongTai = (fileId: string) => `/api/lms/submission-file/${fileId}`;
    const chung = { textAnswer: vanBan || null, submittedAt: now, status: trangThai };
    const cotTepDau = dau ? { fileUrl: duongTai(dau.fileId), fileName: dau.tenTep, mimeType: dau.loaiMime } : {};
    // Chưa có dòng ⇒ `create`, KHÔNG `upsert`: web vừa tạo dòng (chưa commit lúc ta đọc) thì đụng khoá duy nhất và ta lùi, thay vì đè lên bài web vừa nộp.
    const sub = cu
      ? await tx.assignmentSubmission.update({ where: { id: cu.id }, data: { ...chung, ...(coTepMoi ? cotTepDau : {}) }, select: { id: true } })
      : await tx.assignmentSubmission.create({ data: { assignmentId, studentId: hs, ...chung, ...cotTepDau }, select: { id: true } }).catch((e: unknown) => {
          if ((e as { code?: string } | null)?.code === "P2002") throw loiToanVen("REVISION_CONFLICT", { lyDo: "VUA_CO_BAN_NOP_KHAC" });
          throw e;
        });
    if (coTepMoi) {
      // THAY tập tệp: gỡ các dòng cũ rồi tạo lại (giữ nguyên id cho tệp được giữ lại) — đối tượng trong kho KHÔNG bị xoá (lịch sử + lưu giữ).
      await tx.assignmentSubmissionFile.deleteMany({ where: { submissionId: sub.id } });
      const kho = await tx.mobileUpload.findMany({ where: { id: { in: tepIdsMoi } }, select: { id: true, storageKey: true } });
      await tx.assignmentSubmissionFile.createMany({
        data: tapSauCung.map((f) => ({ id: f.fileId, submissionId: sub.id, fileUrl: duongTai(f.fileId), fileName: f.tenTep, fileSize: f.kichThuoc, mimeType: f.loaiMime, storageKey: kho.find((k) => k.id === f.uploadId)?.storageKey ?? null, uploadId: f.uploadId })),
      });
      if (veMoi.length > 0) await tx.mobileUpload.updateMany({ where: { id: { in: veMoi.map((v) => v.id) }, status: "UPLOADED" }, data: { status: "ATTACHED", attachedAt: now } });
    }
    const max = await tx.assignmentSubmissionVersion.aggregate({ where: { submissionId: sub.id }, _max: { versionNo: true } });
    const versionNo = (max._max.versionNo ?? 0) + 1;
    await tx.assignmentSubmissionVersion.create({
      data: {
        submissionId: sub.id, versionNo, textAnswer: vanBan || null, status: trangThai, submittedAt: now, idempotencyKey: input.khoaGuiLai, source: "MOBILE",
        // `uploadId` + `guiKem` (MOBILE-11) để lượt gửi lại cùng khoá được đối chiếu ĐÚNG tập vé tệp app đã gửi, kể cả sau khi dòng tệp bị thay.
        filesJson: tapSauCung.map((f) => ({ fileId: f.fileId, tenTep: f.tenTep, loaiMime: f.loaiMime, kichThuoc: f.kichThuoc, uploadId: f.uploadId, guiKem: coTepMoi })),
      },
    });
    return { trangThaiNop: TRANG_THAI[trangThai], nopLuc: now.toISOString(), trungLap: false, phienBan: versionNo, revision: revisionBaiNop(await docBaiNop(tx, assignmentId, hs)), laBanHienTai: true };
  });
}

// ───────────────────────── ĐỌC TRẠNG THÁI (MOBILE-11) ─────────────────────────
export const trangThaiBaiNopQuerySchema = z.strictObject({ khoaGuiLai: z.string().min(8).max(64).optional() });

export type TrangThaiBaiNopDto = {
  trangThai: "CHUA_NOP" | "DA_NOP" | "NOP_TRE" | "DA_CHAM";
  nopLuc: string | null;
  /** Gửi lại đúng giá trị này làm `baseRevision` khi muốn sửa. `null` ⇔ chưa nộp gì. */
  revision: string | null;
  /** BẢN ĐANG LƯU (kể cả do web nộp). `tepId` = id vé tải lên; `null` = tệp không đi qua app. */
  noiDung: { vanBan: string; tep: { fileId: string; tepId: string | null; tenTep: string; loaiMime: string | null; kichThuoc: number | null }[] } | null;
  /** Chỉ khi hỏi kèm `?khoaGuiLai=`. `daGhiNhan` = khoá này đã tạo một phiên bản; `laBanHienTai` = nội dung phiên bản đó vẫn đang là bản lưu. */
  khoa: { daGhiNhan: boolean; phienBan: number | null; laBanHienTai: boolean } | null;
};

/**
 * `GET …/assignments/:aid/submissions[?khoaGuiLai=]` — app hỏi lại sau timeout/mất phản hồi TRƯỚC khi gửi lại. CHỈ ĐỌC. Một khoá chỉ được ghi nhận khi nó tạo ra phiên bản:
 * lượt được trả `trungLap` vì nội dung giống bản đang lưu KHÔNG ghi khoá ⇒ app so `noiDung`, đừng chỉ nhìn `daGhiNhan`.
 */
export async function trangThaiBaiNop(hs: MaHocVienDaKiem, assignmentId: string, khoaGuiLai?: string): Promise<TrangThaiBaiNopDto> {
  if (!mucBaiTapBaiThiDangHien()) throw khongThay();
  return db.$transaction(
    async (tx) => {
      await baiTapCuaHocVien(tx, assignmentId, hs);
      const cu = await docBaiNop(tx, assignmentId, hs);
      const revision = revisionBaiNop(cu);
      const ver = cu && khoaGuiLai ? await tx.assignmentSubmissionVersion.findUnique({ where: { submissionId_idempotencyKey: { submissionId: cu.id, idempotencyKey: khoaGuiLai } }, select: { versionNo: true, textAnswer: true, filesJson: true } }) : null;
      const khoa = khoaGuiLai ? { daGhiNhan: !!ver, phienBan: ver?.versionNo ?? null, laBanHienTai: !!ver && !!cu && laNoiDungDangLuu(cu, ver) } : null;
      if (!cu || revision === null) return { trangThai: "CHUA_NOP", nopLuc: null, revision: null, noiDung: null, khoa };
      return {
        trangThai: cu.status === "GRADED" ? "DA_CHAM" : cu.status === "LATE" ? "NOP_TRE" : "DA_NOP",
        nopLuc: cu.submittedAt?.toISOString() ?? null,
        revision,
        noiDung: { vanBan: cu.textAnswer ?? "", tep: cu.files.map((f) => ({ fileId: f.id, tepId: f.uploadId, tenTep: f.fileName, loaiMime: f.mimeType, kichThuoc: f.fileSize })) },
        khoa,
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
