import { chamCau, kiemTraTraLoi, tongKetLuot, traLoiSchema, CHINH_SACH_MAC_DINH, type ChinhSachCham, type KetQuaCham, type KetQuaTuDong, type LyDoChoChamMay, type TongKet, type TraLoi } from "./cham";
import { chuanHoaCau, DANG_CHAM_TAY, type CauHoiGoc, type MaDang } from "./chuan-hoa";

/**
 * MOBILE-25 (chỉ thị Owner 30/11 mục 4) — ENGINE CHẤM LƯỢT THI DUY NHẤT của máy chủ. Web, ứng dụng và tác vụ chốt hết giờ đều đi qua đây;
 * KHÔNG có luật nào hỏi «bấm nộp từ kênh nào». THUẦN (không DB).
 *
 * Nguyên tắc (chỉ thị Owner 30/11, mục C):
 *  · Chấm theo BẢN ĐỀ CỦA LƯỢT (ghim lúc bắt đầu). Đề sửa sau đó không cộng, không trừ, không đổi trạng thái.
 *  · Máy chỉ cho 0 khi XÁC NHẬN được câu bỏ trống hoặc sai. Không xác định được ⇒ `cho_cham` THEO TỪNG CÂU (`isCorrect`/`score` để TRỐNG,
 *    câu khác vẫn có điểm; lượt đứng `SUBMITTED`, tổng và đạt/chưa đạt chỉ chốt khi mọi câu có điểm).
 *  · MOBILE-32 (chỉ thị Owner 01/12 mục 4): (a) chữ chỉ khác vị trí dấu / ký tự vô hình ⇒ chờ, không 0 (`soChu`); (b) câu CẤU TRÚC bỏ trống ⇒ LUÔN chờ:
 *    máy chủ không lưu việc «ứng dụng đã hiện ô của RIÊNG câu này» (không có cột), và bằng chứng tính cho CẢ lượt cũng không đủ (nộp ở web, bản app không vẽ dạng đó).
 *    Chỉ bốn dạng mọi giao diện đều trả lời được thì bỏ trống = 0.
 *  · Quyết định chỉ dựa trên thứ ĐANG LƯU, nên cùng một lượt thì web, ứng dụng và tác vụ hết giờ ra y hệt nhau.
 */

export type LyDoChoCham =
  /** Dạng vốn chấm tay (tự luận, nộp video). */
  | "CHAM_TAY"
  /** Đề không chấm máy được: dạng ngoài 13 dạng (`CODE`), thiếu đáp án, `meta` sai hình. */
  | "DE_KHONG_CHAM_MAY_DUOC"
  /** Câu cấu trúc (13 dạng trừ bốn dạng đơn giản) không có câu trả lời: máy chủ không có bằng chứng RIÊNG CHO CÂU NÀY là học viên đã thấy ô để trả lời. */
  | "BO_TRONG_CHUA_XAC_NHAN"
  /** Có nội dung nhưng không đọc được thành câu trả lời của dạng này (chữ gõ vào câu cấu trúc, tích hai ô ở câu một đáp án, id lạ…). */
  | "KHONG_DOC_DUOC"
  /** Chữ gần đúng (chỉ khác vị trí dấu / ký tự vô hình) hoặc câu nhập số thiếu đơn vị — xem `LyDoChoChamMay`. */
  | LyDoChoChamMay;

export type KetQuaChamHopNhat = KetQuaTuDong | { trangThai: "cho_cham"; lyDo: LyDoChoCham };

/** Ba cột nội dung của một dòng `ExamAnswer`. */
export type HangTraLoi = { answerData: unknown; selectedChoiceIds: readonly string[]; textAnswer: string | null };

/** Dạng mà MỌI giao diện làm bài đều trả lời được — ở các dạng này «không có câu trả lời» luôn là học viên bỏ trống. */
export const DANG_AI_CUNG_TRA_LOI_DUOC: ReadonlySet<MaDang> = new Set<MaDang>(["chon_mot", "chon_nhieu", "dung_sai", "ngan"]);

/** Dòng do lúc CHẤM tạo cho câu bỏ trống (chỉ có điểm) không phải «đã trả lời». */
export const coNoiDungTraLoi = (h: HangTraLoi): boolean => (h.answerData !== null && h.answerData !== undefined) || h.selectedChoiceIds.length > 0 || !!h.textAnswer;

