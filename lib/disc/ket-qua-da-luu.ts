/**
 * ĐỌC `DiscSubject.result` — MỘT cửa cho mọi nơi đọc (cổng phụ huynh, `/disc/xem`, PDF, thông tin sau nhận…). THUẦN.
 *
 * Từ 02/12 một người có thể ở tầng GIỚI HẠN (hàng rào «trả lời phẳng») và khi đó dòng `result` KHÔNG có điểm (`ketQuaGioiHanSchema`). Đọc bằng
 * `ketQuaNguoiSchema.safeParse` sẽ thất bại trên dòng đó và bị hiểu nhầm là «không đọc được/hỏng». Nơi đọc dùng hàm này để phân biệt:
 *  - `DAY_DU`   — có điểm (dòng cũ không có dấu loại cũng vào đây; tầng được SUY từ điểm bằng cùng hàm phân loại);
 *  - `GIOI_HAN` — báo cáo giới hạn, không điểm;
 *  - `null`     — hỏng/đã tẩy (giữ nghĩa cũ: «không đọc được»).
 */
import { ketQuaGioiHanSchema, ketQuaNguoiSchema } from "@/lib/disc/luu";
import { phanLoaiGioiHan, phanLoaiTuDiem } from "@/lib/disc/phan-loai-bao-cao";
import type { PhanLoaiBaoCao } from "@/lib/disc/tien-trinh/hop-dong";

type DayDu = ReturnType<typeof ketQuaNguoiSchema.parse>;
type GioiHan = ReturnType<typeof ketQuaGioiHanSchema.parse>;

export type KetQuaDaLuu =
  | { loai: "DAY_DU"; ketQua: DayDu; phanLoai: PhanLoaiBaoCao }
  | { loai: "GIOI_HAN"; ketQua: GioiHan; phanLoai: PhanLoaiBaoCao };

export function docKetQuaDaLuu(result: unknown): KetQuaDaLuu | null {
  const gh = ketQuaGioiHanSchema.safeParse(result);
  if (gh.success) return { loai: "GIOI_HAN", ketQua: gh.data, phanLoai: phanLoaiGioiHan() };
  const dd = ketQuaNguoiSchema.safeParse(result);
  if (dd.success) return { loai: "DAY_DU", ketQua: dd.data, phanLoai: phanLoaiTuDiem(dd.data.diem) };
  return null;
}
