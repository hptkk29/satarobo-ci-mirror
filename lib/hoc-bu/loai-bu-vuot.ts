// lib/hoc-bu/loai-bu-vuot.ts — PHÂN BIỆT "HỌC BÙ" VÀ "HỌC VƯỢT" (chủ dự án chốt 17/11/2026). THUẦN, không DB.
//
// Hai loại đi CHUNG một đường (dòng cần bù → case → điểm danh → sổ lượt), nên KHÔNG có bảng riêng. Cái phân biệt chúng đã nằm sẵn trong dữ liệu:
//   · học VƯỢT = dòng cần bù sinh ra khi bé vào lớp đang chạy giữa chừng, học đuổi các buổi lớp đã dạy ⇒ `MakeupNeed.sourceType = ORDER_CONVERSION`;
//   · học BÙ   = mọi dòng còn lại (vắng buổi, quản lý tạo tay, dòng di trú cũ…). Dòng `SYSTEM_MIGRATION` không rõ nguồn ⇒ coi là BÙ, KHÔNG đoán.
//
// Ở mức BUỔI (case): MỘT case ĐƯỢC chứa cả hai loại [ĐẢO 27/11/2026 — chủ dự án: "học bù + vượt chung 1 case được"; chốt 17/11 trước đó là mỗi case một loại].
// Loại của case suy từ các mục còn sống: toàn vượt ⇒ VUOT, toàn bù ⇒ BU, có cả hai ⇒ CA_HAI. Mã ghi vào `MakeupCase.sessionCategoryId` (BU / VUOT) — cột mà
// lưới phân công GV (`lib/parttime/buoi.ts`) và công dạy đọc — chỉ là `VUOT` khi TOÀN vượt; case trộn ghi `BU`.

export type LoaiBuVuot = "BU" | "VUOT";

/** Mã `SessionCategory` tương ứng (cùng mã với `lib/cham-cong/catalog.ts` và `lib/parttime/buoi.ts`). */
export const MA_PHAN_LOAI_THEO_LOAI: Record<LoaiBuVuot, string> = { BU: "BU", VUOT: "VUOT" };

export const NHAN_LOAI: Record<LoaiBuVuot, string> = { BU: "Học bù", VUOT: "Học vượt" };

/** Dòng cần bù thuộc loại nào, theo `MakeupNeed.sourceType`. Mọi giá trị khác `ORDER_CONVERSION` (kể cả lạ / thiếu) là BÙ. */
export function loaiTuNguon(sourceType: string | null | undefined): LoaiBuVuot {
  return sourceType === "ORDER_CONVERSION" ? "VUOT" : "BU";
}

/** Loại của case theo mã phân loại buổi. `null` / mã khác ⇒ BÙ (case cũ chưa gắn loại luôn là bù). */
export function loaiTuMaPhanLoai(ma: string | null | undefined): LoaiBuVuot {
  return ma === MA_PHAN_LOAI_THEO_LOAI.VUOT ? "VUOT" : "BU";
}

/** Giá trị bộ lọc từ URL: chỉ nhận đúng `bu` / `vuot`; còn lại là không lọc. */
export function docLocLoai(raw: string | undefined | null): LoaiBuVuot | undefined {
  const s = (raw ?? "").trim().toLowerCase();
  if (s === "bu") return "BU";
  if (s === "vuot") return "VUOT";
  return undefined;
}

/** Loại của MỘT CASE: một trong hai loại, hoặc có cả hai. */
export type LoaiCase = LoaiBuVuot | "CA_HAI";

export const NHAN_LOAI_CASE: Record<LoaiCase, string> = { ...NHAN_LOAI, CA_HAI: "Bù + vượt" };

/** Loại của một case từ các dòng đang còn trong nó; không còn dòng nào ⇒ `null`. */
export function loaiCuaCaseTuDong(loais: readonly LoaiBuVuot[]): LoaiCase | null {
  if (loais.length === 0) return null;
  if (loais.every((l) => l === "VUOT")) return "VUOT";
  return loais.includes("VUOT") ? "CA_HAI" : "BU";
}

/** Phân loại buổi phải ghi cho case: chỉ TOÀN vượt mới là `VUOT`; trộn / toàn bù / trống ⇒ `BU`. */
export function loaiGhiPhanLoai(loais: readonly LoaiBuVuot[]): LoaiBuVuot {
  return loaiCuaCaseTuDong(loais) === "VUOT" ? "VUOT" : "BU";
}
