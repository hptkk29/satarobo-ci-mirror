"use server";

// Server Actions tin tức (PS-v3 NW-1). MỌI ghi đi qua `lib/news/service.ts` (máy trạng thái + version + audit).
// Cổng quyền = RBAC `assertPermission` ở ĐẦU từng action (AUTH-02, OD-09) — KHÔNG so vai.
// Form KHÔNG có `status`/`isPublished`: đổi trạng thái chỉ qua `chuyenTrangThai`.
import { z } from "zod";
import { auth } from "@/lib/auth";
import { assertPermission } from "@/lib/auth/check-permission";
import { lamMoiTinTuc } from "@/lib/news/revalidate";
import {
  NewsServiceError,
  createNews,
  restoreVersion,
  saveNews,
  transitionNews,
  type Principal,
} from "@/lib/news/service";
import { NEWS_ACTIONS, NEWS_PERM, canExpectedVersion, quyenCuaThaoTac, type NewsAction } from "@/lib/news/state-machine";

export type KetQuaAction = { ok: true; id: string; slug: string; version: number; status: string } | { ok: false; error: string };

async function nguoiThaoTac(quyen: string): Promise<{ p: Principal } | { error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Chưa đăng nhập" };
  try {
    await assertPermission(quyen);
  } catch {
    return { error: "Bạn không có quyền thực hiện thao tác này" };
  }
  return { p: { kind: "user", id: session.user.id, name: session.user.name ?? session.user.email ?? session.user.id } };
}

function loiThanThien(e: unknown): string {
  if (e instanceof NewsServiceError) return e.message;
  console.error("[news] action lỗi:", e);
  return "Có lỗi xảy ra, vui lòng thử lại";
}

/** Tạo (id = null) hoặc sửa bài. `payload` là JSON đã dựng ở editor — được kiểm lại bằng Zod strict trong service. */
export async function luuBai(id: string | null, payload: unknown, expectedVersion?: number): Promise<KetQuaAction> {
  const g = await nguoiThaoTac(id ? NEWS_PERM.edit : NEWS_PERM.create);
  if ("error" in g) return { ok: false, error: g.error };
  try {
    const r = id ? await saveNews(g.p, id, payload, expectedVersion) : await createNews(g.p, payload);
    lamMoiTinTuc(r.slug, r.slugCu);
    return { ok: true, id: r.id, slug: r.slug, version: r.version, status: r.status };
  } catch (e) {
    return { ok: false, error: loiThanThien(e) };
  }
}

const chuyenSchema = z
  .object({
    id: z.string().min(1).max(64),
    action: z.enum(NEWS_ACTIONS),
    note: z.string().max(2000).optional(),
    expectedVersion: z.number().int().positive().optional(),
  })
  // Duyệt/đăng PHẢI chỉ rõ phiên bản đã đọc (kiểm toán L5 #1333 mục 1).
  .refine((v) => !canExpectedVersion(v.action) || v.expectedVersion !== undefined, { message: "Thiếu expectedVersion", path: ["expectedVersion"] });

/** Đọc `action` từ đầu vào CHƯA kiểm — chỉ để biết cần quyền nào; không tin tưởng gì khác. */
function docAction(input: unknown): NewsAction | null {
  const a = (input as { action?: unknown } | null)?.action;
  return typeof a === "string" && (NEWS_ACTIONS as readonly string[]).includes(a) ? (a as NewsAction) : null;
}

/**
 * Gửi duyệt / duyệt / trả về / đăng / gỡ / lưu trữ / xoá mềm / khôi phục — quyền theo TỪNG thao tác.
 * AUTH-02: `auth()` + `assertPermission` chạy TRƯỚC mọi validate đầu vào (người không có quyền không nhận được thông báo lỗi schema).
 */
export async function chuyenTrangThai(input: unknown): Promise<KetQuaAction> {
  const action = docAction(input);
  // Action không nhận ra ⇒ vẫn đòi tối thiểu `news:view` trước khi nói "Yêu cầu không hợp lệ".
  const g = await nguoiThaoTac(action ? quyenCuaThaoTac(action) : NEWS_PERM.view);
  if ("error" in g) return { ok: false, error: g.error };
  const parsed = chuyenSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Yêu cầu không hợp lệ" };
  const { id, note, expectedVersion } = parsed.data;
  try {
    const r = await transitionNews(g.p, parsed.data.action, id, { note, expectedVersion });
    lamMoiTinTuc(r.slug, r.slugCu);
    return { ok: true, id: r.id, slug: r.slug, version: r.version, status: r.status };
  } catch (e) {
    return { ok: false, error: loiThanThien(e) };
  }
}

export async function khoiPhucPhienBan(id: string, version: number): Promise<KetQuaAction> {
  // AUTH-02: quyền TRƯỚC validate.
  const g = await nguoiThaoTac(NEWS_PERM.edit);
  if ("error" in g) return { ok: false, error: g.error };
  if (!Number.isInteger(version) || version < 1) return { ok: false, error: "Phiên bản không hợp lệ" };
  try {
    const r = await restoreVersion(g.p, id, version);
    lamMoiTinTuc(r.slug, r.slugCu);
    return { ok: true, id: r.id, slug: r.slug, version: r.version, status: r.status };
  } catch (e) {
    return { ok: false, error: loiThanThien(e) };
  }
}
