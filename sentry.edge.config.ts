// Sentry edge runtime init — for middleware (proxy.ts) + edge routes.
// Limited Sentry features in edge runtime.
// Docs: https://docs.sentry.io/platforms/javascript/guides/nextjs/
//
// Cùng luật với `sentry.server.config.ts`: không thu ở nguồn, cửa ra ALLOWLIST (`lib/security/loc-gui-sentry.ts`),
// mỗi hook tự bắt lỗi và KHÔNG GỬI.

import * as Sentry from "@sentry/nextjs";
import { cheSauBiMat } from "./lib/observability/che-bi-mat";
import { locBreadcrumbSentry, locSuKienSentry } from "./lib/security/che-bi-mat";
import { chanVanChuyen, chotCuoiTruocKhiGui, locBreadcrumbGui, locDscGui, locSpanGui, locSuKienGui, tuocSpan } from "./lib/security/loc-gui-sentry";

// ⛔ CHỈ `SENTRY_DSN`. Không dự phòng sang `NEXT_PUBLIC_SENTRY_DSN`: giá trị đó bị NHÚNG lúc build vào cả bundle
// server, nên xoá biến lúc chạy không tắt được gì (diễn tập 30/11/2026). Vắng hoặc rỗng `SENTRY_DSN` ⇒ tắt.
const dsn = process.env.SENTRY_DSN;
// Che bí mật ở mọi đường ra — cùng bộ che với server (lib/observability/che-bi-mat.ts).

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.05 : 1.0,
    sendDefaultPii: false,
    sendClientReports: false,
    integrations: (macDinh) => [
      ...macDinh.filter((i) => !["Console", "RequestData"].includes(i.name)),
      Sentry.requestDataIntegration({ include: { cookies: false, data: false, query_string: false, ip: false, headers: true, url: true } }),
    ],
    // proxy.ts thấy header Authorization của mọi lượt gọi API — allowlist bỏ nó trước, hai bộ che chạy nối tiếp sau.
    beforeSend(event, hint) {
      try {
        hint.attachments = [];
        return locSuKienSentry(cheSauBiMat(locSuKienGui(event)));
      } catch {
        return null;
      }
    },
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
        return tuocSpan(span);
      }
    },
    beforeBreadcrumb(breadcrumb) {
      try {
        const ban = locBreadcrumbGui(breadcrumb);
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
  Sentry.getClient()?.on("createDsc", (dsc) => {
    try {
      locDscGui(dsc);
    } catch {
      delete dsc.transaction;
    }
  });
}
