/**
 * HỢP ĐỒNG «NGƯỜI NÀY ĐÃ CHO GÌ» của Góc gia đình (DISC · Sức khỏe · Tủ sách) — THUẦN, trình duyệt và máy chủ cùng import (P0-04, 02/12/2026).
 *
 *   GET  /api/goc-gia-dinh/phien  → {@link NguoiDung}  (luôn 200; không phiên / phiên hỏng ⇒ {@link NGUOI_DUNG_TRONG})
 *   POST /api/goc-gia-dinh/phien  {@link yeuCauNhanTheoPhienSchema} → {@link PhanHoiNhanTheoPhien}
 *        = «nhận quyền lợi» KHÔNG hỏi lại SĐT, dùng lead của phiên (cookie ký do máy chủ đặt).
 *
 * Luật cứng:
 *  - Nguồn sự thật là COOKIE KÝ ở máy chủ (`sr_disc_tt` hoặc `sr_ggd_ql` mang leadId, `sr_qua` mang danh sách bộ quà). Trình duyệt không đọc được cookie và KHÔNG
 *    được tự đoán «đã có SĐT» (không localStorage, không query string). Hỏng / hết hạn / giả ⇒ coi như CHƯA có (fail-closed), không lộ lý do.
 *  - Phản hồi KHÔNG có SĐT đầy đủ, email, họ tên, id lead — chỉ 4 số cuối để giao diện nói «số đuôi 1234». Không đưa giá trị nào vào URL/analytics.
 *  - `daCoEmail` hiện LUÔN `false`: phiên chỉ dựa vào SĐT gõ (chưa xác minh chủ số) nên không được tiết lộ lead đó có email hay không.
 *    Email nhận tài liệu vẫn do phụ huynh gõ ở khối gửi email (`/api/goc-gia-dinh/gui-tai-lieu`, KHÔNG ghi `Lead.email`).
 *  - POST chỉ mang LOẠI quyền lợi. KHÔNG SĐT, KHÔNG email, KHÔNG câu trả lời DISC / chỉ số sức khỏe / tên sách (`z.object` gỡ khoá lạ — đừng thêm `.passthrough()`).
 *  - Máy chủ chỉ NÂNG giai đoạn tới tối đa `TAI_LIEU` (không nhận tin, không tư vấn, không giao Sale, không `familyConsultConsentAt`), cộng bộ quà
 *    vào `familyGifts`, ghi vết đồng ý; KHÔNG tạo lead mới, KHÔNG đổi `Lead.source`/họ tên/email.
 *  - `sr_ggd_ql` = phiên nhận quyền lợi dùng chung do phiếu nhận quà MỌI nguồn đặt; tiến trình DISC KHÔNG nhận nó (bài DISC chỉ nối vào lead đã
 *    qua «Đồng ý và bắt đầu»). Hạn của phiên SĐT = 6 giờ (cả hai cookie). Hết hạn ⇒ `daCoSdt=false` ⇒ giao diện dùng lại phiếu SĐT hiện có (dedupe ở máy chủ, không lead trùng).
 */
import { z } from "zod";
import { NGUON_QUA, type NguonQua } from "./hop-dong";

export const DUONG_DAN_API_PHIEN = "/api/goc-gia-dinh/phien";

export type NguoiDung = {
  /** Máy này đang có phiên SĐT hợp lệ (lead còn sống) ⇒ KHÔNG hỏi lại SĐT; nhận quyền lợi bằng {@link DUONG_DAN_API_PHIEN} POST. */
  daCoSdt: boolean;
  /** Thẻ `sr_qua` còn ít nhất một bộ quà. Chi tiết bộ nào ở {@link NguoiDung.boQuaDaNhan}. */
  daNhanQuyenLoi: boolean;
  /** Các bộ quà máy này mở lại được (thẻ ký + tính năng bật + còn món, cùng phép `qua-da-nhan`). Chỉ mã bộ — không dữ liệu cá nhân. */
  boQuaDaNhan: NguonQua[];
  /** CHỈ 4 số cuối SĐT của phiên (khi `daCoSdt`), ngược lại null. */
  soCuoi4: string | null;
  /** Hiện luôn false (xem luật ở đầu tệp). Giữ trường để hợp đồng không đổi khi có email ĐÃ XÁC MINH. */
  daCoEmail: boolean;
};

export const NGUOI_DUNG_TRONG: Readonly<NguoiDung> = Object.freeze({ daCoSdt: false, daNhanQuyenLoi: false, boQuaDaNhan: [], soCuoi4: null, daCoEmail: false });

// ── Nhận quyền lợi theo phiên ───────────────────────────────────────────────

/**
 * Văn bản in NGAY cạnh nút «Nhận …» khi đã có phiên (giao diện dùng đúng chuỗi này). Đổi chữ ⇒ PHẢI đổi phiên bản. Máy chủ tự ghi phiên bản + hash.
 */
export const PHIEN_BAN_NHAN_THEO_PHIEN = "ggd-nhan-theo-phien-2026-12-02b";
export const VAN_BAN_NHAN_THEO_PHIEN = {
  xuLy: "Sata Robo dùng số điện thoại ba mẹ đã để lại để ghi nhận bộ quà này cho gia đình.",
} as const;

export const yeuCauNhanTheoPhienSchema = z.object({
  /** Bộ quyền lợi muốn nhận = công cụ đang đứng (disc · suc-khoe · tu-sach). */
  loai: z.enum(NGUON_QUA),
});
export type YeuCauNhanTheoPhien = z.input<typeof yeuCauNhanTheoPhienSchema>;

export type MaLoiNhanTheoPhien =
  /** Không có phiên SĐT hợp lệ (hết hạn / chưa từng / lead không còn) ⇒ giao diện hiện phiếu SĐT hiện có. KHÔNG phải lỗi hệ thống. */
  | "CHUA_CO_PHIEN"
  /** Quá tần suất. */
  | "QUA_NHIEU_LAN"
  /** Dữ liệu gửi lên sai. */
  | "DU_LIEU_SAI"
  /** Hệ thống chưa ghi được — KHÔNG báo «đã nhận». */
  | "CHUA_GHI_DUOC";

export type PhanHoiNhanTheoPhien =
  | { ok: true; /** Trang mở bộ quà vừa nhận. */ duongDanQua: string }
  | { ok: false; ma: MaLoiNhanTheoPhien; thongBao: string; thuLaiDuoc: boolean };
