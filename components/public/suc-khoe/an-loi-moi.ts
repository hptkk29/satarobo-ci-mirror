/**
 * ẨN LỜI MỜI sau một cảnh báo của «Sức khỏe cả nhà» V2 (QA W2-05; quyết định tạm của Coordinator 30/11/2026, chờ Owner).
 *
 * Bài đang dở chỉ nằm trong tab (OD-07: không giữ dữ liệu sức khỏe trên máy khi chưa được chọn) nên mở tab mới là quên cờ đỏ, và quà /
 * nút học thử hiện lại. Cách giữ cổng mà KHÔNG giữ dữ liệu sức khỏe: ghi DUY NHẤT một thời điểm «ẩn lời mời đến …» (24 giờ).
 * Không tên, không mã người, không triệu chứng, không lý do; tên khoá trung tính. Hết hạn tự xoá; nút xoá nào làm máy KHÔNG CÒN dữ liệu
 * sức khỏe thì xoá luôn mốc (nút chỉ xoá một phần thì giữ: phần còn lại có thể đang mang cảnh báo).
 */
import { useEffect, useSyncExternalStore } from "react";
import { conBaiDangLamTrenMay, conDuLieuSucKhoeTrenMay } from "./kho-bai-do";

export const KHOA_AN_LOI_MOI = "sata.an-loi-moi.v1";
export const SO_GIO_AN = 24;
const HAN_MS = SO_GIO_AN * 3_600_000;
/** Thuộc tính trên `<html>` do `public/ggd/an-loi-moi-som.js` gắn trước khi trang vẽ (QA L7-04); CSS ẩn lời mời theo nó. */
export const THUOC_TINH_AN_SOM = "data-ggd-an-loi-moi";
export const goAnSom = (): void => document.documentElement.removeAttribute(THUOC_TINH_AN_SOM);
/** Hạn xa hơn mức hợp lệ chừng này ⇒ đồng hồ lệch hoặc bị sửa tay, không tin. */
const LECH_TOI_DA_MS = 3_600_000;

const nguoiNghe = new Set<() => void>();
const baoDoi = () => nguoiNghe.forEach((f) => f());

/** Truy cập `window.localStorage` có thể NÉM (cửa sổ riêng tư, bị chặn). */
function kho(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function conAnLoiMoi(now: number = Date.now()): boolean {
  try {
    const s = kho();
    const giaTri = s?.getItem(KHOA_AN_LOI_MOI) ?? null;
    if (!s || giaTri === null) return false;
    const den = Number(giaTri);
    if (den > now && den - now <= HAN_MS + LECH_TOI_DA_MS) return true;
    s.removeItem(KHOA_AN_LOI_MOI);
    return false;
  } catch {
    return false;
  }
}

export function datAnLoiMoi(now: number = Date.now()): void {
  try {
    kho()?.setItem(KHOA_AN_LOI_MOI, String(now + HAN_MS));
  } catch {
    return; // máy không cho ghi: cổng vẫn đóng theo dữ liệu đang có trong tab
  }
  baoDoi();
}

export function xoaAnLoiMoi(): void {
  try {
    kho()?.removeItem(KHOA_AN_LOI_MOI);
  } catch {
    return;
  }
  baoDoi();
}

/** Gọi SAU khi một nút xoá đã dọn kho: chỉ gỡ mốc khi máy không còn dữ liệu sức khỏe nào. */
export function xoaAnLoiMoiNeuHetDuLieu(): void {
  if (!conDuLieuSucKhoeTrenMay()) xoaAnLoiMoi();
}

/** Vừa xoá người CUỐI khỏi sổ: chỉ còn phải xét bài đang làm. */
export function xoaAnLoiMoiNeuHetBai(): void {
  if (!conBaiDangLamTrenMay()) xoaAnLoiMoi();
}

function dangKy(f: () => void): () => void {
  nguoiNghe.add(f);
  window.addEventListener("storage", f); // tab khác vừa đặt / xoá mốc
  document.addEventListener("visibilitychange", f); // quay lại tab để lâu: đọc lại hạn
  return () => {
    nguoiNghe.delete(f);
    window.removeEventListener("storage", f);
    document.removeEventListener("visibilitychange", f);
  };
}

/**
 * Mốc ẩn cho trang KHÔNG giữ dữ liệu sức khỏe (phiếu quà Sức khỏe). Cùng phép đọc, cùng hạn với cổng dưới đây (mốc hết hạn vẫn tự dọn như
 * cũ); không bao giờ đặt mốc. `null` = CHƯA biết (máy chủ và lượt hydrate) ⇒ nơi gọi phải coi như chưa được mời.
 */
export function useMocAnLoiMoi(): boolean | null {
  return useSyncExternalStore(dangKy, () => conAnLoiMoi(), () => null);
}

/**
 * Cổng lời mời: đóng khi dữ liệu đang có cảnh báo, HOẶC còn mốc. `canhBaoTheoBai` phải tính từ dữ liệu THẬT (không từ mốc) — nó là thứ
 * đặt mốc. `bat = false` (cờ V2 tắt) ⇒ không đọc, không ghi gì.
 */
export function useCongAnLoiMoi(canhBaoTheoBai: boolean, bat: boolean = true): boolean {
  // Máy chủ không biết gì về máy khách ⇒ `false`; trình duyệt đọc lại ngay khi hydrate.
  const conMoc = useSyncExternalStore(dangKy, () => bat && conAnLoiMoi(), () => false);
  // `conMoc` nằm trong phụ thuộc CÓ CHỦ Ý: mốc mất (bấm xoá, hết hạn) khi cảnh báo CÒN trên màn thì đặt lại ngay.
  useEffect(() => {
    if (bat && canhBaoTheoBai) datAnLoiMoi();
  }, [bat, canhBaoTheoBai, conMoc]);
  // Bàn giao từ lớp ẩn sớm: `conMoc` đúng ⇒ dấu của React đã nằm trong trang; mốc không còn ⇒ không có gì để ẩn. Lượt hydrate đầu
  // (máy chủ trả `false` mà mốc còn) thì GIỮ, để không hở khung hình nào giữa hai lớp.
  useEffect(() => {
    if (conMoc || !conAnLoiMoi()) goAnSom();
  }, [conMoc]);
  return canhBaoTheoBai || conMoc;
}
