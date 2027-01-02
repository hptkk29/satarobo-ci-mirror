import type { Metadata } from "next";
import { PhapLyTrang } from "@/components/public/phap-ly/phap-ly-trang";
import { PhapLyV3 } from "@/components/public/v3/trang/phap-ly-v3";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

export const metadata: Metadata = {
  title: "Chính sách chấm dứt dịch vụ và hoàn tiền",
  description:
    "Các trường hợp chấm dứt khóa học, dịch vụ tại Sata Robo; mức hoàn trả học phí theo thời điểm rút học và quy trình xử lý.",
  alternates: { canonical: "https://satarobo.vn/chinh-sach-cham-dut-dich-vu" },
  openGraph: voiAnhChiaSe({
    title: "Chính sách chấm dứt dịch vụ và hoàn tiền | Sata Robo",
    description: "Điều kiện chấm dứt dịch vụ và mức hoàn trả học phí tại Sata Robo.",
    url: "https://satarobo.vn/chinh-sach-cham-dut-dich-vu",
    siteName: "Sata Robo",
  }),
  robots: { index: true, follow: true },
};

// Trang đọc cờ ⇒ ISR (ADR-PS-03 §3.2): trước đây tĩnh thuần.
export const revalidate = 300;

export default function ChinhSachChamDutDichVuPage() {
  // PS-v3 (ADR-PS-03): đúng MỘT lời gọi theo cờ; metadata, canonical, JSON-LD và thân V2 giữ nguyên.
  if (daChuyenV3("chinh-sach-cham-dut-dich-vu", danhSachRouteV3())) {
    return <PhapLyV3 slug="chinh-sach-cham-dut-dich-vu" tieuDe="Chính sách chấm dứt dịch vụ và hoàn tiền" moTa="Các trường hợp chấm dứt khóa học, mức hoàn trả học phí và quy trình xử lý" tenTrang="Chấm dứt dịch vụ & hoàn tiền" />;
  }
  return (
    <PhapLyTrang
      slug="chinh-sach-cham-dut-dich-vu"
      title="Chính sách chấm dứt dịch vụ và hoàn tiền"
      subtitle="Các trường hợp chấm dứt khóa học, mức hoàn trả học phí và quy trình xử lý"
      breadcrumbLabel="Chấm dứt dịch vụ & hoàn tiền"
    />
  );
}
