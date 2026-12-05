import type { Metadata } from "next";
import { PhapLyTrang } from "@/components/public/phap-ly/phap-ly-trang";
import { PhapLyV3 } from "@/components/public/v3/trang/phap-ly-v3";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

export const metadata: Metadata = {
  title: "Chính sách giao hàng",
  description:
    "Phạm vi giao hàng toàn quốc, đơn vị vận chuyển, phí và thời gian giao nhận của Sata Robo.",
  alternates: { canonical: "https://satarobo.vn/chinh-sach-giao-hang" },
  openGraph: voiAnhChiaSe({
    title: "Chính sách giao hàng | Sata Robo",
    description: "Phạm vi, chi phí và thời gian giao hàng của Sata Robo.",
    url: "https://satarobo.vn/chinh-sach-giao-hang",
    siteName: "Sata Robo",
  }),
  robots: { index: true, follow: true },
};

// Trang đọc cờ ⇒ ISR (ADR-PS-03 §3.2): trước đây tĩnh thuần.
export const revalidate = 300;

export default function ChinhSachGiaoHangPage() {
  // PS-v3 (ADR-PS-03): đúng MỘT lời gọi theo cờ; metadata, canonical, JSON-LD và thân V2 giữ nguyên.
  if (daChuyenV3("chinh-sach-giao-hang", danhSachRouteV3())) {
    return <PhapLyV3 slug="chinh-sach-giao-hang" tieuDe="Chính sách giao hàng" moTa="Phạm vi giao hàng, đơn vị vận chuyển, chi phí và thời gian giao nhận" tenTrang="Chính sách giao hàng" />;
  }
  return (
    <PhapLyTrang
      slug="chinh-sach-giao-hang"
      title="Chính sách giao hàng"
      subtitle="Phạm vi giao hàng, đơn vị vận chuyển, chi phí và thời gian giao nhận"
      breadcrumbLabel="Chính sách giao hàng"
    />
  );
}
