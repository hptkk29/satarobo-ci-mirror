/**
 * FA W5 — CỔNG tới `voHieuMatKhauKhoiTao` của W4 (chữ ký chốt: `(userId, tx?)`, userId TRƯỚC).
 * Khi PH vừa đổi mật khẩu bắt buộc, mật khẩu khởi tạo (đã gửi qua email) phải hết hiệu lực. Từ khi gộp W4 (`origin/hptkk29/ggd-fa-w4`) đây là
 * re-export của hàm THẬT: ghi nhận vé «done» trong cùng `$transaction` với đổi mật khẩu (idempotent, không ném khi không có vé). Mã gọi không đổi.
 */
export { voHieuMatKhauKhoiTao } from "@/lib/parents/mat-khau-khoi-tao";
