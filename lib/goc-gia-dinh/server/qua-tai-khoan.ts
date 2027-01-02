import "server-only";
/**
 * Quyền bộ quà ghi theo TÀI KHOẢN phụ huynh (bảng `FamilyGiftEntitlement`). `userId` luôn do nơi gọi lấy từ PHIÊN.
 *
 *  - Ghi quyền TRƯỚC, độc lập với CRM: CRM hỏng không làm mất quà và không đổi câu trả lời.
 *  - `User.contactPhone` CHƯA qua OTP: chỉ dùng làm số liên hệ của hồ sơ CRM (y như một người gõ phiếu công khai). KHÔNG đọc quà của số đó,
 *    KHÔNG nối học viên, KHÔNG để lộ số đã có hồ sơ hay chưa.
 */
import { db } from "@/lib/db";
import { isParentOnly } from "@/lib/auth/permissions";
import { taoLeadTuCong, type TinHieuGioiThieuGui } from "@/lib/cong-thong-tin/tao-lead";
import { maLoiAnToan } from "@/lib/disc/crm";
import { canonicalPhone } from "@/lib/phone";
import { docPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import { NGUON_QUA, type NguonQua } from "../hop-dong";
import { dongYNhanBangTaiKhoan, ghiVaoLeadTaiKhoan } from "./lead-tai-khoan";

export type NguonCapQua = "FORM_CARD" | "ACCOUNT";

export type TaiKhoanNhanQua = { userId: string; hoTen: string; soDienThoai: string | null };

/** Tài khoản phụ huynh được nhận quà của phiên đang gọi; `null` = từ chối (nơi gọi trả MỘT câu cho mọi lý do). Vai đọc lại từ DB, không tin claim cũ. */
export async function taiKhoanNhanQua(): Promise<TaiKhoanNhanQua | null> {
  const phien = await docPhienMienPhi(true);
  if (!phien.ok || (await dangOCheDoHocSinh())) return null;
  const u = await db.user.findFirst({
    where: { id: phien.userId, deletedAt: null, isActive: true },
    select: { role: true, roles: true, name: true, phone: true, contactPhone: true },
  });
  if (!u || !isParentOnly(u)) return null;
  return { userId: phien.userId, hoTen: (u.name ?? "").trim(), soDienThoai: canonicalPhone(u.phone ?? u.contactPhone) };
}

/** Cấp các bộ cho tài khoản; bộ đã có giữ nguyên nguồn + mốc cũ. Trả số bộ MỚI (khoá duy nhất quyết khi nhiều yêu cầu tới cùng lúc). */
export async function capQuaChoTaiKhoan(userId: string, nguon: readonly NguonQua[], source: NguonCapQua): Promise<number> {
  if (nguon.length === 0) return 0;
  return (await db.familyGiftEntitlement.createMany({ data: nguon.map((giftSet) => ({ userId, giftSet, source })), skipDuplicates: true })).count;
}

/**
 * Hồ sơ liên hệ ở CRM cho các bộ vừa nhận bằng tài khoản, mức TÀI LIỆU (không nhận tin, không tư vấn ⇒ không chia Sale). KHÔNG ném.
 *  - tài khoản đã có lead riêng, hoặc chưa có số ⇒ lead của tài khoản (`./lead-tai-khoan`);
 *  - có số và chưa có lead riêng ⇒ đúng `taoLeadTuCong`. Khoá theo số: hai bộ nhận liền nhau không đẻ hai hồ sơ (mã chống trùng của lead khác nhau theo bộ).
 */
export async function ghiLienHeQua(tk: TaiKhoanNhanQua, nguon: readonly NguonQua[], gioiThieu: TinHieuGioiThieuGui): Promise<void> {
  if (nguon.length === 0) return;
  try {
    if ((await ghiVaoLeadTaiKhoan(tk, gioiThieu)) !== "DUNG_DUONG_THEO_SO") return;
    const soDienThoai = tk.soDienThoai ?? (await docSoTaiKhoan(tk.userId));
    if (!soDienThoai) return;
    await db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ggd-tai-khoan:${soDienThoai}`}))`;
        for (const n of nguon) {
          await taoLeadTuCong({ nguon: n, hoTen: tk.hoTen, soDienThoai, diaChi: null, tiepThi: false, nguCanh: null }, gioiThieu, undefined, dongYNhanBangTaiKhoan(n));
        }
      },
      { maxWait: 10_000, timeout: 30_000 },
    );
  } catch (e) {
    console.error("[goc-gia-dinh] tai-khoan lien he:", maLoiAnToan(e));
  }
}

async function docSoTaiKhoan(userId: string): Promise<string | null> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { phone: true, contactPhone: true } });
  return canonicalPhone(u?.phone ?? u?.contactPhone);
}

/** Phụ huynh Google nhận quà TRƯỚC khi có số, nay vừa điền số liên hệ ⇒ điền số vào lead của tài khoản (chưa có lead đó thì ghi hồ sơ theo số). KHÔNG ném. */
export async function ghiLienHeSauHoSo(userId: string, d: { hoTen: string; soDienThoai: string }, gioiThieu: TinHieuGioiThieuGui): Promise<void> {
  try {
    const dong = await db.familyGiftEntitlement.findMany({ where: { userId, source: "ACCOUNT" satisfies NguonCapQua }, select: { giftSet: true } });
    await ghiLienHeQua({ userId, ...d }, NGUON_QUA.filter((n) => dong.some((x) => x.giftSet === n)), gioiThieu);
  } catch (e) {
    console.error("[goc-gia-dinh] tai-khoan lien he sau ho so:", maLoiAnToan(e));
  }
}
