// Next.js 16 instrumentation hook — runs once at server startup.
// Loads Sentry server/edge configs based on runtime.
// Docs: https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }

  // Owner 04/12 (Media Studio & D2, VI.1–3): HTML dựng sẵn lúc build mang DB rỗng + cờ build ⇒ tự làm mới ISR ngay khi khởi động để lượt
  // xem đầu tiên sau deploy đã đúng ảnh đã xuất bản và nav thật. Không chờ (không chặn khởi động), không ném lỗi.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { nenLamMoiKhiKhoiDong, phatVe, goiLamMoi } = await import("./lib/pub-anh/lam-moi-khi-khoi-dong");
    // Truyền TỪNG biến (không truyền nguyên `process.env`): Next thay `process.env.NEXT_RUNTIME` bằng hằng lúc build, còn đối tượng
    // `process.env` lúc chạy KHÔNG có khoá NEXT_RUNTIME ⇒ đo TEST 04/12 (ff550a4ab): hàm kiểm luôn «tắt», lượt đầu sau deploy vẫn STALE.
    const env = {
      NEXT_RUNTIME: process.env.NEXT_RUNTIME,
      NODE_ENV: process.env.NODE_ENV,
      NEXT_PHASE: process.env.NEXT_PHASE,
      LAM_MOI_ISR_KHI_KHOI_DONG: process.env.LAM_MOI_ISR_KHI_KHOI_DONG,
    };
    console.info(`[lam-moi-isr] khởi động: runtime=${env.NEXT_RUNTIME} env=${env.NODE_ENV} phase=${env.NEXT_PHASE ?? "-"}`);
    if (nenLamMoiKhiKhoiDong(env)) {
      const ve = phatVe();
      void goiLamMoi((url, init) => fetch(url, init), process.env.PORT ?? "3000", ve).then((lan) =>
        console.info(lan ? `[lam-moi-isr] đã đánh dấu làm mới trang ISR sau khởi động (lần gọi ${lan})` : "[lam-moi-isr] KHÔNG làm mới được sau khởi động — trang tự làm mới theo giờ"),
      );
    }
  }

  // Nền Hệ thống P3 · US-12 — cắm nơi nhận cho pha shadow của resolver dataScope.
  //
  // CHỈ trên runtime nodejs: nơi nhận ghi Prisma, mà edge thì không có. Không cắm ở
  // edge nghĩa là đường chạy edge không đóng góp số liệu shadow — chấp nhận được vì
  // các kiểm quyền theo đơn vị đều nằm ở Server Action / route handler (nodejs).
  //
  // Import ĐỘNG và sau cờ: môi trường chưa áp migration P3 sẽ không nạp module đụng
  // bảng `ScopeShadowDiff`, và bundle của các route không bị kéo thêm gì khi cờ tắt.
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.SCOPE_SHADOW_ENABLED === "true") {
    const [{ datScopeShadowSink }, { ghiScopeShadow }] = await Promise.all([
      import("./lib/permissions/scope-shadow-sink"),
      import("./lib/permissions/scope-shadow-report"),
    ]);
    datScopeShadowSink((actor, permissionKey, target) => {
      // Không await: `can()` là hàm đồng bộ và không được chờ một phép ghi log.
      void ghiScopeShadow({ actor, permissionKey, target });
    });
  }
}

// Capture errors from React Server Components + Route Handlers.
// Sentry v10 renamed the export to `captureRequestError`; alias to match
// Next.js 16 instrumentation contract.
export { captureRequestError as onRequestError } from "@sentry/nextjs";
