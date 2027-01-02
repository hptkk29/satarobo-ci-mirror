import "server-only";
/** Phần ĐỌC của chế độ trẻ em: đúng một bé, đúng bài bé đang làm. Không đọc điểm, lịch sử hay thành viên khác. */
import { db } from "@/lib/db";
import { layKhoaDisc } from "@/lib/disc/phone-key";

import { dePhatRaTuVe } from "./bai-lam";
import { docBanNhap, laySoCuaChu } from "./doc";
import type { DeDangLam } from "./ghi";

/** Sổ đã đặt PIN chưa: chưa có PIN thì không được vào chế độ trẻ em (khoá mà không ai mở được). */
export async function coPinCua(userId: string): Promise<boolean> {
  return Boolean((await db.discGiaDinh.findUnique({ where: { ownerUserId: userId }, select: { pinHash: true } }))?.pinHash);
}

/** `ten = null` ⇒ bé không còn trong sổ; `de = null` ⇒ không còn bản nháp dùng được. Cả hai trường hợp màn vẫn khoá, chỉ còn ô PIN. */
export async function docBaiCuaBe(userId: string, thanhVienId: string, bayGio: Date): Promise<{ ten: string | null; tenChuSo: string; de: DeDangLam | null }> {
  const so = await laySoCuaChu(userId);
  if (!so) return { ten: null, tenChuSo: "ba mẹ", de: null };
  const [be, chu, nhap] = await Promise.all([
    db.discThanhVien.findFirst({ where: { id: thanhVienId, giaDinhId: so.id, deletedAt: null }, select: { ten: true } }),
    db.discThanhVien.findFirst({ where: { giaDinhId: so.id, laChuSo: true, deletedAt: null }, select: { ten: true } }),
    docBanNhap(so.id, thanhVienId, "TU_LAM"),
  ]);
  const ve = be && nhap ? dePhatRaTuVe({ ve: nhap.ve, thanhVienId, khoa: layKhoaDisc(), bayGio }) : null;
  const traLoi = nhap?.traLoi && typeof nhap.traLoi === "object" && !Array.isArray(nhap.traLoi) ? (nhap.traLoi as Record<string, number>) : {};
  return { ten: be?.ten ?? null, tenChuSo: chu?.ten ?? "ba mẹ", de: ve?.ok ? { ...ve.de, traLoi, tiepTuc: true } : null };
}
