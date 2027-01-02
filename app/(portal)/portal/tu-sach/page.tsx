// app/(portal)/portal/tu-sach/page.tsx — «Tủ sách gia đình» của cổng phụ huynh (08/11/2026).
//
// Gói MIỄN PHÍ: mở được cả khi tài khoản chưa có học viên (layout cho đoạn `tu-sach` vào khi cờ bật ∧ PARENT).
// Cờ `TU_SACH_ENABLED` tắt ⇒ 404; chưa đăng nhập / không phải PARENT ⇒ /login; `userId` từ PHIÊN, không từ URL.
import { TuSachCong } from "@/components/portal/tu-sach/tu-sach-cong";
import { isTuSachEnabled } from "@/lib/flags";
import { docKeSach } from "@/lib/portal/ke-sach";
import { yeuCauPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { docBoQuaTuSach, docNguCanhTuSach } from "@/lib/portal/tu-sach";
import { docMaSach } from "@/lib/tu-sach/sach-dang-chon";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Tủ sách gia đình | Sata Robo",
  robots: { index: false },
};

/** `?sach=<mã>` = cuốn ba mẹ chọn ở trang công khai: chỉ là mã trong danh mục, mã lạ bị bỏ. */
export default async function TuSachPortalPage({ searchParams }: { searchParams: Promise<{ sach?: string | string[] }> }) {
  const { userId } = await yeuCauPhienMienPhi(isTuSachEnabled());
  const [nc, keSach, boQua] = await Promise.all([docNguCanhTuSach(userId), docKeSach(userId), docBoQuaTuSach(userId)]);
  const sachChon = docMaSach((await searchParams).sach);
  return <TuSachCong lopCuaCon={nc.lopCuaCon} keSach={keSach} boQua={boQua} sachChon={sachChon} />;
}
