import type { Metadata } from "next";
import { PhapLyTrang } from "@/components/public/phap-ly/phap-ly-trang";
import { PhapLyV3 } from "@/components/public/v3/trang/phap-ly-v3";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

export const metadata: Metadata = {
  title: "Chính sách về giá",
  description:
    "Cách Sata Robo niêm yết, áp dụng và điều chỉnh giá sản phẩm, dịch vụ — công khai, minh bạch theo quy định pháp luật.",
  alternates: { canonical: "https://satarobo.vn/chinh-sach-gia" },
  openGraph: voiAnhChiaSe({
    title: "Chính sách về giá | Sata Robo",
    description: "Nguyên tắc niêm yết và áp dụng giá tại Sata Robo.",
    url: "https://satarobo.vn/chinh-sach-gia",
    siteName: "Sata Robo",
  }),
  robots: { index: true, follow: true },
};

// Trang đọc cờ ⇒ ISR (ADR-PS-03 §3.2): trước đây tĩnh thuần.
export const revalidate = 300;

export default function ChinhSachGiaPage() {
  // PS-v3 (ADR-PS-03): đúng MỘT lời gọi theo cờ; metadata, canonical, JSON-LD và thân V2 giữ nguyên.
  if (daChuyenV3("chinh-sach-gia", danhSachRouteV3())) {
    return <PhapLyV3 slug="chinh-sach-gia" tieuDe="Chính sách về giá" moTa="Nguyên tắc niêm yết, áp dụng và điều chỉnh giá sản phẩm, dịch vụ trên satarobo.vn" tenTrang="Chính sách về giá" />;
  }
  return (
    <PhapLyTrang
      slug="chinh-sach-gia"
      title="Chính sách về giá"
      subtitle="Nguyên tắc niêm yết, áp dụng và điều chỉnh giá sản phẩm, dịch vụ trên satarobo.vn"
      breadcrumbLabel="Chính sách về giá"
    />
  );
}
