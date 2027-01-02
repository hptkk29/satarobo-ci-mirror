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
import { boQuaDangBat } from "../qua/catalog";
import { PHIEN_BAN_NHAN_BANG_TAI_KHOAN, VAN_BAN_NHAN_BANG_TAI_KHOAN } from "../qua-tai-khoan-hop-dong";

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
 * Hồ sơ liên hệ ở CRM cho các bộ vừa nhận bằng tài khoản: đúng `taoLeadTuCong`, mức TÀI LIỆU (không nhận tin, không tư vấn ⇒ không chia Sale).
 * Tài khoản chưa có số ⇒ không làm gì. KHÔNG ném. Khoá theo số: hai bộ nhận liền nhau không đẻ hai hồ sơ (mã chống trùng của lead khác nhau theo bộ).
 */
export async function ghiLienHeQua(tk: TaiKhoanNhanQua, nguon: readonly NguonQua[], gioiThieu: TinHieuGioiThieuGui): Promise<void> {
  const soDienThoai = tk.soDienThoai;
  if (!soDienThoai || nguon.length === 0) return;
  try {
    await db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ggd-tai-khoan:${soDienThoai}`}))`;
        for (const n of nguon) {
          await taoLeadTuCong({ nguon: n, hoTen: tk.hoTen, soDienThoai, diaChi: null, tiepThi: false, nguCanh: null }, gioiThieu, undefined, {
            nhanTin: false,
            tuVan: false,
            nguon: n,
            boQua: { nguon: n, phienBan: boQuaDangBat(n)?.phienBan ?? "" },
            vanBan: { phienBan: PHIEN_BAN_NHAN_BANG_TAI_KHOAN, xuLy: VAN_BAN_NHAN_BANG_TAI_KHOAN.xuLy, nhanTin: "", tuVan: "" },
          });
        }
      },
      { maxWait: 10_000, timeout: 30_000 },
    );
  } catch (e) {
    console.error("[goc-gia-dinh] tai-khoan lien he:", maLoiAnToan(e));
  }
}

/** Phụ huynh Google nhận quà TRƯỚC khi có số, nay vừa điền số liên hệ ⇒ ghi hồ sơ cho các bộ họ đã BẤM nhận bằng tài khoản. KHÔNG ném. */
export async function ghiLienHeSauHoSo(userId: string, d: { hoTen: string; soDienThoai: string }, gioiThieu: TinHieuGioiThieuGui): Promise<void> {
  try {
    const dong = await db.familyGiftEntitlement.findMany({ where: { userId, source: "ACCOUNT" satisfies NguonCapQua }, select: { giftSet: true } });
    await ghiLienHeQua({ userId, ...d }, NGUON_QUA.filter((n) => dong.some((x) => x.giftSet === n)), gioiThieu);
  } catch (e) {
    console.error("[goc-gia-dinh] tai-khoan lien he sau ho so:", maLoiAnToan(e));
  }
}
