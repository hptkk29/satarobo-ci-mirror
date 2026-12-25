"use server";

import { defineAction } from "@/lib/actions/define";
import type { ActionConfig } from "@/lib/actions/factory";
import { gacCoOnline } from "@/lib/elearning-online/cong-co";
import {
  cauHinhCapQuyen, cauHinhDatAnhBia, cauHinhDatBoCuc, cauHinhDoiTrangThaiBan, cauHinhLuuCaiDat, cauHinhLuuDanhMuc, cauHinhLuuTruKhoa, cauHinhMoBanNhap, cauHinhPhatHanh,
  cauHinhSapXepKhoa, cauHinhSuaBai, cauHinhSuaChuong, cauHinhSuaKhoa, cauHinhTaoKhoa, cauHinhThemBai, cauHinhThemChuong, cauHinhThuHoiQuyen, cauHinhTienQuyet,
  cauHinhCapChungNhanTay, cauHinhChamLaiTay, cauHinhChamTay, cauHinhDocLuotDeCham, cauHinhDocCauHoiDeSua, cauHinhLuuCauHoi, cauHinhLuuDeThi, cauHinhLuuTruCauHoi, cauHinhThuHoiChungNhan,
  cauHinhLichSuGianDoan, cauHinhQuyetBoiHoan, cauHinhCapBuLoiHeThong, cauHinhChamSanPham, cauHinhDuyetMau, cauHinhLuuKhungCham, cauHinhTaoBanMoiBoCuc, cauHinhYeuCauNopLai,
  cauHinhLichSuQuyen, cauHinhTimUngVien, cauHinhKiemTraNhapCauHoi, cauHinhNhapCauHoi, cauHinhXemTruocPhatHanh, cauHinhXoaBai, cauHinhXoaChuong, cauHinhXoaDanhMuc,
} from "@/lib/elearning-online/actions";

/**
 * E-learning ONLINE — Server Actions. Tệp CỐ Ý mỏng: cấu hình nằm ở `lib/elearning-online/actions.ts` (xem lý do ở đó).
 * ⚠️ `"use server"` chỉ được export HÀM async — `defineAction` trả về hàm async nên hợp lệ; KHÔNG `export const` giá trị khác ở đây.
 */
/**
 * CỔNG CỜ Ở MÁY CHỦ (FLAG-AUDIT L6): MỌI action của khu Online đi qua `dinhNghia` = `defineAction(gacCoOnline(cfg))` — cờ `ELEARNING_ONLINE_ENABLED` OFF ⇒ NOT_FOUND, handler không chạy.
 * KHÔNG gọi `defineAction(...)` trần ở tệp này (lưới `tests/elearning/online-co-server.test.ts` đỏ). Hàm cục bộ không export nên hợp lệ với "use server".
 */
function dinhNghia<I, T>(cfg: ActionConfig<I, T>) {
  return defineAction(gacCoOnline(cfg));
}

export const taoKhoaAction = dinhNghia(cauHinhTaoKhoa);
export const suaKhoaAction = dinhNghia(cauHinhSuaKhoa);
export const datAnhBiaAction = dinhNghia(cauHinhDatAnhBia);
export const doiTrangThaiBanAction = dinhNghia(cauHinhDoiTrangThaiBan);
export const datTienQuyetAction = dinhNghia(cauHinhTienQuyet);
export const luuTruKhoaAction = dinhNghia(cauHinhLuuTruKhoa);
export const sapXepKhoaAction = dinhNghia(cauHinhSapXepKhoa);
export const luuDanhMucAction = dinhNghia(cauHinhLuuDanhMuc);
export const xoaDanhMucAction = dinhNghia(cauHinhXoaDanhMuc);

export const moBanNhapAction = dinhNghia(cauHinhMoBanNhap);
export const themChuongAction = dinhNghia(cauHinhThemChuong);
export const suaChuongAction = dinhNghia(cauHinhSuaChuong);
export const xoaChuongAction = dinhNghia(cauHinhXoaChuong);
export const themBaiAction = dinhNghia(cauHinhThemBai);
export const suaBaiAction = dinhNghia(cauHinhSuaBai);
export const xoaBaiAction = dinhNghia(cauHinhXoaBai);
export const datBoCucAction = dinhNghia(cauHinhDatBoCuc);
export const luuCaiDatAction = dinhNghia(cauHinhLuuCaiDat);

export const xemTruocPhatHanhAction = dinhNghia(cauHinhXemTruocPhatHanh);
export const phatHanhAction = dinhNghia(cauHinhPhatHanh);

export const capQuyenAction = dinhNghia(cauHinhCapQuyen);
export const thuHoiQuyenAction = dinhNghia(cauHinhThuHoiQuyen);
export const lichSuQuyenAction = dinhNghia(cauHinhLichSuQuyen);
export const timUngVienAction = dinhNghia(cauHinhTimUngVien);

export const luuCauHoiAction = dinhNghia(cauHinhLuuCauHoi);
export const docCauHoiDeSuaAction = dinhNghia(cauHinhDocCauHoiDeSua);
export const luuTruCauHoiAction = dinhNghia(cauHinhLuuTruCauHoi);
export const kiemTraNhapCauHoiAction = dinhNghia(cauHinhKiemTraNhapCauHoi);
export const nhapCauHoiAction = dinhNghia(cauHinhNhapCauHoi);
export const luuDeThiAction = dinhNghia(cauHinhLuuDeThi);
export const docLuotDeChamAction = dinhNghia(cauHinhDocLuotDeCham);
export const chamTayAction = dinhNghia(cauHinhChamTay);
export const chamLaiTayAction = dinhNghia(cauHinhChamLaiTay);
export const chamSanPhamAction = dinhNghia(cauHinhChamSanPham);
export const lichSuGianDoanAction = dinhNghia(cauHinhLichSuGianDoan);
export const quyetBoiHoanAction = dinhNghia(cauHinhQuyetBoiHoan);
export const capBuLoiHeThongAction = dinhNghia(cauHinhCapBuLoiHeThong);
export const duyetMauAction = dinhNghia(cauHinhDuyetMau);
export const taoBanMoiBoCucAction = dinhNghia(cauHinhTaoBanMoiBoCuc);
export const yeuCauNopLaiAction = dinhNghia(cauHinhYeuCauNopLai);
export const luuKhungChamAction = dinhNghia(cauHinhLuuKhungCham);
export const capChungNhanTayAction = dinhNghia(cauHinhCapChungNhanTay);
export const thuHoiChungNhanAction = dinhNghia(cauHinhThuHoiChungNhan);
