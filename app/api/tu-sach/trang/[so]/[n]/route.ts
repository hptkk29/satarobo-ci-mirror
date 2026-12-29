/**
 * GET /api/tu-sach/trang/<so>/<n> — ảnh TRANG ebook để ĐỌC trực tuyến (07/11/2026).
 * ĐỌC THỬ (08/11/2026): 1/4 số trang đầu miễn phí, không cần thẻ; trang sau đó cần thẻ mở khoá (đã để lại thông tin).
 * ĐỌC TRỌN SÁCH (Owner 18/12/2026, `DOC_TRON_SACH`): bỏ đòi thẻ khi ĐỌC — mọi trang đọc được; nơi cất ảnh (công khai / riêng) giữ nguyên.
 *
 *  → trang đọc thử: 302 tới ảnh ở R2 công khai (`tu-sach/ebook/<so>/p<n>.webp`) — công khai có chủ đích.
 *  → trang KHOÁ (ngoài đọc thử): 401 khi chưa mở khoá; đã mở khoá thì
 *      · công tắc `TU_SACH_TRANG_KHOA_RIENG` BẬT (HF5 §5): 200 STREAM ảnh `tu-sach-khoa/…` từ bucket RIÊNG sẵn có (`R2_TU_SACH_KHOA_BUCKET_NAME`)
 *        bằng credential máy chủ — KHÔNG 302, KHÔNG lộ URL nào;
 *        bucket riêng thiếu/sai ⇒ 503; ảnh chưa chép ⇒ 404. KHÔNG bao giờ lùi về bucket công khai.
 *      · công tắc TẮT (mặc định, cho tới khi operator chép xong ảnh): 302 tới bucket công khai như cũ.
 *  → 404 (cờ tắt / sai số / kho chưa cấu hình).
 * Không kiểm tệp có tồn tại ở nhánh 302 (một lần HEAD mỗi trang là quá đắt): ảnh chưa nhập ⇒ R2 trả 404 ⇒ trình đọc ẩn ảnh, hiện dòng «đang tải ảnh trang… kiểm tra mạng» (không còn trang giả — Owner 18/12/2026).
 */
import { NextResponse } from "next/server";
import { isTuSachEnabled } from "@/lib/flags";
import { getPublicUrl, r2DaCauHinh } from "@/lib/storage/r2-client";
import { daMoKhoa } from "@/lib/cong-thong-tin/doc-the";
import { EBOOKS, khoaSach, soTrangDocThu, soTrangDocTuDo } from "@/lib/tu-sach/ebook";
import { trangKhoaRiengBat } from "@/lib/tu-sach/bucket-pdf";
import { docAnhTrangKhoa } from "@/lib/tu-sach/kho-r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KHONG_LUU = { "Cache-Control": "no-store" } as const;

export async function GET(_req: Request, ctx: { params: Promise<{ so: string; n: string }> }) {
  if (!isTuSachEnabled()) return new NextResponse(null, { status: 404 });
  const { so, n } = await ctx.params;
  if (!/^[0-9]{1,3}$/.test(so) || !/^[0-9]{1,4}$/.test(n)) return new NextResponse(null, { status: 404 });
  const ebook = EBOOKS.find((e) => e.so === Number(so));
  const trang = Number(n);
  if (!ebook || trang < 1 || trang > ebook.soTrang) return new NextResponse(null, { status: 404 });
  if (!r2DaCauHinh()) return new NextResponse(null, { status: 404 });
  const khoa = khoaSach.trang(ebook.so, trang);
  if (trang <= soTrangDocThu(ebook.soTrang)) {
    return NextResponse.redirect(getPublicUrl(khoa), { status: 302, headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
  }
  // Trang cất ở bucket riêng. ĐỌC TRỌN SÁCH (Owner 18/12/2026, `DOC_TRON_SACH`) ⇒ ai cũng đọc được, vẫn qua proxy (không lộ địa chỉ ảnh).
  // Cổng 1/4 bật lại (`DOC_TRON_SACH = false`) ⇒ phải ĐÃ để lại thông tin (thẻ mở khoá, kiểm ở máy chủ); cố ý 401 chứ không 302.
  if (trang > soTrangDocTuDo(ebook.soTrang) && !(await daMoKhoa())) return new NextResponse(null, { status: 401, headers: KHONG_LUU });
  if (!trangKhoaRiengBat()) return NextResponse.redirect(getPublicUrl(khoa), { status: 302, headers: { "Cache-Control": "private, max-age=3600" } });

  let anh: Awaited<ReturnType<typeof docAnhTrangKhoa>>;
  try {
    anh = await docAnhTrangKhoa(khoaSach.trangKhoa(ebook.so, trang));
  } catch {
    return new NextResponse(null, { status: 503, headers: KHONG_LUU });
  }
  if (!anh.ok) return new NextResponse(null, { status: anh.loai === "CHUA_CAU_HINH" ? 503 : 404, headers: KHONG_LUU });
  return new NextResponse(anh.body, {
    status: 200,
    headers: {
      "Content-Type": "image/webp",
      ...(anh.doDai !== null ? { "Content-Length": String(anh.doDai) } : {}),
      // RIÊNG: chỉ trình duyệt của người đã mở khoá giữ; không đệm chung (không s-maxage).
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
