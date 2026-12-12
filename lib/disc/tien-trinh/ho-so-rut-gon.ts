/**
 * HỒ SƠ RÚT GỌN của luồng DISC mới — THUẦN. Không họ tên, không năm sinh: chỉ VAI người làm khảo sát và BẬC HỌC của con.
 * (Luồng cũ giữ `kiemTraHoSo` ở `lib/disc/ho-so.ts`, không đổi.)
 *
 * «Người lớn quan sát và trả lời hộ» suy THUẦN theo lớp: mầm non và lớp 1–2 (tuổi chuẩn dưới 8). KHÔNG suy tuổi, không đoán năm sinh.
 */
import { BAC_HOC, type BacHoc } from "@/lib/disc/ho-so";
import { VAI_NGUOI_LAM, type VaiNguoiLam } from "./hop-dong";

export type KetQuaHoSoRutGon =
  | { ok: true; vai: VaiNguoiLam; bacHoc: BacHoc; nguoiLonQuanSatHocSinh: boolean }
  | { ok: false; loi: Array<{ truong: string; thongBao: string }> };

/**
 * Mầm non và lớp 1–2 ⇒ bộ quan sát (người lớn trả lời hộ). Cùng ngưỡng với `boDeChoThanhVien` của engine (ADR-002 phát biểu bằng lớp).
 * Lớp 3 + `duDu8 === false` (chưa đủ 8 tuổi) ⇒ cũng bộ quan sát — cùng điều kiện `chonBoDe` dùng; `duDu8` ở lớp khác bị bỏ qua.
 */
export function nguoiLonQuanSatTheoLop(bacHoc: BacHoc, duDu8?: boolean): boolean {
  return bacHoc === "MN" || Number(bacHoc) <= 2 || (bacHoc === "3" && duDu8 === false);
}

export function kiemTraHoSoRutGon(input: { vai?: unknown; bacHoc?: unknown; duDu8?: unknown }): KetQuaHoSoRutGon {
  const loi: Array<{ truong: string; thongBao: string }> = [];
  const vai = (VAI_NGUOI_LAM as readonly unknown[]).includes(input.vai) ? (input.vai as VaiNguoiLam) : null;
  const bacHoc = (BAC_HOC as readonly unknown[]).includes(input.bacHoc) ? (input.bacHoc as BacHoc) : null;
  if (!vai) loi.push({ truong: "vai", thongBao: "Anh chị chọn cách xưng hô nhé" });
  if (!bacHoc) loi.push({ truong: "bacHoc", thongBao: "Anh chị chọn lớp của con nhé" });
  if (!vai || !bacHoc) return { ok: false, loi };
  const duDu8 = typeof input.duDu8 === "boolean" ? input.duDu8 : undefined;
  return { ok: true, vai, bacHoc, nguoiLonQuanSatHocSinh: nguoiLonQuanSatTheoLop(bacHoc, duDu8) };
}
