import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { logUserAudit } from "@/lib/audit/log";
import { henGhiSuKien } from "@/lib/goc-gia-dinh/server/su-kien-may-chu";
import { GOOGLE, type GoogleDeps, type TaiKhoanGoogle } from "./google-ph";

/**
 * Nối `google-ph.ts` với DB. `db` trần có chủ đích: tra/tạo `User` theo định danh trước khi có phiên (cùng lý do `lib/parents/tu-dang-ky-prisma.ts`).
 * `Account` chỉ giữ provider + sub + type: KHÔNG lưu access/refresh/id token (không gọi Google API sau đăng nhập).
 * Audit chỉ ghi TÊN trường; không ghi email, tên, `sub`.
 */
const CHON = { id: true, role: true, roles: true, isActive: true, deletedAt: true, accountStatus: true, emailVerified: true } as const;

const laTrungUnique = (e: unknown): boolean => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

export function taoGoogleDeps(now: Date = new Date()): GoogleDeps {
  return {
    timTheoGoogle: async (sub): Promise<TaiKhoanGoogle | null> => {
      const a = await db.account.findUnique({
        where: { provider_providerAccountId: { provider: GOOGLE, providerAccountId: sub } },
        select: { user: { select: CHON } },
      });
      return a?.user ?? null;
    },
    timTheoEmail: (email) => db.user.findMany({ where: { email: { equals: email, mode: "insensitive" } }, select: CHON, take: 2 }),
    lienKet: async (userId, sub) => {
      try {
        await db.$transaction(async (tx) => {
          await tx.account.create({ data: { userId, type: "oidc", provider: GOOGLE, providerAccountId: sub } });
          await logUserAudit({
            userId,
            action: "UPDATE",
            actorId: userId,
            actorName: "Phụ huynh (đăng nhập Google)",
            changedFields: ["accounts.google"],
            reason: "Tự liên kết Google: email đã xác minh trùng tài khoản phụ huynh (luật 2, ADR 0001)",
            tx,
          });
        });
        return true;
      } catch (e) {
        if (laTrungUnique(e)) return false;
        throw e;
      }
    },
    taoPhuHuynh: async (hoSo) => {
      try {
        const id = await db.$transaction(async (tx) => {
          const u = await tx.user.create({
            data: {
              email: hoSo.email,
              emailVerified: now,
              ...(hoSo.ten ? { name: hoSo.ten } : {}),
              role: "PARENT",
              roles: ["PARENT"],
              accountStatus: "ACTIVE",
              isActive: true,
              accounts: { create: { type: "oidc", provider: GOOGLE, providerAccountId: hoSo.sub } },
            },
            select: { id: true },
          });
          await logUserAudit({
            userId: u.id,
            action: "CREATE",
            actorId: u.id,
            actorName: "Phụ huynh (đăng nhập Google)",
            changedFields: ["role", "accountStatus", "email", "emailVerified", "accounts.google", ...(hoSo.ten ? ["name"] : [])],
            reason: "Phụ huynh tạo tài khoản bằng Google (luật 4, ADR 0001)",
            tx,
          });
          return u.id;
        });
        await henGhiSuKien("account_created", "chung");
        return id;
      } catch (e) {
        if (laTrungUnique(e)) return null;
        throw e;
      }
    },
  };
}
