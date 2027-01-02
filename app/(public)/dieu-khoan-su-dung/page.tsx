import type { Metadata } from "next";
import { PhapLyTrang } from "@/components/public/phap-ly/phap-ly-trang";
import { PhapLyV3 } from "@/components/public/v3/trang/phap-ly-v3";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

export const metadata: Metadata = {
  title: "Điều khoản Sử dụng",
  description:
    "Điều khoản sử dụng website satarobo.vn — quyền và nghĩa vụ của người dùng khi truy cập dịch vụ Sata Robo.",
  alternates: { canonical: "https://satarobo.vn/dieu-khoan-su-dung" },
  openGraph: voiAnhChiaSe({
    title: "Điều khoản Sử dụng | Sata Robo",
    description: "Quyền và nghĩa vụ khi sử dụng website và dịch vụ Sata Robo.",
    url: "https://satarobo.vn/dieu-khoan-su-dung",
    siteName: "Sata Robo",
  }),
  robots: { index: true, follow: true },
};

// Trang đọc cờ ⇒ ISR (ADR-PS-03 §3.2): trước đây tĩnh thuần.
export const revalidate = 300;

export default function DieuKhoanSuDungPage() {
  // PS-v3 (ADR-PS-03): đúng MỘT lời gọi theo cờ; metadata, canonical, JSON-LD và thân V2 giữ nguyên.
  if (daChuyenV3("dieu-khoan-su-dung", danhSachRouteV3())) {
    return <PhapLyV3 slug="dieu-khoan-su-dung" tieuDe="Điều khoản Sử dụng" moTa="Quyền và nghĩa vụ khi sử dụng dịch vụ Sata Robo" tenTrang="Điều khoản Sử dụng" />;
  }
  return (
    <PhapLyTrang
      slug="dieu-khoan-su-dung"
      title="Điều khoản Sử dụng"
      subtitle="Quyền và nghĩa vụ khi sử dụng dịch vụ Sata Robo"
      breadcrumbLabel="Điều khoản Sử dụng"
    />
  );
}
