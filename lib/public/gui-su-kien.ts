/**
 * Gửi sự kiện của form sang Meta / Google: hỏi lại đồng ý ĐÚNG LÚC GỬI. `fbq` / `gtag` đã nạp thì còn nguyên trên trang sau khi khách rút đồng ý,
 * nên «có hàm» không có nghĩa là «được gửi». Đường riêng tư cũng bỏ: Pixel đang bị thu hồi sẽ giữ sự kiện lại rồi gửi bù khi được cấp lại.
 */
import { hasConsent } from "@/lib/cookie-consent";
import { laDuongRiengTu } from "@/lib/disc/rieng-tu-duong-dan";

const duocGui = (loai: "analytics" | "marketing") => hasConsent(loai) && !laDuongRiengTu(window.location.pathname, window.location.hostname);

export function guiMeta(...thamSo: unknown[]): void {
  if (duocGui("marketing") && typeof window.fbq === "function") window.fbq(...thamSo);
}

export function guiGa(...thamSo: unknown[]): void {
  if (duocGui("analytics") && typeof window.gtag === "function") window.gtag(...thamSo);
}
