import { checkPermission } from "@/lib/auth/check-permission";

/**
 * Như màn Lớp học: người chỉ có `classes:view-own` bị ép về lớp của chính họ (trả về id của
 * họ); người xem được mọi lớp thì null. Cả ba màn BTVN hỏi ở đây.
 */
export async function giaoVienBiEp(userId: string): Promise<string | null> {
  const [xemHet, xemCuaMinh] = await Promise.all([
    checkPermission("classes:view-all"),
    checkPermission("classes:view-own"),
  ]);
  return !xemHet && xemCuaMinh ? userId : null;
}
