/**
 * Cuốn ba mẹ đang chọn ở trang Tủ sách công khai, giữ qua lượt đăng nhập để Tủ sách trong Cổng mở đúng cuốn. Chỉ là MÃ SÁCH trong danh mục,
 * không mang gì về người đọc. THUẦN + sessionStorage.
 *
 * sessionStorage đi theo origin: TEST và máy dev một host nên Cổng đọc lại được; PROD (`satarobo.vn` → `hocvien.satarobo.vn`) khác host nên đầu
 * công khai phải đọc ra và gắn `?sach=<mã>` vào đích.
 */
import { coTrongDanhMuc, LOAI_SACH, type LoaiSach } from "./ke-sach";

export const THAM_SO_SACH = "sach";

const KHOA = "sata.tu-sach.sach.v1";
const HAN_MS = 30 * 60_000;

export type SachChon = { loai: LoaiSach; khoa: string };

/** `1`–`20` là ebook, mã 10 chữ số là sách giáo khoa. Không phải số, hoặc không có trong danh mục ⇒ `null`. */
export function docMaSach(v: unknown): SachChon | null {
  if (typeof v !== "string" || !/^\d{1,12}$/.test(v)) return null;
  const loai = LOAI_SACH.find((l) => coTrongDanhMuc(l, v));
  return loai ? { loai, khoa: v } : null;
}

/** `null` = lượt bấm này không chọn cuốn nào ⇒ bỏ mã cũ. */
export function ghiSachDaChon(khoa: string | null, bayGio = Date.now()): void {
  try {
    if (khoa === null) window.sessionStorage.removeItem(KHOA);
    else window.sessionStorage.setItem(KHOA, `${khoa}:${bayGio}`);
  } catch {
    /* máy chặn lưu: vẫn vào được Cổng, chỉ không tự mở đúng cuốn */
  }
}

/** Đọc MỘT lần rồi xoá. Quá hạn hoặc mã lạ ⇒ `null`. */
export function laySachDaChon(bayGio = Date.now()): SachChon | null {
  try {
    const v = window.sessionStorage.getItem(KHOA);
    if (v === null) return null;
    window.sessionStorage.removeItem(KHOA);
    const [khoa, luc] = v.split(":");
    const cach = bayGio - Number(luc);
    return cach >= 0 && cach <= HAN_MS ? docMaSach(khoa) : null;
  } catch {
    return null;
  }
}
