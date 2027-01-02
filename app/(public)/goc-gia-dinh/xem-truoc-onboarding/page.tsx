/**
 * Xem trước onboarding phụ huynh (3 màn: đổi mật khẩu lần đầu → hồ sơ gia đình → hộp quà) để Owner duyệt thiết kế. Cùng cổng với `xem-truoc-email`:
 * cờ V2 bật VÀ môi trường KHÔNG phải production thật (`chanGuiEmailHoaDon().chan`), ngược lại 404. Dữ liệu CỐ ĐỊNH, không nhận tham số người dùng,
 * không đọc DB, không đăng nhập, không gọi action nào (mọi nút là hàm giả). noindex.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { chanGuiEmailHoaDon } from "@/lib/email/chan-gui-hoa-don";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { BoXemTruocOnboarding } from "./bo-xem-truoc";
import { DANH_SACH_MAN, HO_SO_MAU, QUA_MAU } from "./du-lieu-mau";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Xem trước onboarding | Góc gia đình", robots: { index: false, follow: false } };

export default function Page() {
  if (!isGocGiaDinhV2Enabled() || !chanGuiEmailHoaDon().chan) notFound();
  return <BoXemTruocOnboarding danhSach={DANH_SACH_MAN} hoSo={HO_SO_MAU} qua={QUA_MAU} />;
}
