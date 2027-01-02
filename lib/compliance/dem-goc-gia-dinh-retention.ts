/**
 * Hạn giữ 12 tháng của hai bộ đếm ẩn danh «Góc gia đình» (Owner 27/12/2026). Chạy trong cron `webhook-retention` hằng ngày, không gác bằng cờ tính năng:
 * tắt tính năng không được làm số cũ nằm lại vô thời hạn.
 *
 * Mốc của `FamilyGiftUsage` là `firstDay` (không phải `lastDay`): báo cáo lọc theo đúng cột này, và mã máy chỉ sống 90 ngày nên dòng quá 12 tháng
 * không còn máy nào ghi tiếp vào được. Không cắt riêng `deviceKey` ở mốc 90 ngày: cookie gốc đã hết hạn, HMAC không dò ngược được, còn đổi khoá thì
 * phải đổi đồng bộ hai bảng mới giữ đúng phép đếm máy.
 */
import "server-only";
import { db } from "@/lib/db";
import { vnParts } from "@/lib/time/vn";
import { xoaTheoLo } from "./webhook-retention";

export const THANG_GIU_DEM = 12;

/** Ngày VN cũ nhất còn GIỮ (dạng cột DATE). Dòng có ngày NHỎ HƠN mốc này mới bị xoá. */
export function mocGiuDem(now: Date): Date {
  const p = vnParts(now);
  return new Date(Date.UTC(p.year, p.month - THANG_GIU_DEM, p.day));
}

export type KetQuaDonDem = { moc: string; familyFunnelEvent: number; familyGiftUsage: number; daChamTran: boolean };

/** Xoá theo lô, chạy lại vô hại. Log chỉ có số đếm và mốc. */
export async function donDemGocGiaDinh(now: Date = new Date()): Promise<KetQuaDonDem> {
  const lt = mocGiuDem(now);
  const pheu = await xoaTheoLo(
    (take) => db.familyFunnelEvent.findMany({ where: { day: { lt } }, select: { id: true }, orderBy: { day: "asc" }, take }),
    (ids) => db.familyFunnelEvent.deleteMany({ where: { id: { in: ids } } }),
  );
  const qua = await xoaTheoLo(
    (take) => db.familyGiftUsage.findMany({ where: { firstDay: { lt } }, select: { id: true }, orderBy: { firstDay: "asc" }, take }),
    (ids) => db.familyGiftUsage.deleteMany({ where: { id: { in: ids } } }),
  );
  const kq = { moc: lt.toISOString().slice(0, 10), familyFunnelEvent: pheu.daXoa, familyGiftUsage: qua.daXoa, daChamTran: pheu.conTon || qua.conTon };
  if (kq.familyFunnelEvent > 0 || kq.familyGiftUsage > 0) {
    console.warn(`[dem-goc-gia-dinh] đã xoá ${kq.familyFunnelEvent} FamilyFunnelEvent + ${kq.familyGiftUsage} FamilyGiftUsage trước ngày ${kq.moc}${kq.daChamTran ? "; chạm trần lô, lượt sau dọn tiếp" : ""}`);
  }
  return kq;
}
