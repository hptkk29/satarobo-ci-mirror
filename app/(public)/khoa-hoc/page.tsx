import type { Metadata } from "next";
import "@/app/(public)/pub-design/khoa-hoc.css";
import { TrangDanhSach } from "@/components/public/khoa-hoc/trang-danh-sach";
import { BASE_URL } from "@/components/public/khoa-hoc/khoa-hoc-thuan";
import { KhoaHocV3 } from "@/components/public/v3/trang/khoa-hoc-v3";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

const TIEU_DE = "Khoá học Robotics cho trẻ lớp 1–8 tại Đà Nẵng | Sata Robo";
const MO_TA =
  "Khoá học Robotics & AI cho trẻ lớp 1–8 tại Đà Nẵng: chuyên sâu 48 buổi Sata3–Sata7, luyện thi RoboSim, Sata8 cam kết hoàn tiền. Lớp tối đa 12 bạn, học thử miễn phí.";

export const metadata: Metadata = {
  title: { absolute: TIEU_DE },
  description: MO_TA,
  robots: { index: true, follow: true, "max-image-preview": "large" },
  alternates: { canonical: `${BASE_URL}/khoa-hoc` },
  openGraph: voiAnhChiaSe({
    type: "website",
    locale: "vi_VN",
    siteName: "Sata Robo",
    title: TIEU_DE,
    description: MO_TA,
    url: `${BASE_URL}/khoa-hoc`,
  }),
  twitter: { card: "summary_large_image", title: TIEU_DE, description: MO_TA },
};

// Học phí / ưu đãi đọc từ DB: làm mới mỗi 60s để đổi giá ở admin hiện ra trong vòng 1 phút.
export const revalidate = 60;

export default function CoursesPage() {
  // PS-v3 (ADR-PS-03): đúng MỘT lời gọi theo cờ; metadata, canonical, `revalidate` và thân V2 giữ nguyên (JSON-LD do từng thân tự phát).
  if (daChuyenV3("khoa-hoc", danhSachRouteV3())) return <KhoaHocV3 />;
  return <TrangDanhSach />;
}
