"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkPermission } from "@/lib/auth/check-permission";
import { passesScope, scopedDb } from "@/lib/db-scope";
import { randomUUID } from "node:crypto";
import { nangDoNhanVienGhiNhan } from "@/lib/goc-gia-dinh/server/dong-y";
import { yeuCauTuVanSchema } from "@/lib/lead/yeu-cau-tu-van";

/**
 * Nhân viên ghi nhận «phụ huynh trực tiếp yêu cầu tư vấn» cho lead mới chỉ nhận quà (OD-04) ⇒ lead quay lại tuyển sinh và được chia như lead mới.
 * Giao diện do lượt tích hợp làm; đây là cửa backend.
 */
export async function ghiNhanYeuCauTuVanAction(leadId: string, input: unknown): Promise<{ ok: boolean; error?: string }> {
  const session = await auth();
  if (!session?.user) return { ok: false, error: "Chưa đăng nhập" };
  if (!(await checkPermission("leads:edit"))) return { ok: false, error: "Không có quyền" };
  const khai = yeuCauTuVanSchema.safeParse(input);
  if (!khai.success) return { ok: false, error: khai.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };

  const actor = await resolveActor(session.user.id);
  const lead = await scopedDb(actor).lead.findFirst({
    where: { id: String(leadId), deletedAt: null },
    select: { id: true, centerId: true, assignedToId: true },
  });
  if (!lead || !passesScope("Lead", lead, actor)) return { ok: false, error: "Lead không tồn tại" };
  // Người chỉ được xem lead của mình thì không khai hộ lead người khác.
  if (!(await checkPermission("leads:view-all", { centerId: lead.centerId })) && lead.assignedToId !== session.user.id) {
    return { ok: false, error: "Bạn không có quyền ghi nhận cho lead này" };
  }

  const nang = await nangDoNhanVienGhiNhan({
    maLuot: randomUUID(),
    leadId: lead.id,
    khai: khai.data,
    actorId: session.user.id,
    actorName: session.user.name ?? "Nhân viên",
    coSoKhachChon: null,
    now: new Date(),
  });
  if (!nang) return { ok: false, error: "Lead này đã được phép tư vấn — không cần ghi nhận thêm." };
  revalidatePath("/leads");
  revalidatePath(`/leads/${lead.id}`);
  return { ok: true };
}
