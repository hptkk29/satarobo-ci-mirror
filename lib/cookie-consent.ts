// Cookie consent helpers — NĐ 13/2023/NĐ-CP compliance
// Stores user consent in localStorage with version stamp.
// Bump CONSENT_VERSION when consent terms change to force re-prompt.

export const CONSENT_VERSION = "2026-05-17";
export const CONSENT_STORAGE_KEY = "satarobo:consent:v1";
export const CONSENT_COOKIE_NAME = "satarobo-consent";

export type ConsentCategory = "necessary" | "analytics" | "marketing";

export type ConsentState = {
  version: string;
  acceptedAt: string; // ISO timestamp
  categories: Record<ConsentCategory, boolean>;
};

const DEFAULT_DENIED: ConsentState["categories"] = {
  necessary: true, // always granted (essential cookies)
  analytics: false,
  marketing: false,
};

const DEFAULT_GRANTED: ConsentState["categories"] = {
  necessary: true,
  analytics: true,
  marketing: true,
};

/** Read consent state from localStorage. Returns null if not consented or expired. */
export function readConsent(): ConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConsentState;
    if (parsed.version !== CONSENT_VERSION) return null; // version mismatch → re-prompt
    return parsed;
  } catch {
    return null;
  }
}

/** Lựa chọn cookie như MÁY CHỦ đọc được. `lienHe`: khách đồng ý tiếp thị theo câu chữ có nói SĐT/email được mã hoá một chiều gửi Meta. */
export type DongYCookie = { analytics: boolean; marketing: boolean; lienHe: boolean };

/**
 * Đọc lựa chọn từ chuỗi cookie (header `cookie` hoặc `document.cookie`). null = chưa chọn hoặc hỏng ⇒ nơi gọi phải coi là KHÔNG đồng ý.
 * Cookie ghi trước 02/01/2027 không có `lienHe`: vẫn là đồng ý tiếp thị, nhưng chưa được gửi SĐT/email.
 */
export function docDongYCookie(chuoiCookie: string | null | undefined): DongYCookie | null {
  const m = new RegExp(`(?:^|;\\s*)${CONSENT_COOKIE_NAME}=([^;]*)`).exec(chuoiCookie ?? "");
  if (!m) return null;
  try {
    const v: unknown = JSON.parse(decodeURIComponent(m[1]!));
    if (typeof v !== "object" || v === null) return null;
    const { analytics, marketing, lienHe } = v as Record<string, unknown>;
    if (typeof analytics !== "boolean" || typeof marketing !== "boolean") return null;
    return { analytics, marketing, lienHe: marketing && lienHe === true };
  } catch {
    return null;
  }
}

/** Persist consent state and broadcast a `consent-change` event for live listeners. */
export function writeConsent(categories: ConsentState["categories"]): ConsentState {
  const state: ConsentState = {
    version: CONSENT_VERSION,
    acceptedAt: new Date().toISOString(),
    categories,
  };
  if (typeof window !== "undefined") {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(state));
    // Also set a cookie so server-side can read it (for SSR/middleware decisions).
    // Expires in 12 months — also document this retention in Privacy policy.
    const maxAge = 60 * 60 * 24 * 365;
    document.cookie = `${CONSENT_COOKIE_NAME}=${encodeURIComponent(
      JSON.stringify(categories.marketing ? { ...categories, lienHe: true } : categories),
    )}; max-age=${maxAge}; path=/; samesite=lax`;
    window.dispatchEvent(new CustomEvent("consent-change", { detail: state }));
  }
  return state;
}

export function acceptAll() {
  return writeConsent(DEFAULT_GRANTED);
}

export function rejectAll() {
  return writeConsent(DEFAULT_DENIED);
}

export function hasConsent(category: ConsentCategory): boolean {
  const c = readConsent();
  if (!c) return false;
  return c.categories[category] === true;
}

/** Gọi `fn` mỗi khi lựa chọn cookie đổi, ở tab này (`consent-change`) hoặc tab khác (`storage`). Trả hàm gỡ. */
export function ngheDoiDongY(fn: () => void): () => void {
  window.addEventListener("consent-change", fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener("consent-change", fn);
    window.removeEventListener("storage", fn);
  };
}

/** Clear consent — used in Privacy Center "Withdraw consent" button. */
export function clearConsent() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(CONSENT_STORAGE_KEY);
  document.cookie = `${CONSENT_COOKIE_NAME}=; max-age=0; path=/`;
  window.dispatchEvent(new CustomEvent("consent-change", { detail: null }));
}
