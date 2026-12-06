// Lỗi `authorize` báo KHI BỊ GIỚI HẠN LƯỢT — lớp con của CredentialsSignin để Auth.js vẫn coi là "đăng nhập không thành công"
// (cùng nhánh xử lý, không thành lỗi cấu hình), chỉ khác `code` để giao diện nói đúng "đợi 1 phút" thay vì "sai mật khẩu".
//
// Khoá giới hạn là IP + định danh ĐÃ NHẬP (không phụ thuộc tài khoản có tồn tại hay không), nên lỗi này không lộ gì về tài khoản.
// Chỉ import ở phía server (`lib/auth.ts`); phía client chỉ đọc chuỗi mã `MA_QUA_NHIEU_LAN`.
import { CredentialsSignin } from "next-auth";
import { MA_QUA_NHIEU_LAN } from "@/lib/auth/loi-dang-nhap";

export class QuaNhieuLanDangNhap extends CredentialsSignin {
  code = MA_QUA_NHIEU_LAN;
}
