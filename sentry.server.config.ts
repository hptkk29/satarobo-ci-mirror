// Sentry server-side init (Node runtime — pages/api, app router server actions, RSC).
// Docs: https://docs.sentry.io/platforms/javascript/guides/nextjs/
//
// HAI LỚP (sự cố P0 30/11/2026 — mật khẩu, cookie phiên, bí mật trên URL đã đi nguyên văn sang Sentry):
//   1. KHÔNG THU Ở NGUỒN: không thân, cookie, query, IP, biến cục bộ, log console, tệp đính kèm.
//   2. CỬA RA ALLOWLIST (`lib/security/loc-gui-sentry.ts`) rồi hai bộ che cũ, trên MỌI hook.
// Mỗi hook TỰ BẮT LỖI và KHÔNG GỬI. Để lỗi văng ra thì SDK gửi một sự kiện nội bộ BỎ QUA mọi hook ⇒ còn chốt cuối `beforeSendEvent`.

import * as Sentry from "@sentry/nextjs";
import { cheSauBiMat } from "./lib/observability/che-bi-mat";
import { locBreadcrumbSentry, locSuKienSentry } from "./lib/security/che-bi-mat";
import { chanVanChuyen, chotCuoiTruocKhiGui, locBreadcrumbGui, locDscGui, locSpanGui, locSuKienGui, tuocSpan } from "./lib/security/loc-gui-sentry";

// ⛔ CHỈ `SENTRY_DSN`. Không dự phòng sang `NEXT_PUBLIC_SENTRY_DSN`: giá trị đó bị NHÚNG lúc build vào cả bundle
// server, nên xoá biến lúc chạy không tắt được gì (diễn tập 30/11/2026). Vắng hoặc rỗng `SENTRY_DSN` ⇒ tắt.
const dsn = process.env.SENTRY_DSN;
// Che bí mật (`?secret=` / header `x-webhook-secret` của webhook, `x-api-key`, `?apiKey=`...)
// ở MỌI đường ra: lỗi, giao dịch, span, breadcrumb — xem lib/observability/che-bi-mat.ts.

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    // Don't send detailed Prisma queries with PII to Sentry
    sendDefaultPii: false,
    sendClientReports: false,
    includeLocalVariables: false,
    integrations: (macDinh) => [
      // ⛔ `Console`: gom mọi `console.*` của app (kèm nguyên đối tượng) thành breadcrumb ⇒ KHÔNG THU.
      // `ProcessSession` (và phiên theo yêu cầu ở `Http`) KHÔNG THU: envelope session không đi qua hook lọc nào.
      // Hai tích hợp còn lại khai lại bên dưới với cấu hình của mình.
      ...macDinh.filter((i) => !["Console", "Http", "ProcessSession", "RequestData"].includes(i.name)),
      // ⛔ KHÔNG bỏ `maxIncomingRequestBodySize: "none"`. Mặc định của SDK là "medium": chụp thân MỌI yêu cầu tới rồi
      // gắn vào event lỗi và transaction ⇒ mật khẩu + SĐT đi nguyên văn.
      // (Sentry v10+ tự auto-trace HTTP — không cần option `tracing`.)
      Sentry.httpIntegration({ maxIncomingRequestBodySize: "none", trackIncomingRequestsAsSessions: false }),
      Sentry.requestDataIntegration({ include: { cookies: false, data: false, query_string: false, ip: false, headers: true, url: true } }),
      // Prisma integration auto-instruments query spans
      // Sentry.prismaIntegration() — enable manually if needed
    ],
    beforeSend(event, hint) {
      try {
        hint.attachments = [];
        // Allowlist trước, rồi hai bộ che NỐI TIẾP, không thay nhau: bộ che webhook (secret webhook, x-api-key) rồi bộ
        // che chung (Bearer/Basic, tham số OAuth, khoá nhạy cảm theo tên — lib/security/che-bi-mat.ts).
        return locSuKienSentry(cheSauBiMat(locSuKienGui(event)));
      } catch {
        return null;
      }
    },
    // Hai hook dưới KHÔNG đi qua `beforeSend` ⇒ phải tự lọc.
    beforeSendTransaction(event, hint) {
      try {
        hint.attachments = [];
        return cheSauBiMat(locSuKienGui(event));
      } catch {
        return null;
      }
    },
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
  // Tên giao dịch còn đi trong HEADER envelope (và header `baggage`) qua Dynamic Sampling Context — không hook beforeSend*
  // nào thấy. `emit` không bọc try/catch: lỗi ở đây văng thẳng vào mã đang gọi.
  Sentry.getClient()?.on("createDsc", (dsc) => {
    try {
      locDscGui(dsc);
    } catch {
      delete dsc.transaction;
    }
  });
}
