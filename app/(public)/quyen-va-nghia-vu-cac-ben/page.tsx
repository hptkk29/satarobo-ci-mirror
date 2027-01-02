import type { Metadata } from "next";
import { PhapLyTrang } from "@/components/public/phap-ly/phap-ly-trang";
import { PhapLyV3 } from "@/components/public/v3/trang/phap-ly-v3";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

export const metadata: Metadata = {
  title: "Quyền và nghĩa vụ của các bên",
  description:
    "Quyền và nghĩa vụ của Sata Robo và của khách hàng khi mua hàng hóa, dịch vụ trên website satarobo.vn.",
  alternates: { canonical: "https://satarobo.vn/quyen-va-nghia-vu-cac-ben" },
  openGraph: voiAnhChiaSe({
    title: "Quyền và nghĩa vụ của các bên | Sata Robo",
    description: "Quyền và nghĩa vụ của Sata Robo và khách hàng.",
    url: "https://satarobo.vn/quyen-va-nghia-vu-cac-ben",
    siteName: "Sata Robo",
  }),
  robots: { index: true, follow: true },
};

// Trang đọc cờ ⇒ ISR (ADR-PS-03 §3.2): trước đây tĩnh thuần.
export const revalidate = 300;

export default function QuyenVaNghiaVuCacBenPage() {
  // PS-v3 (ADR-PS-03): đúng MỘT lời gọi theo cờ; metadata, canonical, JSON-LD và thân V2 giữ nguyên.
  if (daChuyenV3("quyen-va-nghia-vu-cac-ben", danhSachRouteV3())) {
    return <PhapLyV3 slug="quyen-va-nghia-vu-cac-ben" tieuDe="Quyền và nghĩa vụ của các bên" moTa="Quyền và nghĩa vụ của Sata Robo và của khách hàng khi giao dịch trên website" tenTrang="Quyền & nghĩa vụ các bên" />;
  }
  return (
    <PhapLyTrang
      slug="quyen-va-nghia-vu-cac-ben"
      title="Quyền và nghĩa vụ của các bên"
      subtitle="Quyền và nghĩa vụ của Sata Robo và của khách hàng khi giao dịch trên website"
      breadcrumbLabel="Quyền & nghĩa vụ các bên"
    />
  );
}
