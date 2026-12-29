"use client";

/**
 * Kho giỏ ở trình duyệt (localStorage, khoá có phiên bản). Mọi thao tác bọc try/catch: cửa sổ riêng tư / bị chặn lưu trữ / hết dung lượng ⇒ KHÔNG văng, trả trạng thái «loi».
 * Chỉ ghi `{ loai, id, soLuong }` (xem `gio.ts`). Đổi giỏ ở tab này phát sự kiện để mọi thành phần trong cùng tab cập nhật; tab khác nhận qua sự kiện `storage`.
 */
import { useSyncExternalStore } from "react";
import { KHOA_LUU_GIO, boDong, docGio, ghiChuoiGio, themDong, type DongGioLuu, type KetQuaThem } from "./gio";

const SU_KIEN = "sata:gio-hang";
const GIO_RONG: DongGioLuu[] = [];
let bo = { raw: null as string | null, gia: GIO_RONG };

function docChuoi(): string | null {
  try {
    return window.localStorage.getItem(KHOA_LUU_GIO);
  } catch {
    return null;
  }
}

function anhChup(): DongGioLuu[] {
  const raw = docChuoi();
  if (raw !== bo.raw) bo = { raw, gia: docGio(raw) }; // cùng chuỗi ⇒ cùng tham chiếu (useSyncExternalStore cần ổn định)
  return bo.gia;
}

function theoDoi(cb: () => void) {
  window.addEventListener(SU_KIEN, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(SU_KIEN, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Giỏ hiện tại; `null` trong lúc chưa gắn vào trình duyệt (máy chủ / lần vẽ đầu) để giao diện hiện «đang tải». */
export function useGio(): DongGioLuu[] | null {
  return useSyncExternalStore(theoDoi, anhChup, () => null);
}

function ghi(dong: DongGioLuu[]): boolean {
  try {
    window.localStorage.setItem(KHOA_LUU_GIO, ghiChuoiGio(dong));
    window.dispatchEvent(new Event(SU_KIEN));
    return true;
  } catch {
    return false;
  }
}

export function themVaoGio(id: string): KetQuaThem {
  const { dong, kq } = themDong(docGio(docChuoi()), id);
  if (kq !== "ok") return kq;
  return ghi(dong) ? "ok" : "loi";
}

export function xoaKhoiGio(id: string): boolean {
  return ghi(boDong(docGio(docChuoi()), id));
}
