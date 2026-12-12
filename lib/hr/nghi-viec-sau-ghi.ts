// lib/hr/nghi-viec-sau-ghi.ts — việc phải làm SAU KHI một hồ sơ chuyển sang nghỉ việc, cho đường nhập Excel hàng loạt.
// Đường sửa từng người (`app/(admin)/admin/nhan-su/actions.ts`) đã khoá tài khoản + đóng lịch ca; nhập Excel trước đây chỉ đổi `status`
// ⇒ người nghỉ vẫn đăng nhập được và còn khung ca / ô ca tương lai. Cùng luật, cùng mã audit (DEACTIVATE_ON_OFFBOARD, CLOSE_SCHEDULE_ON_OFFBOARD).
// Best-effort có chủ đích như đường cũ: hồ sơ đã ghi xong; hỏng thì để lại AuditLog *_FAILED cho người rà, không làm hỏng cả lượt nhập.
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit/audit-log";
import { dongLichKhiNghiViec } from "@/lib/cham-cong/nghi-viec-lich-db";

type NguoiLam = { id: string; name: string };

export async function xuLySauNghiViec(employeeId: string, nguoiLam: NguoiLam, now: Date = new Date()): Promise<void> {
  const tk = await db.user.findFirst({ where: { employeeId }, select: { id: true, isActive: true } });
  if (!tk) return;
  if (tk.isActive) {
    try {
      await db.$transaction(async (tx) => {
        await tx.user.update({ where: { id: tk.id }, data: { isActive: false, tokenVersion: { increment: 1 } } });
        await writeAudit({
          tx,
          actor: nguoiLam,
          module: "hr",
          entityType: "User",
          entityId: tk.id,
          action: "DEACTIVATE_ON_OFFBOARD",
          oldValues: { isActive: true },
          newValues: { isActive: false },
          reason: "Nghỉ việc (nhập Excel) — khoá tài khoản, cắt phiên",
        });
      });
    } catch (err) {
      console.error("[nhan-su/import] không khoá được tài khoản khi nghỉ việc:", err);
      await writeAudit({ actor: nguoiLam, module: "hr", entityType: "Employee", entityId: employeeId, action: "DEACTIVATE_ON_OFFBOARD_FAILED", newValues: { loi: err instanceof Error ? err.name : "unknown" }, reason: "Không khoá được tài khoản khi nhân sự nghỉ việc (nhập Excel) — cần xử lý tay" }).catch(() => undefined);
    }
  }
  try {
    const da = await dongLichKhiNghiViec(tk.id, now);
    await writeAudit({ actor: nguoiLam, module: "hr", entityType: "Employee", entityId: employeeId, action: "CLOSE_SCHEDULE_ON_OFFBOARD", newValues: da, reason: "Nghỉ việc (nhập Excel) — đóng khung ca, huỷ ô ca tương lai" });
  } catch (err) {
    console.error("[nhan-su/import] không đóng được lịch ca khi nghỉ việc:", err);
    await writeAudit({ actor: nguoiLam, module: "hr", entityType: "Employee", entityId: employeeId, action: "CLOSE_SCHEDULE_ON_OFFBOARD_FAILED", newValues: { loi: err instanceof Error ? err.name : "unknown" }, reason: "Không đóng được lịch ca khi nghỉ việc (nhập Excel) — cần xử lý tay" }).catch(() => undefined);
  }
}
