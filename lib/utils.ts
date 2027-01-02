import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * PS-v3 — 28 tên text style `pub-<tên>` (khối `pub` trong `@theme inline` của app/globals.css: `--text-pub-<tên>`).
 * KHÔNG import từ `lib/public-site/tokens.ts` (server-only ⇒ client import là build đỏ, S-6): chép chữ, lưới `lib/utils-cn-pub.test.ts` canh khớp `PUB_KIEU_CHU`.
 * Vì sao cần: tailwind-merge 3.5.0 coi `text-pub-<cỡ>` và `text-pub-<màu>` cùng một nhóm nên lớp đứng sau XOÁ lớp đứng trước
 * (gọi `cn` với một cỡ chữ pub rồi một màu pub thì mất cỡ chữ). Khai `text-pub-<tên style>` là cỡ chữ; các `text-pub-*` còn lại vẫn rơi vào nhóm màu mặc định.
 */
const CO_CHU_PUB = [
  "pub-hero", "pub-d1", "pub-d2", "pub-h1", "pub-h2", "pub-h3", "pub-h4",
  "pub-num", "pub-price", "pub-hero-m", "pub-d1-m", "pub-d2-m", "pub-h1-m", "pub-lead",
  "pub-body-l", "pub-body", "pub-body-sb", "pub-small", "pub-small-sb", "pub-label", "pub-caption",
  "pub-eyebrow", "pub-nav", "pub-btn", "pub-btn-l", "pub-title", "pub-title-l", "pub-mono",
] as const;

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: [...CO_CHU_PUB] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(amount);
}

/** Mask phone: 09xxxxxxx20 → 09xxxxx20 */
export function maskPhone(phone: string): string {
  if (phone.length < 6) return phone;
  const visible = 3;
  return phone.slice(0, visible) + "x".repeat(phone.length - visible * 2) + phone.slice(-visible);
}

/** Mask email: abc@gmail.com → ab*@gmail.com */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain || local.length <= 2) return email;
  return local.slice(0, 2) + "*".repeat(local.length - 2) + "@" + domain;
}

// formatPhoneVn + generateGoogleMapsUrl đã xóa (dead export, 0 usage — LIB-15).
