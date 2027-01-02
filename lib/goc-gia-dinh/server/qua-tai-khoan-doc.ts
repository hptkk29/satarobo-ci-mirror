import "server-only";
import { db } from "@/lib/db";
import { NGUON_QUA, type NguonQua } from "../hop-dong";

/** Bộ quà đã ghi cho tài khoản (`FamilyGiftEntitlement`). `userId` từ PHIÊN. NÉM khi DB lỗi (nơi gọi tự quyết cách lùi). Tách khỏi `qua-tai-khoan.ts` để nơi chỉ đọc không kéo theo CRM. */
export async function boQuaCuaTaiKhoan(userId: string): Promise<NguonQua[]> {
  const dong = await db.familyGiftEntitlement.findMany({ where: { userId }, select: { giftSet: true } });
  return NGUON_QUA.filter((n) => dong.some((d) => d.giftSet === n));
}
