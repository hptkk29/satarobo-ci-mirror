import type { DapAn } from "@/lib/assignments/lam-bai";

/**
 * MOBILE-17 (P0) — HỢP ĐỒNG giữa Server Action nộp bài của cổng web và màn hình (THUẦN: client import được).
 * Mọi `ma` đều nghĩa là «bản vừa gửi CHƯA được lưu / CHƯA nộp». `banDangLuu` là bản máy chủ đang giữ để màn hình cho người dùng THẤY rồi mới chọn.
 */
export type MaXungDotWeb = "REVISION_CONFLICT" | "BASE_REVISION_REQUIRED";

// ── bài tập ──
export type TepDaLuu = { id: string; name: string; url: string; size: number; mime: string };
export type BanBaiNop = { revision: string | null; chu: string; tep: TepDaLuu[]; dapAn: { questionId: string; dapAn: DapAn }[] };
export type KetQuaNopBaiWeb =
  | { ok: true; status: string; revision: string | null; tep: TepDaLuu[] }
  | { ok: false; error: string; ma?: MaXungDotWeb | "DA_CHAM"; banDangLuu?: BanBaiNop };

export const LOI_BAI_DA_DOI = "Bài này vừa được nộp hoặc sửa ở nơi khác (ứng dụng, máy khác hoặc tab khác). Bài trên màn này CHƯA được nộp.";
export const LOI_TAB_CU = "Đã có bản nộp trước đó mà trang này chưa tải về. Bài trên màn này CHƯA được nộp — hãy xem bản đang lưu rồi chọn.";

// ── lượt thi ──
export type BanCauTraLoi = { revision: string | null; selectedChoiceIds: string[]; textAnswer: string };
export type MaLoiLuuCau = MaXungDotWeb | "CHI_SUA_TREN_UNG_DUNG" | "LUOT_DA_NOP" | "HET_GIO";
export type KetQuaLuuCauWeb = { ok: true; revision: string | null } | { ok: false; error: string; ma?: MaLoiLuuCau; banDangLuu?: BanCauTraLoi };
export type KetQuaNopThiWeb =
  /** `cauKhacBanDaChot` (chỉ khi nộp SAU hạn): bài được chốt theo bản máy chủ, các câu này KHÁC bản trên màn — màn phải nói rõ và giữ nguyên chữ. */
  | { ok: true; graded: boolean; late?: boolean; message?: string; cauKhacBanDaChot?: string[] }
  | { ok: false; error: string; ma?: MaXungDotWeb | "LUOT_DA_NOP" | "CHUA_HET_GIO"; cauKhac?: { examQuestionId: string; banDangLuu: BanCauTraLoi }[] };

export const LOI_CAU_DA_DOI = "Câu này vừa được sửa ở nơi khác (ứng dụng, máy khác hoặc tab khác). Câu trả lời trên màn này CHƯA được lưu.";
export const LOI_CHI_SUA_TREN_APP = "Câu này đã được trả lời trên ứng dụng bằng dạng mà trang web không hiển thị được. Hãy xem và sửa trên ứng dụng — câu trả lời đó được giữ nguyên.";
export const LOI_CHUA_HET_GIO = "Máy chủ chưa hết giờ làm bài — bài CHƯA được nộp. Còn câu chưa lưu, hãy xử lý rồi nộp.";
export const LOI_LUOT_DA_NOP = "Bài thi này đã được nộp ở nơi khác. Phần khác biệt trên màn này KHÔNG nằm trong bài đã nộp.";
export const LOI_BAI_THI_DA_DOI = "Bài thi đã thay đổi ở nơi khác (ứng dụng, máy khác hoặc tab khác) — CHƯA nộp. Xem các câu được đánh dấu, chọn bản muốn giữ rồi bấm Nộp lại.";
