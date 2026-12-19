/**
 * FA2 W1 — lời THÔNG BÁO của luồng «tạo tài khoản gia đình», tách riêng để form CLIENT dùng được (không kéo `node:crypto` của lõi vào bundle trình duyệt).
 * Lõi `cap-tai-khoan-gia-dinh.ts` re-export các hằng này — một nguồn chữ duy nhất.
 */

/** Lời CHUNG cho MỌI nhánh phụ thuộc đích (đã gửi / không gửi / đã có tài khoản / quá trần theo đích / gửi hỏng). */
export const TB_DA_NHAN_YEU_CAU =
  "Nếu thông tin hợp lệ, chúng tôi đã gửi email cho bạn. Hãy kiểm tra hộp thư (kể cả thư rác). Không nhận được thư? Nếu số điện thoại này đã được dùng, hãy chọn «Quên mật khẩu» và nhập số điện thoại của bạn.";
export const TB_CHUA_THE_GUI = "Chưa thể gửi email lúc này. Vui lòng thử lại sau.";

/** Đường dẫn công khai dùng trong form/trang (không đổi theo môi trường). */
export const DUONG_TAO_TAI_KHOAN_GIA_DINH = "/goc-gia-dinh/tao-tai-khoan";
export const DUONG_DANG_NHAP = "/login";
export const DUONG_QUEN_MAT_KHAU = "/quen-mat-khau";
export const DUONG_KHO_QUA = "/portal/qua-tang";
