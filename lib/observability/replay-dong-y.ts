/**
 * Sentry Replay và quyền riêng tư (dùng ở `instrumentation-client.ts`).
 *  - Ghi phiên thường là PHÂN TÍCH: chỉ khi khách đồng ý cookie phân tích. Bản ghi quanh một lỗi (60 giây gần nhất) vẫn giữ để sửa lỗi.
 *  - Màn DISC / sức khỏe: layout của khu bọc thân trang bằng `data-sentry-block` (bộ chọn chặn có sẵn của SDK) ⇒ không ghi nội dung bên trong, kể cả bản ghi lỗi.
 *    Thao tác bấm / gõ đi đường khác (breadcrumb mang nhãn của nút) nên phải bỏ riêng bằng `laThaoTacManRiengTu`.
 */
import { hasConsent, ngheDoiDongY } from "@/lib/cookie-consent";

export const tyLeGhiPhien = (): number => (hasConsent("analytics") ? 0.1 : 0);

export function laThaoTacManRiengTu(suKien: { data?: unknown }): boolean {
  const d = suKien.data as { tag?: unknown; payload?: { category?: unknown } } | null | undefined;
  const loai = d?.tag === "breadcrumb" ? d.payload?.category : null;
  return typeof loai === "string" && loai.startsWith("ui.") && document.querySelector("[data-sentry-block]") !== null;
}

type Replay = { getRecordingMode(): "session" | "buffer" | undefined; stop(): Promise<void> };

/**
 * Dừng ghi phiên khi không còn đồng ý. Gọi NGAY sau `Sentry.init` vì SDK nối tiếp phiên cũ trong sessionStorage bất kể tỉ lệ mới, rồi gọi lại mỗi lần
 * lựa chọn đổi. Dừng hẳn tới lần tải trang sau (bật lại bộ đệm lỗi ngay thì SDK có thể tự lấy mẫu lại theo tỉ lệ lúc khởi tạo).
 */
export function canhDongYReplay(layReplay: () => Replay | undefined): void {
  const xet = () => {
    const r = layReplay();
    if (r?.getRecordingMode() === "session" && !hasConsent("analytics")) void r.stop();
  };
  xet();
  ngheDoiDongY(xet);
}
