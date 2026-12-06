"use server";

import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { can } from "@/lib/permissions/can";
import { scopedDb } from "@/lib/db-scope";
import { isElearningEnabled } from "@/lib/flags";
import { napNguonTimKiem } from "@/lib/elearning/tim-kiem-view";
import { coTheTim, demTheoTab, lamSachTuKhoa, locKetQua, type KetQuaTim, type TabTim } from "@/lib/elearning/tim-kiem-pure";

/**
 * Tìm nhanh trong hộp tìm kiếm của thanh trên (Figma 311:4252). CHỈ ĐỌC, cùng nguồn và cùng bộ lọc với trang `/elearning/tim-kiem`
 * (`napNguonTimKiem` + `locKetQua`) — không có đường tìm thứ hai, nên không có tầm nhìn thứ hai: chỉ thấy khoá được giao cho CHÍNH MÌNH,
 * bài trong các khoá đó và chứng nhận của mình, chỉ khớp TIÊU ĐỀ (luật cứng #7: không tìm nội dung đề). Không nhận id người khác.
 */
export type KetQuaTimNhanh =
  | { ok: true; q: string; ds: KetQuaTim[]; dem: Record<TabTim, number> }
  | { ok: false; loi: string };

/** Số dòng tối đa trả về cho hộp (trang đầy đủ không cắt). */
const TOI_DA_DONG_HOP = 30;

export async function timKiemNhanhAction(input: unknown): Promise<KetQuaTimNhanh> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, loi: "Chưa đăng nhập" };
  // Cờ + quyền TRƯỚC mọi đọc (W21-F1, Owner follow-up 06/12): cờ OFF ⇒ không có khu e-learning; vào khu = `elearning:portal:access`.
  if (!isElearningEnabled()) return { ok: false, loi: "Không tìm thấy" };
  const actor = await resolveActor(session.user.id);
  if (!can(actor, "elearning:portal:access")) return { ok: false, loi: "Không có quyền" };
  const tho = typeof input === "object" && input !== null ? (input as { q?: unknown }).q : undefined;
  const q = lamSachTuKhoa(typeof tho === "string" ? tho : undefined);
  if (!coTheTim(q)) return { ok: true, q, ds: [], dem: demTheoTab([]) };
  const ds = locKetQua(await napNguonTimKiem(scopedDb(actor), session.user.id, new Date()), q);
  return { ok: true, q, ds: ds.slice(0, TOI_DA_DONG_HOP), dem: demTheoTab(ds) };
}
