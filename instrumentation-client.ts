// Sentry client-side init.
// Next.js 16 + Turbopack auto-loads this file (renamed from
// sentry.client.config.ts per Sentry v10+ contract).
// Docs: https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import { giuTokenXemSom } from "./lib/disc/xem-token-som";
import { cheSauBiMat } from "./lib/observability/che-bi-mat";
import { canhDongYReplay, laThaoTacManRiengTu, tyLeGhiPhien } from "./lib/observability/replay-dong-y";
import { boFragmentTrongSuKien } from "./lib/security/bo-fragment-url";
import {
  locBreadcrumbSentry,
  locSuKienSentry,
} from "./lib/security/che-bi-mat";

// TRƯỚC `Sentry.init` (và độc lập với DSN): trên `/disc/xem#<token>` cất token vào biến trong bộ nhớ rồi xoá fragment khỏi URL — để SDK không bao giờ thấy `location.href` mang token
// (transaction pageload, Replay, breadcrumb). Xem `lib/disc/xem-token-som.ts`.
giuTokenXemSom();

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    // Sample 10% of regular traces. Increase if traffic is low; decrease if billing cap.
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    // Replay always for errors; 10% sessions ONLY with analytics consent (lib/observability/replay-dong-y.ts)
    replaysOnErrorSampleRate: 1.0,
    replaysSessionSampleRate: tyLeGhiPhien(),
    integrations: [
      // SEC-M09: mask toàn bộ text + block media trong Session Replay — chống lộ PII
      // học sinh (vị thành niên)/SĐT-email PH/công nợ lên Sentry. Replay-on-error VẪN
      // capture để chẩn đoán (chỉ nội dung PII bị ẩn, không tắt hẳn replay).
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
        // Bản ghi Replay mang URL trang (rrweb Meta `href`, breadcrumb điều hướng/fetch): bỏ `#fragment` của mọi URL (hồ sơ DISC `/disc/xem#<token>`).
        // Màn DISC / sức khỏe: bỏ luôn thao tác bấm / gõ (nội dung đã chặn bằng `data-sentry-block`).
        beforeAddRecordingEvent: (event) => (laThaoTacManRiengTu(event) ? null : boFragmentTrongSuKien(event)),
      }),
    ],
    // Don't capture noise we can't act on
    ignoreErrors: [
      // Browser extensions / network noise
      "ResizeObserver loop limit exceeded",
      "Non-Error promise rejection captured",
      "Network request failed",
      "Failed to fetch",
      // Common AdBlock/extension errors
      /chrome-extension/,
      /moz-extension/,
    ],
    // Span con (fetch/XHR/navigation) mang `url.full` / `http.url` / `description`: bỏ `#fragment`.
    beforeSendSpan: (span) => boFragmentTrongSuKien(span),
    // TRANSACTION (pageload/navigation) KHÔNG đi qua `beforeSend`: cùng chuỗi che + bỏ fragment (request.url, tên giao dịch, contexts.trace.data, spans, breadcrumbs).
    beforeSendTransaction(event) {
      return locSuKienSentry(cheSauBiMat(boFragmentTrongSuKien(event)));
    },
    beforeSend(event, hint) {
      // Strip PII from URL params if present (e.g. `phone=...`)
      if (event.request?.url) {
        try {
          const url = new URL(event.request.url);
          ["phone", "email", "parentName", "childName"].forEach((p) => {
            if (url.searchParams.has(p)) url.searchParams.set(p, "[REDACTED]");
          });
          event.request.url = url.toString();
        } catch {
          // Ignore parse errors
        }
      }
      // Hai bộ che NỐI TIẾP: bộ che chung (Bearer/Basic, `code=` OAuth trên URL —
      // lib/security/che-bi-mat.ts) rồi bộ che webhook (`?secret=`, `?apiKey=`, `token=`,
      // `Bearer …`; không truyền giá trị env — bí mật server không có trong bundle).
      return locSuKienSentry(cheSauBiMat(boFragmentTrongSuKien(event)));
    },
    beforeBreadcrumb(breadcrumb) {
      return locBreadcrumbSentry(
        cheSauBiMat(boFragmentTrongSuKien(breadcrumb)),
      );
    },
  });
  canhDongYReplay(() => Sentry.getReplay());
}

// Required for App Router navigation tracing
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
