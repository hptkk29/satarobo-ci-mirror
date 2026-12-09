import type { Metadata } from "next";
import { PhapLyTrang } from "@/components/public/phap-ly/phap-ly-trang";
import { PhapLyV3 } from "@/components/public/v3/trang/phap-ly-v3";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

export const metadata: Metadata = {
  title: "Các điều kiện và hạn chế trong việc giao hàng và cung cấp dịch vụ",
  description:
    "Các điều kiện và hạn chế khi Sata Robo cung cấp hàng hóa, dịch vụ: thời gian, phạm vi địa lý, số lượng và tính khả dụng.",
  alternates: { canonical: "https://satarobo.vn/cac-dieu-kien-va-han-che" },
  openGraph: voiAnhChiaSe({
    title: "Các điều kiện và hạn chế trong việc giao hàng và cung cấp dịch vụ | Sata Robo",
    description: "Điều kiện và hạn chế khi cung cấp hàng hóa, dịch vụ tại Sata Robo.",
    url: "https://satarobo.vn/cac-dieu-kien-va-han-che",
    siteName: "Sata Robo",
  }),
  robots: { index: true, follow: true },
};

// Trang đọc cờ ⇒ ISR (ADR-PS-03 §3.2): trước đây tĩnh thuần.
export const revalidate = 300;

export default function CacDieuKienVaHanChePage() {
  // PS-v3 (ADR-PS-03): đúng MỘT lời gọi theo cờ; metadata, canonical, JSON-LD và thân V2 giữ nguyên.
  if (daChuyenV3("cac-dieu-kien-va-han-che", danhSachRouteV3())) {
    return <PhapLyV3 slug="cac-dieu-kien-va-han-che" tieuDe="Các điều kiện và hạn chế trong việc giao hàng và cung cấp dịch vụ" moTa="Giới hạn về thời gian, phạm vi địa lý, đối tượng và tính khả dụng của hàng hóa, dịch vụ" tenTrang="Điều kiện & hạn chế cung cấp" />;
  }
  return (
    <PhapLyTrang
      slug="cac-dieu-kien-va-han-che"
      title="Các điều kiện và hạn chế trong việc giao hàng và cung cấp dịch vụ"
      subtitle="Giới hạn về thời gian, phạm vi địa lý, đối tượng và tính khả dụng của hàng hóa, dịch vụ"
      breadcrumbLabel="Điều kiện & hạn chế cung cấp"
    />
  );
}
