import type { Metadata } from "next";
import { aboutPageJsonLd, breadcrumbJsonLd, jsonLdScript } from "@/lib/seo/jsonld";
import { VeChungToiV3 } from "@/components/public/v3/trang/gioi-thieu-v3";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { VeChungToiNoiDung } from "./noi-dung";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

const BASE_URL = "https://satarobo.vn";

// ISR 5 phút (ADR-PS-03 §3.2 / PS3-CO-04): layout đọc cờ khung V3 lúc chạy VÀ trang đọc cờ route V3 (`daChuyenV3`) nên trang không được tĩnh thuần; 300 giây cùng nhịp các trang chi tiết.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Câu chuyện thương hiệu Sata Robo | Tầm nhìn, Sứ mệnh, Giá trị cốt lõi",
  description:
    "Trung tâm đào tạo STEM – Lập trình Robotics & AI – Sata Robo. Khơi nguồn sáng tạo, chắp cánh tương lai.",
  alternates: { canonical: `${BASE_URL}/ve-chung-toi` },
  openGraph: voiAnhChiaSe({
    title: "Câu chuyện thương hiệu Sata Robo",
    description: "Khơi nguồn sáng tạo – Chắp cánh tương lai",
    url: `${BASE_URL}/ve-chung-toi`,
    siteName: "Sata Robo",
  }),
};

// Giao diện chép từ About.dc.html (artifact "Sata Robo — Website mới"): xem ./noi-dung.tsx.
// Địa chỉ, giờ, pháp nhân đọc từ lib/locations (repo thắng artifact khi hai bên lệch).
export default function VeChungToiPage() {
  const breadcrumb = breadcrumbJsonLd([
    { name: "Trang chủ", url: "/" },
    { name: "Về chúng tôi", url: "/ve-chung-toi" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(aboutPageJsonLd()) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumb) }}
      />
      {/* Một lời gọi cờ; JSON-LD ở trên dùng chung cho cả hai thân. */}
      {daChuyenV3("ve-chung-toi", danhSachRouteV3()) ? <VeChungToiV3 /> : <VeChungToiNoiDung />}
    </>
  );
}
