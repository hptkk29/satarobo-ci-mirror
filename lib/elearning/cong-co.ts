import { ActionError, type ActionConfig } from "@/lib/actions/factory";
import { isElearningEnabled } from "@/lib/flags";

/**
 * CỔNG CỜ `ELEARNING_ENABLED` Ở PHÍA MÁY CHỦ cho Server Action của khu đào tạo NỘI BỘ (W18 FF-1 B / FF-7 «cô lập khi OFF»).
 *
 * Vì sao cần: cờ OFF thì host e-learning bounce, trang/route/cron/API đều gác — nhưng Server Action là endpoint riêng, gọi thẳng được bằng
 * action ID. Không có cổng này thì người có phiên + quyền `elearning:*` vẫn GHI được khi cờ OFF, và tắt cờ để rollback không dừng được ghi.
 *
 * Quy ước — CHÉP NGUYÊN khuôn `gacCoOnline` (`lib/elearning-online/cong-co.ts`), chỉ đổi cờ:
 *  - Cờ OFF (mọi giá trị khác đúng chuỗi `"true"`) ⇒ `ActionError("NOT_FOUND", "Tính năng chưa được bật")`. Handler KHÔNG chạy ⇒ không đọc/ghi DB
 *    trong handler, không ghi audit, không revalidate.
 *  - Thứ tự: `auth()` → `resolveActor` → zod → `can()` → CỜ → handler. Cổng đặt NGAY ĐẦU handler nên đứng sau `can()`: người không có quyền vẫn
 *    nhận PERMISSION_DENIED, không dò được trạng thái cờ.
 *  - Cờ ON ⇒ HÀNH VI Y NGUYÊN (bọc chỉ chèn một lệnh kiểm ở đầu handler; schema/quyền/audit/revalidate giữ nguyên tham chiếu).
 *
 * Đặt ở tầng BINDING (`app/(elearning)/elearning/**\/_actions.ts`: `defineAction(gacCoNoiBo(cfg))`), KHÔNG ở `lib/actions/factory.ts` (đường ống chung
 * của module khác, kể cả tiền) và không ở từng `cauHinh*` (test DB hiện có gọi thẳng `runAction(cauHinhX)` không đặt cờ).
 * Tệp này thuộc miền Nội bộ: KHÔNG import `lib/elearning-online` (lưới `tests/elearning/online-tach-bach.test.ts`).
 * Lưới chống trôi: `tests/elearning/noi-bo-co-server.test.ts`.
 */

/** Ném khi cờ OFF. Gọi ở ĐẦU handler. */
export function assertElearningEnabled(): void {
  if (!isElearningEnabled()) throw new ActionError("NOT_FOUND", "Tính năng chưa được bật");
}

/** Bọc một cấu hình action: chèn `assertElearningEnabled()` trước handler gốc. Không đổi schema/quyền/audit. */
export function gacCoNoiBo<I, T>(cfg: ActionConfig<I, T>): ActionConfig<I, T> {
  return {
    ...cfg,
    handler: async (ctx) => {
      assertElearningEnabled();
      return cfg.handler(ctx);
    },
  };
}
