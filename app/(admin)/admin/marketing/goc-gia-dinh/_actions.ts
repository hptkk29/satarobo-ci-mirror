"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkPermission } from "@/lib/auth/check-permission";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { KHOA_CAU_HINH_QUA, QUYEN_SUA_GOC_GIA_DINH, cauHinhQuaSchema, kiemMaMon } from "@/lib/goc-gia-dinh/cau-hinh/hinh";
import { CATALOG_QUA } from "@/lib/goc-gia-dinh/qua/catalog";
import { setGlobalSettingQuyenRieng } from "@/lib/settings/service";

const dauVao = z.object({
  cauHinh: cauHinhQuaSchema,
  lyDo: z.string().trim().min(5, "Nhập lý do thay đổi (tối thiểu 5 ký tự)").max(500),
});

export type KetQuaLuuCauHinhQua = { ok: true } | { ok: false; error: string };

/**
 * Lưu cấu hình bộ quà. Ghi qua `setGlobalSettingQuyenRieng` — cùng thân ghi với màn Cấu hình vận hành (đòi lý do, kiểm giá trị,
 * ghi AuditLog giá trị cũ → mới, xoá nhớ đệm), chỉ khác cổng người ghi: quyền RIÊNG `goc-gia-dinh:manage` (Marketing Hội sở + Quản trị tối cao,
 * Owner 23/12/2026), KHÔNG `settings:edit`. Cấu hình chỉ chứa thứ bị TẮT nên không lời gọi nào bật được món `bat: false`.
 */
export async function luuCauHinhQuaAction(input: unknown): Promise<KetQuaLuuCauHinhQua> {
  const session = await auth();
  if (!session?.user) return { ok: false, error: "Chưa đăng nhập" };
  if (!isGocGiaDinhV2Enabled()) return { ok: false, error: "Tính năng chưa bật." };
  // Quyền đứng TRƯỚC phép kiểm đầu vào: người không được sửa không nhận lại câu lỗi nào nói về dữ liệu.
  if (!(await checkPermission(QUYEN_SUA_GOC_GIA_DINH))) return { ok: false, error: "Bạn không có quyền sửa cấu hình này" };

  const parsed = dauVao.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const la = kiemMaMon(parsed.data.cauHinh, CATALOG_QUA);
  if (la.length > 0) return { ok: false, error: `Không có món quà nào mang mã ${la.join(", ")} — tải lại trang rồi thử lại` };

  const actor = await resolveActor(session.user.id);
  const kq = await setGlobalSettingQuyenRieng(actor, {
    key: KHOA_CAU_HINH_QUA,
    quyenDaKiem: QUYEN_SUA_GOC_GIA_DINH,
    value: parsed.data.cauHinh,
    reason: parsed.data.lyDo,
    actorName: session.user.name ?? session.user.email ?? session.user.id,
  });
  if (!kq.ok) return { ok: false, error: kq.error.message };

  revalidatePath("/admin/marketing/goc-gia-dinh");
  return { ok: true };
}
