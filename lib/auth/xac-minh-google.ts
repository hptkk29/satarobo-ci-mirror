import "server-only";
import { db } from "@/lib/db";
import { isPhDangNhapGoogleEnabled } from "@/lib/flags";
import { xacNhanSdt } from "@/lib/parents/xac-minh-sdt";
import { taoXacMinhSdtDeps } from "@/lib/parents/xac-minh-sdt-prisma";
import { canonicalPhone } from "@/lib/phone";
import { gopGoogleVaoTaiKhoanCu } from "./gop-google";
import { GOOGLE } from "./google-ph";

/** Bước 2 sau «Cài đặt hồ sơ»: xác minh số bằng mã Zalo, BỎ QUA được (Owner 27/12/2026). Con đường này cũng là chỗ gộp với tài khoản có sẵn. */
export const DUONG_XAC_MINH_GOOGLE = "/portal/hoan-tat-ho-so/xac-minh";

/** `dich` đã lọc bằng `dichSauHoSo`; màn xác minh lọc lại lần nữa khi đọc. Trang chủ cổng ⇒ đường trần. */
export const duongXacMinhKemDich = (dich: string): string => (dich === "/portal" ? DUONG_XAC_MINH_GOOGLE : `${DUONG_XAC_MINH_GOOGLE}?${new URLSearchParams({ callbackUrl: dich })}`);

/** Số liên lạc của phụ huynh vào bằng Google mà CHƯA có số đăng nhập. `null` ⇒ không có gì để xác minh. Cờ TẮT ⇒ không chạm DB. */
export async function docSoCanXacMinhGoogle(userId: string): Promise<string | null> {
  if (!isPhDangNhapGoogleEnabled()) return null;
  const u = await db.user.findFirst({
    where: { id: userId, phone: null, contactPhone: { not: null }, accounts: { some: { provider: GOOGLE } } },
    select: { contactPhone: true },
  });
  return u?.contactPhone ?? null;
}

export const TB_CHUA_XAC_MINH =
  "Số này đã có hồ sơ tại trung tâm nhưng chưa kích hoạt xong. Ba mẹ đăng xuất, mở «Kích hoạt tài khoản» (hoặc «Quên mật khẩu») với số này, sau đó vào lại bằng Google và xác minh số thêm một lần để nối hai bên.";
export const TB_LIEN_HE = "Số này đang thuộc một tài khoản khác và hệ thống không tự nối được. Ba mẹ gọi trung tâm để được hỗ trợ, dữ liệu của cả hai tài khoản vẫn giữ nguyên.";

/** `idCu` = tài khoản đang giữ Google sau khi gộp; chỉ dùng ở máy chủ để đổi phiên. */
export type KetQuaXacMinhGoogle = { ok: true; daGop: false } | { ok: true; daGop: true; idCu: string | null } | { ok: false; thongBao: string };

/** Mã đúng + số chưa của ai ⇒ thành số đăng nhập. Mã đúng + số đã có tài khoản ⇒ gộp. Trước khi mã đúng, câu trả lời không nói gì về số. */
export async function xacNhanSdtGoogle(p: { userId: string; sdtRaw: unknown; ma: unknown }): Promise<KetQuaXacMinhGoogle> {
  const r = await xacNhanSdt({ ...p, deps: taoXacMinhSdtDeps() });
  if (r.ok) return { ok: true, daGop: false };
  const sdtChuan = canonicalPhone(p.sdtRaw);
  // `XUNG_DOT` chỉ xuất hiện SAU khi OTP đúng được tiêu (luật 2 của xac-minh-sdt.ts) ⇒ người gõ đã chứng minh giữ số.
  if (r.loi !== "XUNG_DOT" || !sdtChuan) return { ok: false, thongBao: r.thongBao };
  // Gộp chỉ đổi chủ của CHÍNH dòng này ⇒ sau đó chủ của nó là tài khoản cũ.
  const gg = await db.account.findFirst({ where: { userId: p.userId, provider: GOOGLE }, select: { id: true } });
  const g = await gopGoogleVaoTaiKhoanCu({ userIdMoi: p.userId, sdtChuan });
  if (g === "DA_GOP") {
    // Đã gộp xong: đọc hỏng ở đây chỉ làm mất bước vào thẳng, không được báo là gộp thất bại.
    const chu = gg ? await db.account.findUnique({ where: { id: gg.id }, select: { userId: true } }).catch(() => null) : null;
    return { ok: true, daGop: true, idCu: chu && chu.userId !== p.userId ? chu.userId : null };
  }
  return { ok: false, thongBao: g === "CHUA_XAC_MINH" ? TB_CHUA_XAC_MINH : TB_LIEN_HE };
}
