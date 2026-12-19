"use client";
/**
 * ĐÍCH VÀO CỔNG PHỤ HUYNH theo host đang đứng (đọc ở TRÌNH DUYỆT) — dùng cho lời mời «Tài khoản gia đình» («Mở quà trong tài khoản», «Kích hoạt tài khoản»).
 *  - Đích do `urlCongPhuHuynh(host, …)` quyết theo MÔI TRƯỜNG (một nguồn với email); dev/preview/host lạ ⇒ `null` (không dựng link giả).
 *  - Host đọc bằng `useSyncExternalStore` (không dùng `headers()` để khỏi biến trang tĩnh/ISR thành động); máy chủ + lượt hydrate đầu ⇒ `null`.
 * [ĐẢO HF5 §3, Owner 19/12/2026] nút «Khám phá bộ quà tặng» (vào hộp quà Cổng PH) đã GỠ: khối quà dùng «Xem các bộ quà khác» → `/goc-gia-dinh`
 * (`NutXemBoQuaKhac` ở `niem-vui-tiep-theo.tsx`).
 */
import { useSyncExternalStore } from "react";
import { urlCongPhuHuynh, type DuongVaoCong } from "@/lib/email/mau-goc-gia-dinh/duong-dan-cong";

const khongDangKy = () => () => {};
const docHost = () => window.location.hostname;
const docHostMayChu = (): string | null => null;

/** `undefined` = chưa biết host (máy chủ / lượt hydrate đầu); `null` = host không có cổng đã đo; chuỗi = URL vào Cổng PH. */
function useDichCong(duong: DuongVaoCong): string | null | undefined {
  const host = useSyncExternalStore<string | null>(khongDangKy, docHost, docHostMayChu);
  return host === null ? undefined : urlCongPhuHuynh(host, duong);
}

/** URL vào Cổng PH cho host đang đứng; `null` ở máy chủ, lượt hydrate đầu và mọi host không có cổng đã đo. */
export function useUrlCongPhuHuynh(duong: DuongVaoCong): string | null {
  return useDichCong(duong) ?? null;
}
