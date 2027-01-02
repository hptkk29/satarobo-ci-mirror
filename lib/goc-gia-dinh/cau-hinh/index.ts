/**
 * MỘT CỬA đọc bộ quà đã áp cấu hình quản trị — dùng thay `boQuaDangBat` / `timMonDangBat` ở mọi chỗ phụ huynh nhìn thấy.
 * Chỉ chạy ở máy chủ. Phép áp là hàm thuần ở `./hinh`.
 *
 * CHỌN THEO ĐỐI TƯỢNG, cố ý không có hàm «chung»:
 *  - đang MỜI hoặc sắp CẤP MỚI (khối nhận quà, API nhận quà, trang quà của người CHƯA có thẻ) ⇒ `boQuaDeMoiVaCapMoi`;
 *  - gia đình ĐÃ NHẬN (thẻ `sr_qua` có đúng bộ này) ⇒ `boQuaChoNguoiDaNhan` / `timMonChoNguoiDaNhan`.
 * Hai hàm «đã nhận» KHÔNG tự kiểm thẻ — người gọi phải kiểm thẻ trước khi mở nội dung quà.
 *
 * Đọc cấu hình lỗi ⇒ trả catalog TRONG MÃ (`boQuaDangBat`): trang của phụ huynh không sập vì một lượt đọc DB hỏng.
 * Hệ quả cần biết: trong lúc lỗi, món / lời mời quản trị đã tắt tạm hiện lại; món mã để `bat: false` thì KHÔNG BAO GIỜ hiện.
 */
import "server-only";
import { getSetting } from "@/lib/settings/service";
import type { BoQua, MonQua, NguonQua } from "../hop-dong";
import { boQuaDangBat } from "../qua/catalog";
import { boMonTrongLuong } from "../qua/trong-luong";
import { boMonTuSachCu } from "../qua/tu-sach";
import {
  KHOA_CAU_HINH_QUA,
  apCauHinhChoNguoiDaNhan,
  apCauHinhDeMoiVaCapMoi,
  chuLoiMoiTuCauHinh,
  type CauHinhQua,
  type ChuLoiMoi,
} from "./hinh";

/** Đọc cấu hình đang lưu. NÉM khi đọc lỗi — người gọi quyết định lùi về đâu. */
export async function docCauHinhQua(): Promise<CauHinhQua> {
  return getSetting(KHOA_CAU_HINH_QUA);
}

async function docHoacNull(): Promise<CauHinhQua | null> {
  try {
    return await docCauHinhQua();
  } catch {
    console.error("[goc-gia-dinh] không đọc được cấu hình bộ quà — dùng catalog trong mã");
    return null;
  }
}

async function docVaAp(nguon: NguonQua, ap: (bo: BoQua, cauHinh: CauHinhQua) => BoQua | null): Promise<BoQua | null> {
  const goc = boQuaDangBat(nguon);
  if (!goc) return null;
  const cauHinh = await docHoacNull();
  return cauHinh ? ap(goc, cauHinh) : goc;
}

/**
 * LỜI MỜI + CẤP MỚI. `null` ⇒ không mời, không cấp (chưa món nào bật, hoặc quản trị đã tắt lời mời / mọi món).
 * Bộ trả ra mang luôn chữ lời mời quản trị đã sửa (`loiMoi`) — `KhoiNhanQua` đọc từ đó.
 */
export async function boQuaDeMoiVaCapMoi(nguon: NguonQua): Promise<BoQua | null> {
  const bo = await docVaAp(nguon, (bo, cauHinh) => {
    const moi = apCauHinhDeMoiVaCapMoi(bo, cauHinh);
    if (!moi) return null;
    const chu = chuLoiMoiTuCauHinh(cauHinh, nguon);
    return chu.tieuDe || chu.moTa || chu.nutNhan ? { ...moi, loiMoi: chu } : moi;
  });
  if (!bo) return null;
  const con = boMonTrongLuong(bo);
  return con.mon.length > 0 ? con : null;
}

/** Gia đình ĐÃ NHẬN: chỉ trừ các món bị tắt. `null` ⇒ không còn món nào để mở. */
export async function boQuaChoNguoiDaNhan(nguon: NguonQua): Promise<BoQua | null> {
  return docVaAp(nguon, apCauHinhChoNguoiDaNhan);
}

/** DANH SÁCH bày cho gia đình đã nhận (trang quà, thư, báo cáo): bỏ món đã ra khỏi luồng Tủ sách. Mở thẳng một món cũ vẫn đi qua `timMonChoNguoiDaNhan`. */
export async function boQuaBayChoNguoiDaNhan(nguon: NguonQua): Promise<BoQua | null> {
  const bo = await boQuaChoNguoiDaNhan(nguon);
  const con = bo && boMonTuSachCu(bo);
  return con?.mon.length ? con : bo;
}

export async function timMonChoNguoiDaNhan(nguon: NguonQua, id: string): Promise<MonQua | null> {
  return (await boQuaChoNguoiDaNhan(nguon))?.mon.find((m) => m.id === id) ?? null;
}

/** Chữ lời mời / nút quản trị đã sửa. Đọc lỗi hoặc chưa sửa ⇒ cả ba `null` (dùng chữ mặc định trong mã). */
export async function chuLoiMoi(nguon: NguonQua): Promise<ChuLoiMoi> {
  return chuLoiMoiTuCauHinh((await docHoacNull()) ?? {}, nguon);
}
