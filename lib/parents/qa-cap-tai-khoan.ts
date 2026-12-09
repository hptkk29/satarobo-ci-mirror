/**
 * LUẬT THUẦN cho script QA chỉ-TEST `scripts/fa/qa-cap-tai-khoan.ts` (FA W4, 03/12/2026).
 *
 * Mục đích: TEST không gửi email thật ⇒ QA không nhận được (1) liên kết xác nhận email, (2) mật khẩu khởi tạo. Script cấp hai thứ đó cho SĐT QA theo ĐÚNG
 * hàm của luồng thật (`khoYeuCauThat.datYeuCau`, `sinhMatKhauKhoiTao` + `ghiVeMatKhauKhoiTao`) — không lối tắt nào bỏ qua cổng đăng nhập hay tạo tài khoản kiểu khác.
 *
 * Chặn (fail-closed): dãy SĐT QA RIÊNG 0900000400–0900000499 (khác dãy DISC 300–399); email QA chỉ miền `.invalid`/`.test`; gốc URL + môi trường + tên DB do
 * chính server trả — dùng lại `chotGocQa` / `chotEnvQa` / `chotMoiTruong` của D7 (không nhân đôi luật). Mật khẩu CHỈ ra TỆP (không stdout/log).
 */
export { chotEnvQa, chotGocQa } from "@/lib/disc/lien-ket-ho-so-qa";

/** Dãy SĐT QA của FA: 0900000400–0900000499. Ngoài dãy ⇒ từ chối. */
export function laSdtQaFa(sdt: unknown): sdt is string {
  return typeof sdt === "string" && /^09000004\d\d$/.test(sdt.replace(/[\s.-]/g, ""));
}

/** Email QA: chỉ miền dành riêng (RFC 2606) — không bao giờ là hộp thư thật. */
export function laEmailQaFa(email: unknown): email is string {
  return typeof email === "string" && email.length <= 120 && /^[a-z0-9._+-]{1,64}@(example\.invalid|qa\.invalid|example\.test)$/i.test(email.trim());
}

export type TkQa = { id: string; role: string; coDauFa: boolean; accountStatus: string; isActive: boolean; deletedAt: Date | null };

export type KeHoachCapMatKhau = { ok: true } | { ok: false; thongBao: string };

/** Chỉ cấp lại mật khẩu cho TK do luồng gia đình cấp (có dấu FA), vai PARENT, chưa xoá. Cho phép cả khi đã đăng nhập (QA cần chạy lại) — SĐT thuộc dãy QA là điều kiện chặn. */
export function keHoachCapMatKhauQa(tk: TkQa | null): KeHoachCapMatKhau {
  if (!tk) return { ok: false, thongBao: "Chưa có tài khoản cho SĐT QA này — chạy --lay-lien-ket, mở liên kết xác nhận trước." };
  if (tk.deletedAt) return { ok: false, thongBao: "Tài khoản đã xoá." };
  if (tk.role !== "PARENT") return { ok: false, thongBao: "Không phải tài khoản phụ huynh." };
  if (!tk.coDauFa) return { ok: false, thongBao: "Tài khoản không do luồng gia đình cấp (không có dấu) — script không đụng." };
  // L5-7 — script KHÔNG tự mở lại tài khoản bị khoá/chưa kích hoạt (không ép isActive/ACTIVE): xử lý khoá trước, tránh «cấp lại mật khẩu» thành đường mở khoá ngầm.
  if (!tk.isActive || tk.accountStatus !== "ACTIVE") return { ok: false, thongBao: "Tài khoản đang bị khoá / chưa kích hoạt — script không mở lại. Xử lý trạng thái tài khoản trước." };
  return { ok: true };
}

export type KeHoachLayLienKet = { ok: true } | { ok: false; thongBao: string };

export function keHoachLayLienKetQa(p: { sdtDaCoTk: boolean; emailDaCoTk: boolean }): KeHoachLayLienKet {
  if (p.sdtDaCoTk || p.emailDaCoTk) return { ok: false, thongBao: "SĐT hoặc email này đã có tài khoản — dùng --cap-mat-khau thay vì tạo yêu cầu mới." };
  return { ok: true };
}

/** Nội dung tệp liên kết xác nhận (bearer của yêu cầu QA giả, hạn 60 phút, dùng một lần). KHÔNG in ra màn hình / log. */
export function noiDungTepLienKet(p: { lienKet: string; hetHan: Date }): string {
  return `liên kết xác nhận (dùng MỘT lần): ${p.lienKet}\nhết hạn: ${p.hetHan.toISOString()}\n`;
}

/** Nội dung tệp mật khẩu (dữ liệu QA giả). Không có thông tin nào khác ngoài tên đăng nhập + mật khẩu + hạn. */
export function noiDungTepMatKhau(p: { tenDangNhap: string; matKhau: string; hetHan: Date }): string {
  return `tên đăng nhập: ${p.tenDangNhap}\nmật khẩu khởi tạo: ${p.matKhau}\nhết hạn: ${p.hetHan.toISOString()}\n(dùng MỘT lần đăng nhập; hệ thống bắt đổi mật khẩu ngay)\n`;
}
