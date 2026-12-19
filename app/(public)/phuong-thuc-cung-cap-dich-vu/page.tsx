import type { Metadata } from "next";
import { PhapLyTrang } from "@/components/public/phap-ly/phap-ly-trang";
import { PhapLyV3 } from "@/components/public/v3/trang/phap-ly-v3";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

export const metadata: Metadata = {
  title: "Phương thức cung cấp dịch vụ",
  description:
    "Cách Sata Robo cung cấp dịch vụ: thiết bị, thời hạn sử dụng, tính năng chính và việc điều chỉnh dịch vụ đã đặt.",
  alternates: { canonical: "https://satarobo.vn/phuong-thuc-cung-cap-dich-vu" },
  openGraph: voiAnhChiaSe({
    title: "Phương thức cung cấp dịch vụ | Sata Robo",
    description: "Cách thức Sata Robo cung cấp và hỗ trợ dịch vụ.",
    url: "https://satarobo.vn/phuong-thuc-cung-cap-dich-vu",
    siteName: "Sata Robo",
  }),
  robots: { index: true, follow: true },
};

// Trang đọc cờ ⇒ ISR (ADR-PS-03 §3.2): trước đây tĩnh thuần.
export const revalidate = 300;

export default function PhuongThucCungCapDichVuPage() {
  // PS-v3 (ADR-PS-03): đúng MỘT lời gọi theo cờ; metadata, canonical, JSON-LD và thân V2 giữ nguyên.
  if (daChuyenV3("phuong-thuc-cung-cap-dich-vu", danhSachRouteV3())) {
    return <PhapLyV3 slug="phuong-thuc-cung-cap-dich-vu" tieuDe="Phương thức cung cấp dịch vụ" moTa="Cách thức sử dụng dịch vụ, tính năng chính và điều chỉnh dịch vụ đã đặt" tenTrang="Phương thức cung cấp dịch vụ" />;
  }
  return (
    <PhapLyTrang
      slug="phuong-thuc-cung-cap-dich-vu"
      title="Phương thức cung cấp dịch vụ"
      subtitle="Cách thức sử dụng dịch vụ, tính năng chính và điều chỉnh dịch vụ đã đặt"
      breadcrumbLabel="Phương thức cung cấp dịch vụ"
    />
  );
}
