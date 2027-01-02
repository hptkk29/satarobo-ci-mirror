// POST /api/admin/news/media — tải ảnh tin tức lên kho cục bộ (multipart, trường `file`). Cờ NEWS_MEDIA_LOCAL TẮT ⇒ 404 (đường R2 cũ giữ nguyên).
// Cổng: đăng nhập + (`news:create` hoặc `news:edit`) ngay đầu hàm. Mọi byte đi qua `luuAnhTin`: kiểm magic bytes → sharp mã hoá lại (gỡ EXIF/GPS) →
// khoá ngẫu nhiên → hạn mức 5 GB. Tên tệp/Content-Type người gửi KHÔNG được dùng.
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { assertAnyPermission } from "@/lib/auth/check-permission";
import { ANH_TOI_DA_BYTE } from "@/lib/media/kiem-tra-anh";
import { isNewsMediaLocalEnabled } from "@/lib/media/co";
import { luuAnhTin, THONG_BAO_DANG_XU_LY } from "@/lib/media/anh-tin";
import { docFormCoTran } from "@/lib/media/doc-form";
import { MediaError } from "@/lib/media/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MA_HTTP: Record<MediaError["code"], number> = { INVALID_KEY: 400, INVALID_FILE: 422, TOO_LARGE: 413, QUOTA: 507, NOT_CONFIGURED: 503, BUSY: 503 };
/** Trần TỔNG thân multipart = ảnh tối đa + dung sai biên/trường phụ. Vượt ⇒ 413 và HUỶ stream, không đọc tiếp. */
const THAN_TOI_DA = ANH_TOI_DA_BYTE + 64 * 1024;

export async function POST(req: Request) {
  // Cờ kho TẮT ⇒ 404 NGAY, trước cả đăng nhập (kiểm toán L5 #1356 mục 5): nhất quán với route agent, không lộ có đường tải ảnh.
  if (!isNewsMediaLocalEnabled()) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  try {
    await assertAnyPermission(["news:create", "news:edit"]);
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  // Đọc thân theo STREAM có trần TRƯỚC khi tách multipart (không buffer cả thân khi chưa biết nó lớn cỡ nào).
  let form: FormData;
  try {
    form = await docFormCoTran(req, THAN_TOI_DA);
  } catch (e) {
    if (e instanceof MediaError) return NextResponse.json({ ok: false, error: e.code === "TOO_LARGE" ? "Ảnh quá lớn (tối đa 10 MB)" : e.message }, { status: MA_HTTP[e.code] });
    return NextResponse.json({ ok: false, error: "Cần multipart/form-data" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ ok: false, error: "Thiếu tệp ảnh (trường file)" }, { status: 400 });
  if (file.size > ANH_TOI_DA_BYTE) return NextResponse.json({ ok: false, error: "Ảnh quá lớn (tối đa 10 MB)" }, { status: 413 });

  try {
    const r = await luuAnhTin(new Uint8Array(await file.arrayBuffer()), { uploadedBy: session.user.id });
    return NextResponse.json(
      {
        ok: true,
        key: r.key,
        src: r.src,
        width: r.width,
        height: r.height,
        bytes: r.bytes,
        trung: r.trung,
        kho: { usedBytes: r.kho.usedBytes, limitBytes: r.kho.limitBytes, warn: r.kho.warn },
        // Bước chuyển tệp vào kho lỗi sau commit ⇒ 202 «đang xử lý» (cron hoàn tất), KHÔNG báo xong im lặng.
        ...(r.dangXuLy ? { pending: true, message: THONG_BAO_DANG_XU_LY } : {}),
      },
      { status: r.dangXuLy ? 202 : 200 },
    );
  } catch (e) {
    if (e instanceof MediaError) return NextResponse.json({ ok: false, error: e.message }, { status: MA_HTTP[e.code] });
    console.error("[news-media] tải lên lỗi:", (e as { code?: string } | null)?.code ?? (e instanceof Error ? e.name : "unknown"));
    return NextResponse.json({ ok: false, error: "Có lỗi xảy ra, vui lòng thử lại" }, { status: 500 });
  }
}
