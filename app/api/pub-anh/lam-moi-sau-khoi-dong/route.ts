import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { HEADER_VE, dungVe } from "@/lib/pub-anh/lam-moi-khi-khoi-dong";

export const dynamic = "force-dynamic";

/**
 * Route NỘI BỘ: chỉ chính tiến trình máy chủ gọi lúc khởi động (`instrumentation.ts`), mang vé một lần sinh trong tiến trình
 * (xem `lib/pub-anh/lam-moi-khi-khoi-dong.ts`). Đúng vé ⇒ đánh dấu làm mới mọi trang dưới layout gốc (như khi admin xuất bản ảnh) ⇒ 204.
 * Mọi trường hợp khác ⇒ 404 trơn (không nói route có tồn tại hay không). Không đọc phiên, không chạm DB.
 */
export async function POST(req: NextRequest) {
  if (!dungVe(req.headers.get(HEADER_VE))) return new NextResponse(null, { status: 404 });
  revalidatePath("/", "layout");
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
