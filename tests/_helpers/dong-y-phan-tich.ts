import { CONSENT_COOKIE_NAME } from "../../lib/cookie-consent";

/** Chỉ đặt cookie lựa chọn, không chạm localStorage (nhiều ca soi kho trình duyệt). */
export function datDongYPhanTich(analytics = true): void {
  document.cookie = `${CONSENT_COOKIE_NAME}=${encodeURIComponent(JSON.stringify({ necessary: true, analytics, marketing: false }))}; path=/`;
}
