import "server-only";
/**
 * Kệ sách của TÀI KHOẢN phụ huynh (`FamilyLibraryItem`) — phần máy chủ. Hợp đồng: `lib/tu-sach/ke-sach.ts`.
 * `userId` luôn do nơi gọi lấy từ PHIÊN; mọi câu truy vấn lọc theo nó. Không nhận `id` dòng từ trình duyệt.
 */
import { db } from "@/lib/db";
import { isParentOnly } from "@/lib/auth/permissions";
import { maLoiAnToan } from "@/lib/disc/crm";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import { coTrongDanhMuc, LOAI_SACH, TRAN_KE_SACH, type MucKeSach, type YeuCauKeSach } from "@/lib/tu-sach/ke-sach";

/** Kệ chỉ dành cho tài khoản phụ huynh thuần, ngoài chế độ học sinh. Vai đọc lại từ DB, không tin claim cũ của phiên. */
export async function duocDungKeSach(userId: string): Promise<boolean> {
  if (await dangOCheDoHocSinh()) return false;
  const u = await db.user.findFirst({ where: { id: userId, deletedAt: null, isActive: true }, select: { role: true, roles: true } });
  return u !== null && isParentOnly(u);
}

/** Cả kệ của tài khoản. `null` = không đọc được (DB lỗi, hoặc tài khoản không được dùng kệ): màn vẫn tìm, đọc, tải bình thường. */
export async function docKeSach(userId: string): Promise<MucKeSach[] | null> {
  try {
    if (!(await duocDungKeSach(userId))) return null;
    const dong = await db.familyLibraryItem.findMany({
      where: { userId },
      select: { itemKind: true, itemKey: true, favoritedAt: true, lastOpenedAt: true, lastPage: true },
      take: TRAN_KE_SACH,
    });
    return dong.flatMap((d) => {
      const loai = LOAI_SACH.find((l) => l === d.itemKind);
      // Cuốn đã rút khỏi danh mục ⇒ không bày.
      if (!loai || !coTrongDanhMuc(loai, d.itemKey)) return [];
      return [{ loai, khoa: d.itemKey, yeuThichLuc: d.favoritedAt?.toISOString() ?? null, moLuc: d.lastOpenedAt?.toISOString() ?? null, trang: d.lastPage }];
    });
  } catch (e) {
    console.error("[portal-ke-sach] doc:", maLoiAnToan(e));
    return null;
  }
}

/** Ghi một thao tác. `yc` đã qua `yeuCauKeSachSchema`. NÉM khi DB lỗi. Khoá theo tài khoản: hai yêu cầu cùng lúc không đẻ dòng trùng, không vượt trần. */
export async function ghiKeSach(userId: string, yc: YeuCauKeSach): Promise<"OK" | "KE_DAY"> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ke-sach:${userId}`}))`;
    const cu = await tx.familyLibraryItem.findUnique({
      where: { userId_itemKind_itemKey: { userId, itemKind: yc.loai, itemKey: yc.khoa } },
      select: { id: true, favoritedAt: true, lastOpenedAt: true },
    });
    const luc = new Date();
    const moi =
      yc.viec === "yeu-thich"
        ? { favoritedAt: yc.bat ? (cu?.favoritedAt ?? luc) : null }
        : { lastOpenedAt: luc, ...(yc.loai === "ebook" ? { lastPage: yc.trang } : {}) };

    if (cu) {
      // Bỏ yêu thích một cuốn chưa từng mở ⇒ dòng không còn nghĩa gì.
      if (yc.viec === "yeu-thich" && !yc.bat && !cu.lastOpenedAt) await tx.familyLibraryItem.delete({ where: { id: cu.id } });
      else await tx.familyLibraryItem.update({ where: { id: cu.id }, data: moi });
      return "OK";
    }
    if (yc.viec === "yeu-thich" && !yc.bat) return "OK";

    if ((await tx.familyLibraryItem.count({ where: { userId } })) >= TRAN_KE_SACH) {
      const nhuong = await tx.familyLibraryItem.findFirst({ where: { userId, itemKind: "sgk", favoritedAt: null }, orderBy: { lastOpenedAt: "asc" }, select: { id: true } });
      if (!nhuong) return "KE_DAY";
      await tx.familyLibraryItem.delete({ where: { id: nhuong.id } });
    }
    await tx.familyLibraryItem.create({ data: { userId, itemKind: yc.loai, itemKey: yc.khoa, ...moi } });
    return "OK";
  });
}
