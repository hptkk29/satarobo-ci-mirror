import { coNoiDungTraLoi } from "@/lib/lms/cham-bai/cham-luot";
import { cungNoiDung, dauNoiDung, kiemBaseRevision, nhuTapHop } from "@/lib/toan-ven/noi-dung";

/**
 * MOBILE-11 (P0) — TOÀN VẸN BÀI NỘP lớp offline (bài tập + lượt thi). HÀM THUẦN: mọi quyết định «đây là gửi lại, bản khác, hay ghi đè bản cũ» nằm ở đây
 * để lưới chạy được trong `test:unit`. Dịch vụ (`dich-vu/hoc-tap-nop.ts`, `dich-vu/bai-thi-luot.ts`) chỉ đọc DB, gọi hàm này, rồi ghi.
 *
 * `revision` SUY TỪ NỘI DUNG ĐANG LƯU (không thêm cột): web ghi đè mà không để lại số phiên bản nào thì revision vẫn đổi theo nội dung.
 * Cột do máy chủ sinh/chấm (id dòng tệp, giờ nộp, điểm, đúng/sai, ghi chú giáo viên) KHÔNG tham gia.
 */

export type MaToanVen = "IDEMPOTENCY_CONFLICT" | "REVISION_CONFLICT" | "BASE_REVISION_REQUIRED";

// ───────────────────────── BÀI TẬP ─────────────────────────

export type TepDangLuu = { uploadId: string | null; storageKey: string | null; fileUrl: string; fileName: string; mimeType: string | null; fileSize: number | null };
export type BaiDangLuu = { status: string; textAnswer: string | null; files: readonly TepDangLuu[]; answers: readonly { questionId: string; answer: unknown }[] };

/** `null` = chưa có gì được nộp (chưa có dòng, hoặc dòng `NOT_SUBMITTED` do giao bài tạo sẵn). Gồm cả câu trả lời từng câu của WEB: web đổi chúng cũng là đổi bài. */
export function revisionBaiNop(b: BaiDangLuu | null): string | null {
  if (!b || b.status === "NOT_SUBMITTED") return null;
  const tep = nhuTapHop(b.files.map((f) => ({ dinhDanh: f.uploadId ?? f.storageKey ?? f.fileUrl, ten: f.fileName, loai: f.mimeType, co: f.fileSize })));
  const cau = nhuTapHop(b.answers.map((a) => ({ cau: a.questionId, traLoi: a.answer })));
  return `r1-${dauNoiDung({ chu: b.textAnswer ?? "", tep, cau })}`;
}

/** Một phần tử của `AssignmentSubmissionVersion.filesJson`. `uploadId` + `guiKem` có từ MOBILE-11; dòng ghi trước đó không có hai khoá này. */
export type TepPhienBan = { fileId: string; tenTep: string; loaiMime: string | null; kichThuoc: number | null; uploadId?: string | null; guiKem?: boolean };

export type SoYeuCauNopBai = {
  /** Chữ app gửi lần này, đã `trim()`. */
  vanBanGui: string;
  /** `tepIds` app gửi lần này (rỗng = không gửi = «giữ tập tệp đang có»). */
  tepIdsGui: readonly string[];
  allowText: boolean;
  phienBan: { textAnswer: string | null; filesJson: unknown };
  /** Chỉ dùng cho phiên bản CŨ: tra `fileId → uploadId` từ dòng tệp còn tồn tại. */
  uploadIdTheoFileId: ReadonlyMap<string, string | null>;
};

const docTepPhienBan = (x: unknown): TepPhienBan[] => (Array.isArray(x) ? (x as TepPhienBan[]) : []);
const cungTapChuoi = (a: readonly string[], b: readonly string[]) => cungNoiDung(nhuTapHop([...new Set(a)]), nhuTapHop([...new Set(b)]));

/**
 * Yêu cầu CÙNG `khoaGuiLai` có đúng là yêu cầu đã tạo ra phiên bản này không? Chỉ so thứ APP GỬI (chữ + tập vé tệp), theo đúng phép chuẩn hoá lúc ghi.
 * Phiên bản rỗng tệp ⇒ lần gốc chắc chắn không gửi `tepIds` (gửi thì tập sau cùng không rỗng). Phiên bản CŨ không nói được lần gốc có gửi tệp hay không:
 * lần này không gửi ⇒ không đòi hỏi gì về tệp; có gửi mà không tra được ⇒ coi là KHÁC (đóng).
 */
