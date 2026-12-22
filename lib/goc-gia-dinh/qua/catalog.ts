/** MỘT chỗ hỏi «bộ quà nào đang có gì». Lời mời, trang mở quà và trang từng món đều đọc ở đây — không hứa món chưa bật. */
import type { BoQua, MonQua, NguonQua } from "../hop-dong";
import { BO_QUA_DISC } from "./disc";
import { BO_QUA_SUC_KHOE } from "./suc-khoe";
import { BO_QUA_TU_SACH } from "./tu-sach";

export const CATALOG_QUA: Readonly<Record<NguonQua, BoQua>> = {
  disc: BO_QUA_DISC,
  "suc-khoe": BO_QUA_SUC_KHOE,
  "tu-sach": BO_QUA_TU_SACH,
};

/** Bộ quà chỉ còn các món ĐANG BẬT. `null` ⇒ chưa có món nào: KHÔNG được hiện lời mời nhận quà. */
export function boQuaDangBat(nguon: NguonQua): BoQua | null {
  const bo = CATALOG_QUA[nguon];
  const mon = bo.mon.filter((m) => m.bat);
  return mon.length > 0 ? { ...bo, mon } : null;
}

export function timMonDangBat(nguon: NguonQua, id: string): MonQua | null {
  return boQuaDangBat(nguon)?.mon.find((m) => m.id === id) ?? null;
}
