/**
 * LUẬT THUẦN cho script QA chỉ-TEST `scripts/fa/qa-doc-ma-otp.ts` (FA2 W6, 03/12/2026).
 *
 * VẤN ĐỀ: trên TEST, ZNS luôn `SIMULATED` (REL-14) — mã OTP xác minh SĐT không tới tay ai, và `OtpRequest.codeHash` là HMAC một chiều nên người kiểm thử
 * không hoàn tất được `/portal/xac-minh-sdt` ⇒ tài khoản QA mãi `phoneVerifiedAt = NULL` ⇒ cổng «SĐT đã xác minh» của đồng bộ CRM (W6b) không bao giờ qua.
 *
 * CÁCH HỢP LỆ (không đổi hành vi OTP sản phẩm, không giả mạo bằng chứng): người kiểm thử bấm «Gửi mã xác minh» THẬT trên `/portal/xac-minh-sdt` (đường
 * `requestOtp` thật ⇒ có `OtpRequest` + `OtpDeliveryLog` ZALO/SENT do chính provider mô phỏng ghi), rồi NGƯỜI VẬN HÀNH chạy script này: script CHỈ ĐỌC DB, dò ngược mã 6 số
 * từ `codeHash` bằng CHÍNH khoá ký của máy chủ (900 000 khả năng — vài giây) và ghi mã RA TỆP. Người kiểm thử nhập mã vào ô của màn hình ⇒ `verifyAndConsumeOtp` +
 * `maDaGuiQuaZaloToiSo` + `ghiXacMinh` chạy đúng đường thật. Script KHÔNG tạo `OtpRequest`/`OtpDeliveryLog`, KHÔNG đặt `phoneVerifiedAt`, KHÔNG đụng `lib/otp/**`.
 *
 * Chặn (fail-closed): dãy SĐT QA 0900000400–0900000499 · gốc + môi trường + tên DB (dùng lại `chotGocQa`/`chotEnvQa`/`chotMoiTruong`) · tài khoản PARENT do luồng gia đình cấp
 * (có dấu FA) · chưa xác minh · yêu cầu mới nhất còn hạn/còn lượt · ĐÃ có lượt gửi ZALO/SENT tới đúng số (nếu không, chính màn hình cũng sẽ từ chối mã). Mã CHỈ ra TỆP.
 */
import { createHmac } from "node:crypto";
import { canonicalPhone } from "@/lib/phone";

export { chotEnvQa, chotGocQa, laSdtQaFa } from "./qa-cap-tai-khoan";

/** Mục đích OTP của `/portal/xac-minh-sdt` (`xac-minh-sdt-prisma.ts`: `purpose: "CHANGE_CONTACT"`). */
export const MUC_DICH_OTP_XAC_MINH_SDT = "CHANGE_CONTACT" as const;

/**
 * Dò mã 6 số (100000–999999) sinh ra `codeHash` = HMAC-SHA256(secret, mã) dạng hex — CÙNG công thức `hashCode` ở `lib/otp/service.ts`.
 * Không tìm thấy ⇒ null (khoá ký của máy chạy script KHÁC khoá của máy chủ TEST, hoặc hàng này không phải mã do `genCode` sinh).
 */
export function timMaTuHash(codeHash: string, secret: string): string | null {
  if (typeof codeHash !== "string" || !/^[0-9a-f]{64}$/.test(codeHash) || secret.length < 32) return null;
  for (let n = 100_000; n <= 999_999; n += 1) {
    const ma = String(n);
    if (createHmac("sha256", secret).update(ma).digest("hex") === codeHash) return ma;
  }
  return null;
}

export type TkDocMa = {
  role: string;
  coDauFa: boolean;
  isActive: boolean;
  accountStatus: string;
  deletedAt: Date | null;
  phone: string | null;
  phoneVerifiedAt: Date | null;
};
export type OtpDocMa = { expiresAt: Date; attempts: number; maxAttempts: number; soLuotGuiZaloSent: number };

export type KeHoachDocMa = { ok: true } | { ok: false; thongBao: string };

/** Quyết định có được đọc mã hay không — THUẦN. Thông điệp cố định, không SĐT/mã. */
export function keHoachDocMaOtp(p: { sdtChuan: string; tk: TkDocMa | null; otp: OtpDocMa | null; now: Date }): KeHoachDocMa {
  const { tk, otp, now } = p;
  if (!tk) return { ok: false, thongBao: "Chưa có tài khoản cho SĐT QA này — chạy qa-cap-tai-khoan.ts (--lay-lien-ket / --cap-mat-khau) trước." };
  if (tk.deletedAt) return { ok: false, thongBao: "Tài khoản đã xoá." };
  if (tk.role !== "PARENT") return { ok: false, thongBao: "Không phải tài khoản phụ huynh." };
  if (!tk.coDauFa) return { ok: false, thongBao: "Tài khoản không do luồng gia đình cấp (không có dấu) — script không đụng." };
  if (!tk.isActive || tk.accountStatus !== "ACTIVE") return { ok: false, thongBao: "Tài khoản đang bị khoá / chưa kích hoạt — script không đọc mã." };
  if (canonicalPhone(tk.phone) !== p.sdtChuan) return { ok: false, thongBao: "SĐT của tài khoản không khớp SĐT QA đã khai." };
  if (tk.phoneVerifiedAt !== null) return { ok: false, thongBao: "SĐT của tài khoản ĐÃ được xác minh — không còn gì để làm." };
  if (!otp) return { ok: false, thongBao: "Chưa có yêu cầu mã còn hiệu lực — nhờ người kiểm thử bấm «Gửi mã xác minh» ở /portal/xac-minh-sdt rồi chạy lại ngay." };
  if (otp.expiresAt.getTime() <= now.getTime()) return { ok: false, thongBao: "Mã mới nhất đã hết hạn — nhờ người kiểm thử bấm «Gửi lại mã» rồi chạy lại ngay." };
  if (otp.attempts >= otp.maxAttempts) return { ok: false, thongBao: "Mã mới nhất đã hết lượt thử — nhờ người kiểm thử bấm «Gửi lại mã» rồi chạy lại." };
  if (otp.soLuotGuiZaloSent < 1) {
    return {
      ok: false,
      thongBao: "Yêu cầu mới nhất KHÔNG có lượt gửi Zalo trạng thái SENT tới số này — màn xác minh sẽ từ chối mọi mã (maDaGuiQuaZaloToiSo). Đo cấu hình ZNS của TEST (REL-14: mong SIMULATED) — script không giả lập lượt gửi.",
    };
  }
  return { ok: true };
}

/** Nội dung tệp mã. Chỉ có tên đăng nhập + mã + hạn — KHÔNG in ra màn hình / log. */
export function noiDungTepMaOtp(p: { tenDangNhap: string; ma: string; hetHan: Date }): string {
  return `tên đăng nhập: ${p.tenDangNhap}\nmã xác minh SĐT (6 số, nhập vào /portal/xac-minh-sdt): ${p.ma}\nhết hạn: ${p.hetHan.toISOString()}\n(dùng MỘT lần; gửi lại mã ở màn hình thì mã này mất hiệu lực — phải chạy lại script)\n`;
}
