import "server-only";
import { randomUUID } from "node:crypto";
import { sendEmail } from "@/lib/email/send";
import {
  chanGuiEmailCapTaiKhoan,
  NGU_CANH_EMAIL_GIA_DINH_DA_CO,
  NGU_CANH_EMAIL_GIA_DINH_MAT_KHAU,
  NGU_CANH_EMAIL_GIA_DINH_TIEP_QUAN,
  NGU_CANH_EMAIL_GIA_DINH_XAC_NHAN,
} from "@/lib/email/chan-gui-cap-tai-khoan";
import { gocUngDungEmail } from "@/lib/disc/email-goc";
import { mauThuBaoTiepQuan, mauThuDaCo, mauThuMatKhau, mauThuXacNhan, MA_CHE_BI_MAT, sdtBonSoCuoi, sdtHienThi } from "./thu-cap-tai-khoan-mau";
import type { KetQuaGuiMatKhau } from "./cap-tai-khoan-gia-dinh";

/**
 * FA W4 — gửi ba thư cấp tài khoản gia đình. TẤT CẢ gửi THẲNG `sendEmail`, KHÔNG qua `EmailQueue` (dòng hàng đợi lưu `payload`/`bodyHtml` nguyên văn nên
 * mật khẩu / liên kết bearer sẽ nằm plaintext trong DB). `EmailLog` chỉ nhận bản đã che. `contextId` KHÔNG phải SĐT/email (khác `staff-account.ts`).
 * Cả ba ngữ cảnh nằm trong cổng `chanGuiEmailCapTaiKhoan`: môi trường không phải production thật ⇒ `sendEmail` không chạm nhà cung cấp.
 */

export const DUONG_XAC_NHAN_TAI_KHOAN = "/goc-gia-dinh/xac-nhan-tai-khoan";

function lienKetXacNhan(token: string, env?: Record<string, string | undefined>): string | null {
  const goc = gocUngDungEmail(env);
  return goc ? `${goc}${DUONG_XAC_NHAN_TAI_KHOAN}#t=${token}` : null;
}

/** Cấu hình gửi KHÔNG phụ thuộc đích: có khoá nhà cung cấp ∧ môi trường không bị chặn gửi thư cấp tài khoản ∧ biết gốc URL để dựng liên kết. */
export function cauHinhGuiTaiKhoanGiaDinh(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.RESEND_API_KEY?.trim()) && !chanGuiEmailCapTaiKhoan(env).chan && gocUngDungEmail(env) !== null;
}

export async function guiThuXacNhanTaiKhoan(p: { email: string; token: string; phone?: string }): Promise<boolean> {
  if (!lienKetXacNhan(p.token)) return false;
  const m = mauThuXacNhan({ token: p.token, lienKet: (t) => lienKetXacNhan(t) ?? "", sdtCuoi: p.phone ? sdtBonSoCuoi(p.phone) : undefined });
  const r = await sendEmail({
    to: p.email,
    subject: m.gui.tieuDe,
    bodyText: m.gui.text,
    bodyHtml: m.gui.html,
    logBodyText: m.log.text,
    logBodyHtml: m.log.html,
    contextType: NGU_CANH_EMAIL_GIA_DINH_XAC_NHAN,
    contextId: randomUUID(),
    triggerType: "USER_ACTION",
  });
  return r.ok;
}

/** L5-2 — báo email CŨ khi F6 tiếp quản (không mật khẩu, không dữ liệu). Nơi gọi bỏ qua kết quả. */
export async function guiThuBaoTiepQuan(p: { email: string }): Promise<boolean> {
  const m = mauThuBaoTiepQuan();
  const r = await sendEmail({
    to: p.email,
    subject: m.gui.tieuDe,
    bodyText: m.gui.text,
    bodyHtml: m.gui.html,
    contextType: NGU_CANH_EMAIL_GIA_DINH_TIEP_QUAN,
    contextId: randomUUID(),
    triggerType: "USER_ACTION",
  });
  return r.ok;
}

export async function guiThuDaCoTaiKhoan(p: { email: string }): Promise<boolean> {
  const m = mauThuDaCo();
  const r = await sendEmail({
    to: p.email,
    subject: m.gui.tieuDe,
    bodyText: m.gui.text,
    bodyHtml: m.gui.html,
    contextType: NGU_CANH_EMAIL_GIA_DINH_DA_CO,
    contextId: randomUUID(),
    triggerType: "USER_ACTION",
  });
  return r.ok;
}

/**
 * Thư mật khẩu khởi tạo. Môi trường bị chặn ⇒ mật khẩu THẬT không bao giờ vào `sendEmail` (chỉ bản che — cùng cách `staff-account.ts`), trả `CHAN`
 * (KHÔNG phải lỗi: tài khoản vẫn được giữ, QA lấy mật khẩu bằng script CHỈ-TEST). Nhà cung cấp lỗi ⇒ `LOI` (nơi gọi xoá tài khoản vừa tạo).
 */
export async function guiThuMatKhauTaiKhoan(p: { email: string; tenDangNhap: string; matKhau: string; hanDung: Date }): Promise<KetQuaGuiMatKhau> {
  const chan = chanGuiEmailCapTaiKhoan().chan;
  const hanDungHienThi = p.hanDung.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false });
  const m = mauThuMatKhau({ tenDangNhap: sdtHienThi(p.tenDangNhap), matKhau: chan ? MA_CHE_BI_MAT : p.matKhau, hanDungHienThi });
  const r = await sendEmail({
    to: p.email,
    subject: m.gui.tieuDe,
    bodyText: m.gui.text,
    bodyHtml: m.gui.html,
    logBodyText: m.log.text,
    logBodyHtml: m.log.html,
    contextType: NGU_CANH_EMAIL_GIA_DINH_MAT_KHAU,
    contextId: randomUUID(),
    triggerType: "USER_ACTION",
  });
  if (r.ok) return "DA_GUI";
  return chan ? "CHAN" : "LOI";
}