export function cungYeuCauNopBai(y: SoYeuCauNopBai): boolean {
  const chuLuu = y.phienBan.textAnswer ?? "";
  // `allowText:false` thì máy chủ bỏ chữ lúc ghi ⇒ so theo đúng luật đó; bài vừa bị tắt nhận chữ SAU lần gốc thì chữ gửi lại vẫn khớp bản đã lưu.
  if (!(y.vanBanGui === chuLuu || (!y.allowText && chuLuu === ""))) return false;
  const tep = docTepPhienBan(y.phienBan.filesJson);
  const gui = [...new Set(y.tepIdsGui)];
  if (tep.length === 0) return gui.length === 0;
  if (tep.every((t) => typeof t.guiKem === "boolean" && t.uploadId !== undefined)) {
    const gocGuiKem = tep.some((t) => t.guiKem === true);
    if (!gocGuiKem) return gui.length === 0;
    return gui.length > 0 && cungTapChuoi(gui, tep.map((t) => t.uploadId ?? t.fileId));
  }
  if (gui.length === 0) return true;
  const tra = tep.map((t) => y.uploadIdTheoFileId.get(t.fileId) ?? null);
  return tra.every((x): x is string => x !== null) && cungTapChuoi(gui, tra as string[]);
}

// ───────────────────────── LƯỢT THI ─────────────────────────

/** Câu trả lời ở dạng CHUẨN để so: danh sách mang nghĩa tập hợp (chọn nhiều, tệp, cặp ghép, phân loại, điểm chạm) được sắp; thứ tự có nghĩa (sắp xếp, ô trống, khối lệnh) giữ nguyên. */
export function traLoiChuan(tl: unknown): unknown {
  if (!tl || typeof tl !== "object") return tl ?? null;
  const o = tl as Record<string, unknown>;
  const tap = ({ chon_nhieu: "luaChonIds", nop_san_pham: "tepIds", ghep_cap: "cap", phan_loai: "gan", chon_tren_hinh: "diem" } as Record<string, string>)[String(o.dang)];
  return tap && Array.isArray(o[tap]) ? { ...o, [tap]: nhuTapHop(o[tap] as unknown[]) } : o;
}

/** Hai cột «dạng cũ» mà web đọc/ghi — cùng phép dựng lúc lưu từ app. */
export function cotSongCuaTraLoi(tl: { dang: string; luaChonId?: string; luaChonIds?: string[]; vanBan?: string }): { selectedChoiceIds: string[]; textAnswer: string | null } {
  return {
    selectedChoiceIds: tl.dang === "chon_mot" || tl.dang === "dung_sai" ? [tl.luaChonId!] : tl.dang === "chon_nhieu" ? tl.luaChonIds! : [],
    textAnswer: tl.dang === "ngan" || tl.dang === "tu_luan" ? tl.vanBan!.trim() || null : null,
  };
}

export type HangCauTraLoi = { answerData: unknown; selectedChoiceIds: readonly string[]; textAnswer: string | null };

/** Dòng do lúc CHẤM tạo cho câu bỏ trống (chỉ có điểm) không phải «đã trả lời». */
export const coCauTraLoi = (h: HangCauTraLoi): boolean => coNoiDungTraLoi(h);

const noiDungHang = (h: HangCauTraLoi) => ({ cauTruc: traLoiChuan(h.answerData ?? null), chon: nhuTapHop(h.selectedChoiceIds), chu: h.textAnswer ?? null });

/** Revision của MỘT câu: băm CẢ ba cột nội dung — web chỉ ghi hai cột dạng cũ (để nguyên `answerData`), nên chỉ băm `answerData` là không thấy web sửa. */
export const revisionCau = (h: HangCauTraLoi | null | undefined): string | null => (h && coCauTraLoi(h) ? `a1-${dauNoiDung(noiDungHang(h))}` : null);

/** Revision của CẢ BÀI (mọi câu đã trả lời). Bài chưa trả lời câu nào vẫn có revision (của tập rỗng) để app gửi được khi nộp. */
export const revisionLuot = (ds: readonly (HangCauTraLoi & { examQuestionId: string })[]): string =>
  `t1-${dauNoiDung(nhuTapHop(ds.filter(coCauTraLoi).map((h) => ({ cau: h.examQuestionId, ...noiDungHang(h) }))))}`;

export type QuyetDinhLuuCau =
  | { loai: "GHI" }
  /** Nội dung y hệt, chỉ số thứ tự mới hơn: ghi lại số để bản đến muộn hơn bị nhận ra. */
  | { loai: "CHI_GHI_SO" }
  | { loai: "BO_QUA" }
  | { loai: "TU_CHOI"; ma: MaToanVen };

