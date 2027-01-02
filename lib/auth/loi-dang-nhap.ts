// Chữ báo lỗi của form đăng nhập — MỘT chỗ, thuần.
//
// Trước đây mọi `result.error` đều thành "mật khẩu không đúng", nên các lỗi KHÔNG phải
// sai mật khẩu (mất cookie CSRF trong trình duyệt nhúng của Zalo/Facebook, mất mạng, trình
// duyệt chặn cookie) cũng hiện đúng câu đó — người dùng đổi mật khẩu vô ích.

import { SATA_ROBO_PHONE } from "@/lib/locations";

/** Tài khoản PH 23/12 (Đợt 1): MỘT câu cho mọi định danh — không nói định danh có tồn tại hay không; chỉ lối đi tiếp là «Quên mật khẩu?». */
export const LOI_SAI_THONG_TIN = "Số điện thoại, email hoặc mật khẩu chưa đúng. Chưa có mật khẩu thì bấm Quên mật khẩu? để đặt.";
export const LOI_PHIEN =
  "Không tạo được phiên đăng nhập. Kiểm tra NGÀY GIỜ của điện thoại có đúng không (đặt lệch ngày làm cookie hết hạn ngay), rồi tải lại trang, hoặc mở bằng Chrome/Safari (không mở trong Zalo/Facebook) và thử lại.";
export const LOI_QUA_NHIEU_LAN = "Bạn thử quá nhiều lần, vui lòng đợi 1 phút rồi thử lại";
export const LOI_MANG = "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.";

/** Mã `code` mà `authorize` báo khi bị giới hạn lượt (lớp con của CredentialsSignin, `lib/auth/qua-nhieu-lan-error.ts`). */
export const MA_QUA_NHIEU_LAN = "qua-nhieu-lan";

/** Kết quả `signIn(..., { redirect: false })` đã rút gọn phần ta đọc. */
export type KetQuaSignIn = { error?: string | null; code?: string | null } | undefined | null;

/**
 * `null` = đăng nhập chưa lỗi. `CredentialsSignin` là mã Auth.js trả khi `authorize` trả null
 * (sai thông tin, bị rate-limit, tài khoản khoá) — giữ nguyên câu cũ cho riêng mã này.
 */
export function loiTuKetQuaSignIn(r: KetQuaSignIn): string | null {
  if (!r) return LOI_PHIEN; // signIn trả undefined (không lấy được providers) = không có phiên
  if (!r.error) return null;
  if (r.code === MA_QUA_NHIEU_LAN) return LOI_QUA_NHIEU_LAN;
  return r.error === "CredentialsSignin" || r.code === "credentials" ? LOI_SAI_THONG_TIN : LOI_PHIEN;
}

// ── Đường gửi biểu mẫu KHÔNG cần JavaScript (`app/(auth)/login/_actions.ts`) ──────────
// Lỗi đi về qua `/login?loi=<mã>`: URL chỉ mang MÃ trong danh sách trắng, không bao giờ mang chữ tự do hay định danh.
export const LOI_DINH_DANG = "Kiểm tra lại số điện thoại hoặc email, và mật khẩu (tối thiểu 8 ký tự).";
export const LOI_HE_THONG = "Chưa đăng nhập được. Vui lòng thử lại sau ít phút hoặc nhắn Zalo để được hỗ trợ.";

export const LOI_NGUON_GOC = `Không xác nhận được nguồn gửi biểu mẫu, hãy mở lại trang đăng nhập rồi thử lại. Cần giúp: nhắn Zalo hoặc gọi ${SATA_ROBO_PHONE.hien}.`;

/** Đăng nhập Google (ADR 0001 §2.3): MỘT câu cho mọi nguyên nhân — không nói email đã có tài khoản hay là nhân sự. */
export const LOI_GOOGLE = "Chưa đăng nhập được bằng Google này. Ba mẹ đăng nhập bằng số điện thoại, hoặc gọi trung tâm để được hỗ trợ.";

const CHU_THEO_MA = {
  google: LOI_GOOGLE,
  "thong-tin": LOI_SAI_THONG_TIN,
  "dinh-dang": LOI_DINH_DANG,
  "he-thong": LOI_HE_THONG,
  "qua-nhieu-lan": LOI_QUA_NHIEU_LAN,
  "nguon-goc": LOI_NGUON_GOC,
} as const;

export type MaLoiDangNhap = keyof typeof CHU_THEO_MA;

/** Chữ hiển thị cho `?loi=`. Mã lạ ⇒ chuỗi rỗng. */
export function chuTheoMaLoi(ma: unknown): string {
  return typeof ma === "string" && Object.prototype.hasOwnProperty.call(CHU_THEO_MA, ma)
    ? CHU_THEO_MA[ma as MaLoiDangNhap]
    : "";
}
