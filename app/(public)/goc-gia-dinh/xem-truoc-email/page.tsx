/**
 * Xem trước email Góc gia đình (DISC · Sức khỏe · Tủ sách · E04–E05; mỗi mẫu ở 3 biến thể tài khoản) để Owner duyệt thiết kế. CHỈ chạy khi cờ V2 bật VÀ môi trường KHÔNG phải production thật
 * (cùng định nghĩa «không phải prod» với `chanGuiEmailHoaDon`: VERCEL_ENV khác production hoặc host ứng dụng bắt đầu bằng `test.`); ngược lại 404.
 * Dữ liệu GIẢ CỐ ĐỊNH (`dungBoXemTruoc` — đăng ký theo nguồn), không nhận tham số người dùng, không đọc DB, không gửi thư. noindex.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { chanGuiEmailHoaDon } from "@/lib/email/chan-gui-hoa-don";
import { dungBoXemTruoc } from "@/lib/email/mau-goc-gia-dinh/dang-ky-xem-truoc";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { BoXemTruocEmail } from "./bo-xem-truoc";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Xem trước email | Góc gia đình", robots: { index: false, follow: false } };

export default function Page() {
  if (!isGocGiaDinhV2Enabled() || !chanGuiEmailHoaDon().chan) notFound();
  return <BoXemTruocEmail muc={dungBoXemTruoc()} />;
}
