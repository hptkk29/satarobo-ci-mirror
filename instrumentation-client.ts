// Sentry client-side init.
// Next.js 16 + Turbopack auto-loads this file (renamed from
// sentry.client.config.ts per Sentry v10+ contract).
// Docs: https://docs.sentry.io/platforms/javascript/guides/nextjs/
//
// Cùng luật với server (sự cố P0 30/11/2026): không thu ở nguồn, cửa ra ALLOWLIST (`lib/security/loc-gui-sentry.ts`)
// rồi hai bộ che cũ trên MỌI hook, mỗi hook tự bắt lỗi và KHÔNG GỬI, chốt cuối `beforeSendEvent`.
//
// ⛔ SESSION REPLAY TẮT Ở NGUỒN. `replay_event` và bản ghi DOM đi THẲNG ở transport, không qua `beforeSend` hay bất kỳ
// hook nào ở trên; chúng mang URL đầy đủ kèm query (`urls`, `Meta.href`), và `maskAllText` không che `href`.
// Không lọc được thì không thu.
// SEC-M09 CŨ («mask chữ + chặn media, KHÔNG tắt replay») ĐÃ BỊ THAY ngày 30/11/2026: Owner duyệt TẮT Replay
// (coordinator chuyển lời, Decision 04/06). Che chữ không đóng được đường URL.
// ⛔ BẬT LẠI cần Owner duyệt riêng + đánh giá quyền riêng tư (privacy review) + phép đo trên trình duyệt thật.
// Ca canh: [SBC-02], [SBC-06], [SBC-20] trong `lib/security/loc-gui-sentry.client.test.ts`.

import * as Sentry from "@sentry/nextjs";
import { cheSauBiMat } from "./lib/observability/che-bi-mat";
import { locBreadcrumbSentry, locSuKienSentry } from "./lib/security/che-bi-mat";
import { chanVanChuyen, chotCuoiTruocKhiGui, locBreadcrumbGui, locDscGui, locSpanGui, locSuKienGui, tuocSpan } from "./lib/security/loc-gui-sentry";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    // Sample 10% of regular traces. Increase if traffic is low; decrease if billing cap.
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    sendDefaultPii: false,
    sendClientReports: false,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    integrations: (macDinh) => [
      // Breadcrumb `console` mang nguyên đối tượng của app; breadcrumb DOM mang bộ chọn kèm aria-label/title/alt
      // (tên học viên trên nút bấm) ⇒ KHÔNG THU. Giữ fetch/xhr/history, URL của chúng đi qua allowlist.
      // `BrowserSession` cũng không thu: envelope session mang định danh người dùng và không đi qua hook lọc nào.
      ...macDinh.filter((i) => !["Breadcrumbs", "BrowserSession"].includes(i.name)),
      Sentry.breadcrumbsIntegration({ console: false, dom: false }),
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
    beforeSend(event, hint) {
      try {
        hint.attachments = [];
        // Allowlist trước, rồi hai bộ che NỐI TIẾP: bộ che webhook (`?secret=`, `?apiKey=`, `token=`, `Bearer …`;
        // không truyền giá trị env — bí mật server không có trong bundle) rồi bộ che chung
        // (Bearer/Basic, `code=` OAuth trên URL — lib/security/che-bi-mat.ts).
        return locSuKienSentry(cheSauBiMat(locSuKienGui(event)));
      } catch {
        return null;
      }
    },
    // Transaction pageload/navigation mang URL trang ⇒ phải tự lọc, `beforeSend` không thấy chúng.
    beforeSendTransaction(event, hint) {
      try {
        hint.attachments = [];
        return cheSauBiMat(locSuKienGui(event));
      } catch {
        return null;
      }
    },
    // Gồm cả span đứng riêng (INP/CLS/LCP) vốn không đi qua hai hook trên.
    beforeSendSpan(span) {
      try {
        return cheSauBiMat(locSpanGui(span));
      } catch {
        // Trả `null` thì SDK giữ span GỐC ⇒ phải trả span đã tước.
        return tuocSpan(span);
      }
    },
    beforeBreadcrumb(breadcrumb) {
      try {
        const ban = locBreadcrumbGui(breadcrumb); // BẢN SAO: không bộ che nào được chạm đối tượng của app
        if (!ban) return null;
        return locBreadcrumbSentry(cheSauBiMat(ban));
      } catch {
        return null;
      }
    },
  });
  // CỬA PHONG BÌ, mặc định CHẶN: chỉ event/transaction/span được rời máy; session, client_report, attachment, replay và
  // mọi loại chưa chứng minh an toàn bị bỏ ngay tại transport.
  chanVanChuyen(Sentry.getClient());
  // CHỐT CUỐI cho MỌI sự kiện, kể cả sự kiện nội bộ của SDK vốn bỏ qua mọi hook ở trên.
  Sentry.getClient()?.on("beforeSendEvent", (event, hint) => chotCuoiTruocKhiGui(event, hint));
  // Tên giao dịch còn đi trong header envelope và header `baggage` gắn vào request của app.
  Sentry.getClient()?.on("createDsc", (dsc) => {
    try {
      locDscGui(dsc);
    } catch {
      delete dsc.transaction;
    }
  });
}

// Required for App Router navigation tracing
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
