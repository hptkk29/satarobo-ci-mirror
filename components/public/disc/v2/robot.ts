/** Ảnh Robot CHÍNH THỨC của bốn nhóm — đúng bộ ảnh trang giới thiệu DISC đang dùng (`public/pub`). Tên Robot đọc từ máy chủ (`TRUC.nhanVat`). */
import type { MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";

export const ANH_ROBOT: Readonly<Record<MaNhom, string>> = {
  D: "3d425f2a2c063a1916225676ca19f4f4",
  I: "21be53cabd4ac017cdbde87433593cfb",
  S: "2e4a9309e1a6bfcb633b68ee102428e9",
  C: "7e643cba294434d8258e05d15f9c242c",
};
/** Tệp thật trong `public/pub` (mọi ảnh Robot là .webp) — dùng cho canvas và liên kết tải. */
export const DUONG_DAN_ROBOT = (ma: MaNhom) => `/pub/${ANH_ROBOT[ma]}.webp`;
export const THU_TU_NHOM: readonly MaNhom[] = ["D", "I", "S", "C"];

/** Linh vật «Rô» dẫn đường trong lúc làm bài. */
export const ANH_RO = {
  chao: "677f6b6846ebf7628e125173d5ab78eb",
  but: "a8d293a9efc52ad97026bd2d0dc02db2",
  doc: "214f70bfc7cb9a92126b0a2e6207c48a",
  khen: "42d4d66e4311582de0d03b3122bb7b04",
} as const;
