import "server-only";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { logUserAudit } from "@/lib/audit/log";
import { db } from "@/lib/db";
import { isPhDangNhapGoogleEnabled } from "@/lib/flags";
import { gopTrongGiaoDich } from "./gop-google";
import { GOOGLE, docHoSoGoogle, duocVaoBangGoogle } from "./google-ph";
import { docVe, type VeLienKet } from "./ve-lien-ket";

/** Liên kết / gỡ Google trong Hồ sơ gia đình (Owner 27/12/2026 «làm cả 3», ADR 0001 §11). Không đụng SĐT, mật khẩu; email chỉ nhận khi gộp và đang trống. */
export const VE_HO_SO_DA_NOI = "/portal/ho-so?google=da-noi";
export const VE_HO_SO_LOI = "/portal/ho-so?google=loi";

export type GoogleCuaToi = { daLienKet: boolean; coMatKhau: boolean };

/** Cho trang hồ sơ. Cờ TẮT ⇒ `null`, không chạm DB, không vẽ mục Google. */
export async function docGoogleCuaToi(userId: string): Promise<GoogleCuaToi | null> {
  if (!isPhDangNhapGoogleEnabled()) return null;
  const u = await db.user.findUnique({ where: { id: userId }, select: { password: true, accounts: { where: { provider: GOOGLE }, select: { id: true } } } });
  return u && { daLienKet: u.accounts.length > 0, coMatKhau: u.password !== null };
}

/** Mật khẩu đúng ⇒ nội dung vé. Mọi lý do khác ⇒ `null`. Nơi gọi đã xác minh phiên sống và tính trần lượt thử. */
export async function xacNhanMatKhauDeLienKet(userId: string, matKhau: string): Promise<VeLienKet | null> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { password: true, tokenVersion: true } });
  if (!u?.password || !(await bcrypt.compare(matKhau, u.password))) return null;
  return { userId, tokenVersion: u.tokenVersion };
}

/**
 * Google đã trả về kèm vé. `false` cho MỌI lý do không nối được (không nói Google này đang thuộc tài khoản nào).
 * Google đang nằm ở một tài khoản khác ⇒ gộp bằng đúng lõi của bước xác minh số (trống, hoặc chỉ có quà + kệ sách); có dữ liệu khác ⇒ từ chối.
 */
export async function hoanTatLienKet(hoSoTho: unknown, veTho: string): Promise<boolean> {
  const ve = docVe(veTho);
  const hoSo = docHoSoGoogle(hoSoTho);
  if (!ve || !hoSo) return false;
  try {
    return await db.$transaction(
      async (tx) => {
        const dangGiu = await tx.account.findUnique({
          where: { provider_providerAccountId: { provider: GOOGLE, providerAccountId: hoSo.sub } },
          select: { userId: true },
        });
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" IN (${ve.userId}, ${dangGiu?.userId ?? ve.userId}) ORDER BY "id" FOR UPDATE`;
        const u = await tx.user.findUnique({
          where: { id: ve.userId },
          select: {
            id: true, role: true, roles: true, isActive: true, deletedAt: true, accountStatus: true, emailVerified: true,
            tokenVersion: true, password: true, mustChangePassword: true, accounts: { where: { provider: GOOGLE }, select: { id: true } },
          },
        });
        if (!u || !duocVaoBangGoogle(u) || u.tokenVersion !== ve.tokenVersion || u.password === null || u.mustChangePassword) return false;
        if (dangGiu?.userId === u.id) return true;
        if (u.accounts.length > 0) return false;
        if (dangGiu) return (await gopTrongGiaoDich(tx, { idCu: u.id, idMoi: dangGiu.userId, bangChung: "MAT_KHAU" })) === "DA_GOP";
        await tx.account.create({ data: { userId: u.id, type: "oidc", provider: GOOGLE, providerAccountId: hoSo.sub } });
        await logUserAudit({
          userId: u.id,
          action: "UPDATE",
          actorId: u.id,
          actorName: "Phụ huynh (hồ sơ gia đình)",
          changedFields: ["accounts.google"],
          reason: "Phụ huynh liên kết Google trong Hồ sơ gia đình (ADR 0001 §11)",
          tx,
        });
        return true;
      },
      { timeout: 20_000, maxWait: 5_000 },
    );
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return false;
    throw e;
  }
}

/** Gỡ. Điều kiện «còn mật khẩu» nằm TRONG phép xoá: tài khoản chỉ có Google mà gỡ thì phụ huynh tự khoá mình ở ngoài. */
export async function goLienKetGoogle(userId: string): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const { count } = await tx.account.deleteMany({ where: { userId, provider: GOOGLE, user: { password: { not: null } } } });
    if (count === 0) return false;
    await logUserAudit({
      userId,
      action: "UPDATE",
      actorId: userId,
      actorName: "Phụ huynh (hồ sơ gia đình)",
      changedFields: ["accounts.google"],
      reason: "Phụ huynh gỡ liên kết Google trong Hồ sơ gia đình (ADR 0001 §11)",
      tx,
    });
    return true;
  });
}
