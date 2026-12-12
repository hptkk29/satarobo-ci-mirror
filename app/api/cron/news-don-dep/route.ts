import { NextResponse, type NextRequest } from "next/server";
import { verifyCronAuth } from "@/lib/cron/auth";
import { donDepNews } from "@/lib/news/don-dep";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// PS-v3 NW-3 — dọn Idempotency-Key/cửa sổ rate-limit hết hạn + ảnh tin tức mồ côi + cảnh báo kho ảnh ≥ 80% (hàng ngày).
// Xác thực: `Authorization: Bearer $CRON_SECRET` (như mọi cron). Lên lịch ở deploy/crontab.example do MASTER (không nằm trong PR này).
export async function GET(req: NextRequest) {
  if (!verifyCronAuth(req)) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ ok: true, data: await donDepNews() });
  } catch (e) {
    console.error("[news-don-dep] lỗi:", (e as { code?: string } | null)?.code ?? (e instanceof Error ? e.name : "unknown"));
    return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
  }
}
