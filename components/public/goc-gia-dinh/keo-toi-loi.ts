/**
 * Đưa chỗ báo lỗi / ô sai vào giữa vùng nhìn rồi đặt tiêu điểm (QA TB-1, TB-3: câu lỗi dựng ngoài vùng nhìn thì người dùng thấy như
 * không có gì xảy ra). Chỉ gọi khi một lượt BẤM GỬI hỏng — không gọi khi lỗi đổi trong lúc đang gõ (giành con trỏ).
 */
import { useCallback, useEffect, useRef, useState } from "react";

export function keoToiLoi(el: HTMLElement | null | undefined): void {
  if (!el) return;
  if (!el.matches("a[href],button,input,select,textarea,[tabindex]")) el.tabIndex = -1;
  el.focus({ preventScroll: true });
  el.scrollIntoView?.({ block: "center" });
}

/** `const baoHong = useKeoToiLoi(() => ref.current)` — gọi `baoHong()` sau khi đặt lỗi; việc kéo chạy SAU khi màn đã vẽ lỗi. */
export function useKeoToiLoi(tim: () => HTMLElement | null | undefined): () => void {
  const [lan, setLan] = useState(0);
  const timRef = useRef(tim);
  useEffect(() => {
    timRef.current = tim;
  });
  useEffect(() => {
    if (lan > 0) keoToiLoi(timRef.current());
  }, [lan]);
  return useCallback(() => setLan((n) => n + 1), []);
}
