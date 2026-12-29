/**
 * HỢP ĐỒNG của `POST /api/goc-gia-dinh/gui-tai-lieu` — THUẦN (trình duyệt và máy chủ cùng import).
 *
 * Luật cứng:
 *  - body CHỈ có loại tài liệu + email (+ một cờ «không có cảnh báo»). KHÔNG có SĐT (máy chủ không tin SĐT từ trình duyệt; quyền gửi lấy từ thẻ `sr_qua`),
 *    không kết quả/số đo ĐÃ TÍNH. Từ FA2 W2 có thêm `ketQua` = ĐẦU VÀO của lượt (xem trường). L5-B T1: trình duyệt CHỈ gửi `ketQua` khi PH đã đăng nhập ∧ có email đã xác minh ∧ CHỦ ĐỘNG bấm
 *    nút «Gửi kết quả của bé» (kèm `dongYGuiKetQua: true`); máy chủ vẫn không tin trình duyệt — thiếu cờ đồng ý hoặc không đủ điều kiện ⇒ BỎ QUA, không xử lý (`z.object` gỡ khoá lạ — đừng thêm `.passthrough()`);
 *  - `khongCoCanhBao` chỉ có thể làm thư CỞI hơn (thêm một lời nhắn tới các bộ quà khác); thiếu / `false` / sai kiểu ⇒ bản AN TOÀN, không quảng bá;
 *  - phản hồi nói đúng điều đã xảy ra: `da-gui` CHỈ khi nhà cung cấp thư đã nhận thư. Không có trạng thái «đã xếp hàng» — luồng này gửi đồng bộ, không qua hàng đợi.
 */
import { z } from "zod";

export const LOAI_TAI_LIEU = ["suc-khoe", "tu-sach"] as const;
export type LoaiTaiLieu = (typeof LOAI_TAI_LIEU)[number];

export const DUONG_DAN_API_GUI_TAI_LIEU = "/api/goc-gia-dinh/gui-tai-lieu";

/** Chuẩn hoá MỘT chỗ: bỏ khoảng trắng hai đầu, chữ thường. Client và server dùng chung để khoá tần suất không lệch. */
export const chuanEmail = (v: string): string => v.trim().toLowerCase();

export const yeuCauGuiTaiLieuSchema = z.object({
  loai: z.enum(LOAI_TAI_LIEU),
  email: z
    .string()
    .max(254)
    .transform(chuanEmail)
    .pipe(z.string().email()),
  khongCoCanhBao: z.boolean().optional(),
  /**
   * CHỈ làm thư AN TOÀN HƠN: Sức khỏe + `true` ⇒ biến thể E02 «thông tin an toàn» (không quà, không mời, không liên kết bộ quà). Thắng `khongCoCanhBao`.
   * Giao diện hiện chưa gửi trường này (khối gửi email ẩn khi có cảnh báo); máy chủ vẫn nhận để người gọi nào biết chắc có cảnh báo nghiêm trọng thì nói được.
   */
  canhBaoNghiemTrong: z.boolean().optional(),
  /**
   * FA2 W2 (Coordinator 03/12): ĐẦU VÀO của lượt (Sức khỏe: công cụ · tháng tuổi · giới · đáp án; Tủ sách: bậc học) để thư HIỂN THỊ KẾT QUẢ THẬT.
   * Kiểu `unknown` ở đây; máy chủ kiểm chặt bằng Zod ở `./ket-qua.ts` (file này được client import nên KHÔNG kéo động cơ vào bundle). CHỈ được dùng khi phiên PH + email đã xác minh;
   * ngược lại bị BỎ QUA (thư liên kết như cũ, phản hồi y hệt). Không lưu, không log.
   */
  ketQua: z.unknown().optional(),
  /**
   * L5-B T1: câu ĐỒNG Ý của PH ngay tại nút «Gửi kết quả của bé». Có `ketQua` mà thiếu cờ này (hoặc khác `true`) ⇒ máy chủ BỎ QUA `ketQua` (không xử lý, không lưu, không log) và gửi thư liên kết như cũ.
   */
  dongYGuiKetQua: z.boolean().optional(),
});
export type YeuCauGuiTaiLieu = z.input<typeof yeuCauGuiTaiLieuSchema>;

export type MaLoiGuiTaiLieu =
  /** Email sai dạng — người dùng sửa email. */
  | "EMAIL_KHONG_HOP_LE"
  /** Máy này chưa nhận bộ quà này (chưa có thẻ) — phải nhận quà ở phiếu trước. */
  | "CHUA_NHAN_QUA"
  /** Quá tần suất — chờ rồi thử lại. */
  | "QUA_NHIEU_LAN"
  /** Lượt gửi cho đúng địa chỉ + bộ này đang chạy hoặc vừa xong (bấm đúp) — KHÔNG phải thành công, cũng không gửi thêm thư. */
  | "DANG_GUI"
  /** Dịch vụ thư / cấu hình chưa gửi được — kết quả và tài liệu không mất, gửi lại sau. */
  | "CHUA_GUI_DUOC"
  /** Dữ liệu gửi lên chưa đúng. */
  | "DU_LIEU_SAI";

export type PhanHoiGuiTaiLieu =
  /** `loaiThu` CHỈ có khi lượt có yêu cầu kết quả (`ketQua` + `dongYGuiKetQua`): `ket-qua` = thư kết quả thật; `lien-ket` = KHÔNG gửi kết quả (không đủ điều kiện), chỉ gửi thư liên kết. Khách luôn nhận `lien-ket`. */
  | { ok: true; trangThai: "da-gui"; loaiThu?: "ket-qua" | "lien-ket" }
  | { ok: false; ma: MaLoiGuiTaiLieu; thongBao: string; /** Nút «Gửi lại» có ích không. */ thuLaiDuoc: boolean };
