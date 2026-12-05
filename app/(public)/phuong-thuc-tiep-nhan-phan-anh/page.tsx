import type { Metadata } from "next";
import { PhapLyTrang } from "@/components/public/phap-ly/phap-ly-trang";
import { PhapLyV3 } from "@/components/public/v3/trang/phap-ly-v3";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

export const metadata: Metadata = {
  title: "Phương thức tiếp nhận và giải quyết phản ánh, yêu cầu, khiếu nại",
  description:
    "Cách gửi phản ánh, yêu cầu, khiếu nại tới Sata Robo; trình tự xác minh và thời hạn giải quyết theo quy định.",
  alternates: { canonical: "https://satarobo.vn/phuong-thuc-tiep-nhan-phan-anh" },
  openGraph: voiAnhChiaSe({
    title: "Phương thức tiếp nhận và giải quyết phản ánh, yêu cầu, khiếu nại | Sata Robo",
    description: "Kênh tiếp nhận và quy trình giải quyết khiếu nại của Sata Robo.",
    url: "https://satarobo.vn/phuong-thuc-tiep-nhan-phan-anh",
    siteName: "Sata Robo",
  }),
  robots: { index: true, follow: true },
};

// Trang đọc cờ ⇒ ISR (ADR-PS-03 §3.2): trước đây tĩnh thuần.
export const revalidate = 300;

export default function PhuongThucTiepNhanPhanAnhPage() {
  // PS-v3 (ADR-PS-03): đúng MỘT lời gọi theo cờ; metadata, canonical, JSON-LD và thân V2 giữ nguyên.
  if (daChuyenV3("phuong-thuc-tiep-nhan-phan-anh", danhSachRouteV3())) {
    return <PhapLyV3 slug="phuong-thuc-tiep-nhan-phan-anh" tieuDe="Phương thức tiếp nhận và giải quyết phản ánh, yêu cầu, khiếu nại" moTa="Kênh tiếp nhận, trình tự xử lý và thời hạn giải quyết phản ánh, yêu cầu, khiếu nại của khách hàng" tenTrang="Tiếp nhận & giải quyết khiếu nại" />;
  }
  return (
    <PhapLyTrang
      slug="phuong-thuc-tiep-nhan-phan-anh"
      title="Phương thức tiếp nhận và giải quyết phản ánh, yêu cầu, khiếu nại"
      subtitle="Kênh tiếp nhận, trình tự xử lý và thời hạn giải quyết phản ánh, yêu cầu, khiếu nại của khách hàng"
      breadcrumbLabel="Tiếp nhận & giải quyết khiếu nại"
    />
  );
}
