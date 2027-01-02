import "server-only";
// Đọc/ghi cấu hình ở bảng sẵn có `IntegrationConfig` (không cần migration).
// Cố ý KHÔNG dùng `setGlobalSetting`: hàm đó chép nguyên giá trị vào AuditLog.

import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit/audit-log";
import { cauHinhSchema, cheBiMat, docCauHinhTho, PROVIDER_AGENT, type CauHinhAgent } from "./cau-hinh";

export async function docCauHinh(): Promise<CauHinhAgent> {
  const dong = await db.integrationConfig.findUnique({ where: { provider: PROVIDER_AGENT } });
  return docCauHinhTho(dong?.settings);
}

export async function ghiCauHinh(moi: CauHinhAgent, nguoi: { id: string; name: string }): Promise<void> {
  const sach = cauHinhSchema.parse(moi);
  const cu = await docCauHinh();
  await db.integrationConfig.upsert({
    where: { provider: PROVIDER_AGENT },
    create: { provider: PROVIDER_AGENT, isEnabled: true, settings: sach as never },
    update: { settings: sach as never },
  });
  await writeAudit({
    actor: nguoi,
    module: "settings",
    entityType: "IntegrationConfig",
    entityId: PROVIDER_AGENT,
    action: "UPDATE",
    oldValues: cheBiMat(cu),
    newValues: cheBiMat(sach),
  });
}
