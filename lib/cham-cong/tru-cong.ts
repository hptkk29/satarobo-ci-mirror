// lib/cham-cong/tru-cong.ts — công QUẢN LÝ TRỪ khi duyệt đơn ĐI MUỘN / VỀ SỚM (chủ dự án chốt 28/11/2026). THUẦN, dùng được ở client.
//
// Lúc duyệt, quản lý BẮT BUỘC chọn: giữ nguyên công (0) hoặc trừ một bội số của 0,25. Số đã chọn nằm trên ĐƠN
// (`appliedEffect.truCong`), engine trừ mỗi lần tính lại công — KHÔNG ghi thành `overrideUnits`: đơn thường nộp trước ngày
// (chưa có dòng công để ghi đè), và huỷ đơn phải tự trả công về.

/** Bước nhỏ nhất của công — dùng cho cả ô "Trừ công" lẫn ô "Ghi đè công". */
export const BUOC_CONG = 0.25;
/** Trần một lần trừ / ghi đè (khớp trần `overrideUnits`). */
export const CONG_TOI_DA = 3;

/** Các mức trừ chọn được: 0,25 → 3. */
export const MUC_TRU_CONG: readonly number[] = Array.from({ length: CONG_TOI_DA / BUOC_CONG }, (_, i) => (i + 1) * BUOC_CONG);

/** 0 (giữ nguyên) hoặc bội số của 0,25 trong [0, 3]. */
export function laSoTruCongHopLe(x: number): boolean {
  return Number.isFinite(x) && x >= 0 && x <= CONG_TOI_DA && Number.isInteger(x / BUOC_CONG);
}

/** Đọc `appliedEffect.truCong`. Thiếu / lạ ⇒ 0: đơn duyệt TRƯỚC khi có lựa chọn này không bị trừ hồi tố. */
export function truCongTuHieuQua(appliedEffect: unknown): number {
  if (!appliedEffect || typeof appliedEffect !== "object") return 0;
  const x = (appliedEffect as { truCong?: unknown }).truCong;
  return typeof x === "number" && laSoTruCongHopLe(x) ? x : 0;
}

/** "0,25" — số công theo cách viết tiếng Việt. */
export const chuCong = (x: number) => String(x).replace(".", ",");

// ─── GV parttime: trừ TIỀN TRỰC (chủ dự án chốt 29/11/2026) ────────────────────────────────────────────────────────────────
// Công parttime tính theo phân công, không có "công ca" để trừ ⇒ quản lý nhập thẳng SỐ TIỀN lúc duyệt (`appliedEffect.truTienTruc`).
// Lương dự kiến trừ vào tiền trực của đúng ngày đó, không âm; ngày không có tiền trực thì không có gì để trừ.

export const TRU_TIEN_TOI_DA = 1_000_000;

/** 0 (không trừ) hoặc số nguyên đồng trong [0, TRU_TIEN_TOI_DA]. */
export function laSoTruTienHopLe(x: number): boolean {
  return Number.isInteger(x) && x >= 0 && x <= TRU_TIEN_TOI_DA;
}

/** Đọc `appliedEffect.truTienTruc`. Thiếu / lạ ⇒ 0. */
export function truTienTuHieuQua(appliedEffect: unknown): number {
  if (!appliedEffect || typeof appliedEffect !== "object") return 0;
  const x = (appliedEffect as { truTienTruc?: unknown }).truTienTruc;
  return typeof x === "number" && laSoTruTienHopLe(x) ? x : 0;
}
