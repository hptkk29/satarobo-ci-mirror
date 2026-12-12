import { ActionError, type ActionConfig } from "@/lib/actions/factory";
import { isElearningOnlineEnabled } from "@/lib/flags";

/**
 * CỔNG CỜ `ELEARNING_ONLINE_ENABLED` Ở PHÍA MÁY CHỦ cho Server Action của khu E-learning Online (FLAG-AUDIT L6).
 *
 * Vì sao cần: `vaoTrangOnline` (trang) và menu chỉ che GIAO DIỆN. Server Action là endpoint riêng, chạy trước khi trang render — ẩn màn mà để action mở thì ai có phiên + quyền
 * `onl:*` và biết id action vẫn ghi được khi cờ OFF.
 *
 * Quy ước:
 *  - Cờ OFF ⇒ `ActionError("NOT_FOUND", "Tính năng chưa được bật")` — CÙNG dạng với `lib/elearning/eval-link.ts` (cờ riêng EL-21). Không có tác dụng phụ: handler không chạy.
 *  - Thứ tự: `auth()` → zod → `can()` → CỜ → handler (cổng đặt NGAY ĐẦU handler nên đứng sau `can()`; người không có quyền vẫn nhận PERMISSION_DENIED, không dò được trạng thái cờ).
 *  - Gác CẢ action ĐỌC (xem trước phát hành, lịch sử quyền, tìm ứng viên, đọc câu để sửa, đọc bài làm…): chúng trả họ tên/đáp án/bài làm của học viên và khi cờ OFF
 *    không còn giao diện nào gọi chúng ⇒ không có người dùng hợp lệ nào bị chặn oan.
 *  - Cờ ON ⇒ HÀNH VI Y NGUYÊN (bọc chỉ chèn một lệnh kiểm ở đầu handler).
 *
 * Đặt ở tầng BINDING (`_actions.ts`) chứ không ở `lib/actions/factory.ts` (đường ống chung của module khác, kể cả tiền) và không ở từng `cauHinh*` (test DB hiện có gọi thẳng
 * `runAction(cauHinhX)` không đặt cờ).
 */

/** Ném khi cờ OFF. Gọi ở ĐẦU handler / ở đầu hàm ghi. */
export function assertOnlineEnabled(): void {
  if (!isElearningOnlineEnabled()) throw new ActionError("NOT_FOUND", "Tính năng chưa được bật");
}

/** Bọc một cấu hình action: chèn `assertOnlineEnabled()` trước handler gốc. Không đổi schema/quyền/audit. */
export function gacCoOnline<I, T>(cfg: ActionConfig<I, T>): ActionConfig<I, T> {
  return {
    ...cfg,
    handler: async (ctx) => {
      assertOnlineEnabled();
      return cfg.handler(ctx);
    },
  };
}
