import "server-only";
import type { TaiKhoanEmail } from "@/lib/email/mau-goc-gia-dinh";
import { isPhTuDangKyEnabled } from "@/lib/flags";
import { canonicalPhone } from "@/lib/phone";
import { chuanEmail, type TkTim } from "./cap-tai-khoan-gia-dinh";
import { timTheoSdt } from "./cap-tai-khoan-gia-dinh-prisma";

/**
 * FA2 W1 — CHỌN biến thể khối «Cổng học viên» cho thư KẾT QUẢ DISC / Sức khỏe / Tủ sách (W2/W3 gọi hàm này; không tự chọn).
 *
 * KHÔNG BAO GIỜ trả `moi`: thư kết quả không cấp tài khoản và không mang mật khẩu. Mật khẩu khởi tạo chỉ có ở thư thứ hai của luồng
 * `/goc-gia-dinh/tao-tai-khoan` (sau khi chủ hộp thư bấm xác nhận) — Owner/Coordinator 03/12.
 *   · `da-co`  ⇐ cờ V2 bật ∧ có tài khoản khớp SĐT (mọi dạng, kể cả xoá mềm — như luồng xin cấp) ∧ `User.email` = `emailDich` (không phân biệt hoa/thường)
 *               ∧ `emailVerified` ≠ NULL. Thư tới đúng email ĐÃ XÁC MINH của chính tài khoản đó ⇒ chỉ hướng dẫn đăng nhập/quên mật khẩu, không mật khẩu.
 *   · `khong`  ⇐ mọi trường hợp khác — không có tài khoản, email khác email đã xác minh, SĐT/email rỗng hay sai, cờ tắt, LỖI tra cứu (fail-closed).
 */
export type TaiKhoanEmailKhongMoi = Exclude<TaiKhoanEmail, { loai: "moi" }>;

export type ChonTaiKhoanEmailDeps = {
  coBat: () => boolean;
  timTheoSdt: (phone: string) => Promise<TkTim | null>;
};

/** Lõi THUẦN (deps tiêm) — có test. */
export async function chonTaiKhoanEmailVoi(p: { sdtRaw: unknown; emailDich: unknown }, deps: ChonTaiKhoanEmailDeps): Promise<TaiKhoanEmailKhongMoi> {
  if (!deps.coBat()) return { loai: "khong" };
  const phone = canonicalPhone(typeof p.sdtRaw === "string" ? p.sdtRaw : "");
  const email = chuanEmail(p.emailDich);
  if (!phone || !email) return { loai: "khong" };
  try {
    const tk = await deps.timTheoSdt(phone);
    if (tk && tk.emailDaXacMinh && tk.emailChuan === email) return { loai: "da-co" };
  } catch {
    // không xác định được ⇒ không nhắc tài khoản (thà thiếu một khối còn hơn gửi sai đích)
  }
  return { loai: "khong" };
}

export function chonTaiKhoanEmail(p: { sdtRaw: unknown; emailDich: unknown }): Promise<TaiKhoanEmailKhongMoi> {
  return chonTaiKhoanEmailVoi(p, { coBat: isPhTuDangKyEnabled, timTheoSdt });
}
