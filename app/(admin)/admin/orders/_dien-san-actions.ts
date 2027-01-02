"use server";

// Điền sẵn form tạo đơn khi sale đổi phiếu lead / chọn học viên (20/12/2026). Gác như `createOrderManualAction`: đăng nhập + `orders:create`.
import { z } from "zod";
import { auth } from "@/lib/auth";
import { checkPermission, canViewLeadPii } from "@/lib/auth/check-permission";
import { writeAudit } from "@/lib/audit/audit-log";
import { resolveActor } from "@/lib/auth/actor";
import { docDienSanDon } from "@/lib/orders/dien-san-don";
import { DIEN_SAN_TRONG, type DienSanDon } from "@/lib/orders/dien-san-don-kieu";

const dauVao = z.object({
  leadId: z.string().min(1).nullable(),
  studentIds: z.array(z.string().min(1)).max(20),
  leadChildIds: z.array(z.string().min(1)).max(20),
});

export async function layDienSanDonAction(input: unknown): Promise<DienSanDon> {
  const session = await auth();
  if (!session?.user?.id) return DIEN_SAN_TRONG;
  if (!(await checkPermission("orders:create"))) return DIEN_SAN_TRONG;
  const p = dauVao.safeParse(input);
  if (!p.success) return DIEN_SAN_TRONG;
  const [canManageAll, xemPii, xemPiiLead, actor] = await Promise.all([
    checkPermission("orders:manage"),
    checkPermission("orders:view-pii"),
    canViewLeadPii(),
    resolveActor(session.user.id),
  ]);
  const ra = await docDienSanDon({ actor, userId: session.user.id, canManageAll, xemPii, xemPiiLead, ...p.data });
  // CCCD ra khỏi máy chủ ở dạng đầy đủ ⇒ để vết (ai, hồ sơ nào) — KHÔNG ghi giá trị.
  if (ra.giaDinh.cccd || Object.values(ra.con).some((c) => c.cccd)) {
    const [entityType, entityId] = p.data.leadId ? ["Lead", p.data.leadId] : ["Student", p.data.studentIds[0] ?? ""];
    await writeAudit({
      actor: { id: session.user.id, name: session.user.name ?? session.user.email ?? "" },
      module: "order",
      entityType: entityType!,
      entityId: entityId!,
      action: "PII_CCCD_PREFILL",
    });
  }
  return ra;
}
