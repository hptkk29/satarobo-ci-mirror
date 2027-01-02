/**
 * Món «bắt đầu từ đây» của mỗi bộ (Figma 227:223846, 227:224255). Tệp THUẦN: cả server component lẫn trình duyệt cùng đọc.
 * Quản trị tắt được từng món ⇒ không còn món đã định thì lấy món ĐẦU còn lại, không bao giờ trỏ vào món đã gỡ.
 */
import type { BoQua, MonQua, NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { KICH_XEM_TRUOC, MON_CO_ANH_XEM_TRUOC, duongDanAnhXemTruoc } from "@/lib/goc-gia-dinh/xem-truoc";

const MON_BAT_DAU: Readonly<Partial<Record<NguonQua, string>>> = { disc: "ho-so-robot", "suc-khoe": "lich-30-ngay" };

export function monBatDau(boQua: BoQua): MonQua | undefined {
  return boQua.mon.find((m) => m.id === MON_BAT_DAU[boQua.nguon]) ?? boQua.mon[0];
}

/** Món bắt đầu đứng đầu, các món còn lại giữ thứ tự danh mục. */
export function xepMonBatDauTruoc(boQua: BoQua): MonQua[] {
  const dau = monBatDau(boQua);
  return dau ? [dau, ...boQua.mon.filter((m) => m !== dau)] : [];
}

export type AnhNho = { src: string; rong: number; cao: number };

/** Ảnh xem trước TĨNH (chụp từ chính món) nếu món có; không có ⇒ `null`, nơi gọi dùng bìa chữ. Không dựng nội dung quà. */
export function anhNhoCuaMon(nguon: NguonQua, id: string): AnhNho | null {
  return MON_CO_ANH_XEM_TRUOC[nguon].includes(id) ? { src: duongDanAnhXemTruoc(nguon, id), rong: KICH_XEM_TRUOC.rong, cao: KICH_XEM_TRUOC.cao } : null;
}