export function quyetDinhLuuCau(y: {
  cu: (HangCauTraLoi & { answerSeq: number }) | null;
  traLoi: Parameters<typeof cotSongCuaTraLoi>[0];
  thuTuGhi: number;
  baseRevision: string | null | undefined;
}): QuyetDinhLuuCau {
  const { cu, thuTuGhi } = y;
  const moi: HangCauTraLoi = { answerData: y.traLoi, ...cotSongCuaTraLoi(y.traLoi) };
  if (cu && coCauTraLoi(cu) && cungNoiDung(noiDungHang(cu), noiDungHang(moi))) return thuTuGhi > cu.answerSeq ? { loai: "CHI_GHI_SO" } : { loai: "BO_QUA" };
  if (cu && thuTuGhi === cu.answerSeq && cu.answerSeq > 0) {
    // Cùng số thứ tự. Bản lưu KHÔNG còn phần cấu trúc (web ghi — MOBILE-17: app lúc nào cũng ghi `answerData`), hoặc phần cấu trúc app từng gửi vẫn y nguyên mà bản lưu lại khác (dòng web ghi trước MOBILE-17)
    // ⇒ KÊNH KHÁC (web) đã sửa; ngược lại là app dùng lại số cho câu trả lời khác.
    const kenhKhacSua = cu.answerData === null || cu.answerData === undefined || cungNoiDung(traLoiChuan(cu.answerData), traLoiChuan(y.traLoi));
    return { loai: "TU_CHOI", ma: kenhKhacSua ? "REVISION_CONFLICT" : "IDEMPOTENCY_CONFLICT" };
  }
  // Số cũ hơn mà nội dung khác: KHÔNG ghi đè, và cũng không được trả «200 đã bỏ qua» — app sẽ tưởng bản này đã lưu.
  if (cu && thuTuGhi < cu.answerSeq) return { loai: "TU_CHOI", ma: "REVISION_CONFLICT" };
  const r = kiemBaseRevision(y.baseRevision, revisionCau(cu));
  return r === "DUOC_GHI" ? { loai: "GHI" } : { loai: "TU_CHOI", ma: r === "THIEU_BASE" ? "BASE_REVISION_REQUIRED" : "REVISION_CONFLICT" };
}

// ───────────────────────── WEB ↔ ỨNG DỤNG (MOBILE-17) ─────────────────────────

/** Dạng mà trang web làm bài vừa hiển thị vừa ghi lại được trọn vẹn bằng hai cột dạng cũ. */
const DANG_WEB_SUA_DUOC: ReadonlySet<string> = new Set(["chon_mot", "chon_nhieu", "dung_sai", "ngan", "tu_luan"]);

/** Câu ĐANG LƯU có phần cấu trúc mà web không hiển thị được ⇒ web không được ghi đè (người dùng web chưa hề thấy nội dung đó). */
export const chiSuaTrenUngDung = (answerData: unknown): boolean => answerData !== null && answerData !== undefined && !DANG_WEB_SUA_DUOC.has(String((answerData as { dang?: unknown }).dang));

/** Câu trả lời web gửi có TRÙNG hai cột đang lưu không (lựa chọn so như tập hợp; chữ đã chuẩn hoá cùng phép lúc ghi). */
export const cungCauWeb = (cu: HangCauTraLoi | null | undefined, moi: { selectedChoiceIds: readonly string[]; textAnswer: string | null }): boolean =>
  cungNoiDung({ chon: nhuTapHop(cu?.selectedChoiceIds ?? []), chu: cu?.textAnswer || null }, { chon: nhuTapHop(moi.selectedChoiceIds), chu: moi.textAnswer || null });

/** Revision TỪNG câu đã trả lời — thứ màn web giữ làm «bản đã thấy» khi nộp. */
export const revisionTungCau = (ds: readonly (HangCauTraLoi & { examQuestionId: string })[]): Record<string, string> =>
  Object.fromEntries(ds.flatMap((h) => { const r = revisionCau(h); return r ? [[h.examQuestionId, r]] : []; }));

/** Các câu mà bản người dùng đã thấy KHÁC bản đang lưu (kể cả câu chỉ có ở một bên). */
export const cauKhacBanDaThay = (daThay: Readonly<Record<string, string>>, dangLuu: Readonly<Record<string, string>>): string[] =>
  [...new Set([...Object.keys(daThay), ...Object.keys(dangLuu)])].filter((k) => (daThay[k] ?? null) !== (dangLuu[k] ?? null)).sort();

// ───────────────────────── VÉ TẢI LÊN ─────────────────────────

export const veKhaiKhac = (ve: { fileName: string; declaredMime: string; declaredSize: number }, khai: { tenTep: string; loaiMime: string; kichThuoc: number }): boolean =>
  ve.fileName !== khai.tenTep || ve.declaredMime !== khai.loaiMime || ve.declaredSize !== khai.kichThuoc;
