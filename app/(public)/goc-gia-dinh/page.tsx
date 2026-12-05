/**
 * Hub «Góc gia đình». Cờ V2 tắt (hoặc không công cụ nào bật) ⇒ 404 y như trước đợt này (đường dẫn này chưa từng có trang).
 * Trang động + noindex: đọc cờ lúc chạy và đọc thẻ quà. Chưa đưa vào sitemap.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { cacBoQuaMoLaiDuoc } from "@/lib/goc-gia-dinh/qua-da-nhan";
import type { BoQua, NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { HubGocGiaDinh } from "@/components/public/goc-gia-dinh/v2/hub";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Góc gia đình | Sata Robo", robots: { index: false, follow: false } };

export default async function Page() {
  if (!isGocGiaDinhV2Enabled()) notFound();
  const bat: Record<NguonQua, boolean> = { disc: isDiscEnabled(), "suc-khoe": isSucKhoeEnabled(), "tu-sach": isTuSachEnabled() };
  if (!Object.values(bat).some(Boolean)) notFound();
  // Cùng cổng với lời mời trong từng công cụ: bộ không được mời thì hub cũng không nhắc tên.
  const moi = (n: NguonQua): Promise<BoQua | null> => (bat[n] ? boQuaDeMoiVaCapMoi(n) : Promise.resolve(null));
  const [disc, sucKhoe, tuSach, daNhan] = await Promise.all([moi("disc"), moi("suc-khoe"), moi("tu-sach"), cacBoQuaMoLaiDuoc()]);
  return <HubGocGiaDinh bat={bat} boQua={{ disc, "suc-khoe": sucKhoe, "tu-sach": tuSach }} daNhan={daNhan} />;
}