/** Câu trả lời đã lưu → dạng của hợp đồng. Ưu tiên `answerData`; dòng chỉ có hai cột cũ thì dựng lại cho 3 nhóm dạng đơn giản. `null` = không đọc được. */
export function traLoiTuHang(cau: CauHoiGoc, h: HangTraLoi): TraLoi | null {
  if (h.answerData) {
    const p = traLoiSchema.safeParse(h.answerData);
    return p.success ? p.data : null;
  }
  const c = chuanHoaCau(cau);
  if (!c.ok) return null;
  // Câu chọn-một phải có ĐÚNG một lựa chọn — lấy riêng ô đầu là lặng lẽ bỏ phần còn lại.
  if ((c.cau.dang === "chon_mot" || c.cau.dang === "dung_sai") && h.selectedChoiceIds.length === 1) return { dang: c.cau.dang, luaChonId: h.selectedChoiceIds[0] } as TraLoi;
  if (c.cau.dang === "chon_nhieu" && h.selectedChoiceIds.length) return { dang: "chon_nhieu", luaChonIds: [...h.selectedChoiceIds] };
  if ((c.cau.dang === "ngan" || c.cau.dang === "tu_luan") && h.textAnswer) return { dang: c.cau.dang, vanBan: h.textAnswer };
  return null;
}

const choCham = (lyDo: LyDoChoCham): KetQuaChamHopNhat => ({ trangThai: "cho_cham", lyDo });
/** `chamCau` có thể tự chuyển `cho_cham` (chữ gần đúng, thiếu đơn vị): giữ lý do của nó. */
const tuKetQuaCham = (k: KetQuaCham): KetQuaChamHopNhat => (k.trangThai === "cho_cham" ? choCham(k.lyDo ?? "CHAM_TAY") : k);

/** Chấm MỘT câu theo MỘT bản đề. */
export function chamCauHopNhat(goc: CauHoiGoc, hang: HangTraLoi | null | undefined, hat: string, cs: ChinhSachCham = CHINH_SACH_MAC_DINH): KetQuaChamHopNhat {
  const c = chuanHoaCau(goc);
  if (!c.ok) return choCham("DE_KHONG_CHAM_MAY_DUOC");
  if (DANG_CHAM_TAY.has(c.cau.dang)) return choCham("CHAM_TAY");
  if (!hang || !coNoiDungTraLoi(hang)) {
    // Chỉ bốn dạng mà giao diện nào cũng có ô trả lời mới tính 0. Câu cấu trúc: không có bằng chứng RIÊNG cho câu này ⇒ chờ (mọi kênh, mọi đường chốt).
    if (!DANG_AI_CUNG_TRA_LOI_DUOC.has(c.cau.dang)) return choCham("BO_TRONG_CHUA_XAC_NHAN");
    return tuKetQuaCham(chamCau(c.cau, null, hat, cs));
  }
  const tl = traLoiTuHang(goc, hang);
  if (!tl || tl.dang !== c.cau.dang || !kiemTraTraLoi(c.cau, tl, hat).ok) return choCham("KHONG_DOC_DUOC");
  return tuKetQuaCham(chamCau(c.cau, tl, hat, cs));
}

export type KetQuaCauCuaLuot = { cauHoiId: string; kq: KetQuaChamHopNhat };
export type KetQuaChamLuot = { cau: KetQuaCauCuaLuot[]; tong: TongKet };

/** Chấm CẢ lượt theo bản đề của lượt (`de`). Mỗi câu chỉ nhìn dòng của CHÍNH câu đó. */
export function chamLuotThi(y: { de: readonly CauHoiGoc[]; traLoi: ReadonlyMap<string, HangTraLoi>; hat: string; cs?: ChinhSachCham }): KetQuaChamLuot {
  const cau = y.de.map((goc): KetQuaCauCuaLuot => ({ cauHoiId: goc.id, kq: chamCauHopNhat(goc, y.traLoi.get(goc.id), y.hat, y.cs) }));
  return { cau, tong: tongKetLuot(cau.map((x) => x.kq)) };
}

/** Điểm đã ghi của một câu trong lượt ĐÃ NỘP. */
export type DiemDaGhi = { isCorrect: boolean | null; score: number | null; graderNote: string | null };

/**
 * Câu của lượt đã nộp còn CHỜ giáo viên chấm hay không — đọc từ dữ liệu ĐANG LƯU (không chấm lại).
 * `score = 0` kèm `isCorrect = null` và không ghi chú: lượt nộp web trước bản này ghi như vậy cho câu chờ chấm.
 * Không có dòng: dạng ai cũng trả lời được ⇒ là bỏ trống (0 điểm như luật cũ); dạng khác ⇒ còn chờ.
 */
export function laCauConCho(goc: CauHoiGoc, hang: DiemDaGhi | null | undefined): boolean {
  if (hang) return hang.isCorrect === null && (hang.score === null || hang.score === 0) && !hang.graderNote;
  const c = chuanHoaCau(goc);
  return !c.ok || !DANG_AI_CUNG_TRA_LOI_DUOC.has(c.cau.dang);
}

/** Làm tròn tổng điểm — một chỗ (cộng số thực: 0.7 + 0.1 = 0.7999999999999999 làm rớt ngưỡng đạt 0.8). */
export const lamTronDiem = (x: number): number => Math.round(x * 100) / 100;
