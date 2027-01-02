import { ANH_CHIA_SE_MAC_DINH, voiAnhChiaSe } from "@/lib/seo/anh-chia-se";
import type { Metadata } from "next";
import { organizationJsonLd, websiteJsonLd, jsonLdScript } from "@/lib/seo/jsonld";
import { getTestimonials } from "@/lib/testimonials";
import { MAX_DISCOUNT_OFFLINE, TRIAL_LABEL } from "@/lib/uu-dai";
import "@/app/(public)/pub-design/trang-chu.css";
import { operationalLocations } from "@/lib/locations";
import { LienHeForm } from "@/components/public/lien-he-form";
import { LoiVaoQuaTrangTinh } from "@/components/public/goc-gia-dinh/loi-vao-qua-trang-tinh";
import { BuoiHocSection, CamKetSection } from "@/components/public/home/buoi-hoc-cam-ket";
import { FaqSection } from "@/components/public/home/faq";
import { Hero } from "@/components/public/home/hero";
import { layGiaTrangChu } from "@/components/public/home/home-loader";
import { chuoiGiaThe, dungCauHoi } from "@/components/public/home/home-thuan";
import { KhoaHocSection } from "@/components/public/home/khoa-hoc";
import { PhanHoiSection } from "@/components/public/home/phan-hoi";
import { RobotTuLap } from "@/components/public/home/robot-tu-lap";
import { KhoiGocGiaDinhTrangChu } from "@/components/public/goc-gia-dinh/v2/khoi-trang-chu";
import { danhSachRouteV3, isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { DauTruongSection } from "@/components/public/home/sang-lap-dau-truong";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { trangTrangChu } from "@/components/public/v3/trang/trang-chu";
import { NAP_TRANG_CHU } from "@/components/public/v3/trang/nap-trang-chu";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import "@/app/(public)/pub-design/pub3-token.css";

const BASE_URL = "https://satarobo.vn";

export const metadata: Metadata = {
  title: { absolute: "Sata Robo — Học Viện Robotics & AI Đà Nẵng" },
  description: `Sata Robo - 2 cơ sở Robotics tại Đà Nẵng. Phần mềm Robosim - bắt buộc Cuộc thi 2026. Lớp ≤12 HV. Tặng ${TRIAL_LABEL}. Ưu đãi khai giảng đến ${MAX_DISCOUNT_OFFLINE}%.`,
  openGraph: voiAnhChiaSe({
    title: "Sata Robo – Trung tâm đào tạo STEM – Lập trình Robotics & AI",
    description: `Luyện thi Robosim · Tặng ${TRIAL_LABEL} · 2 cơ sở Đà Nẵng`,
    url: BASE_URL,
    siteName: "Sata Robo",
    images: [
      // Tệp og cũ (images/og/homepage) chưa từng có ⇒ 404 (đo 04/12). Ảnh chia sẻ mặc định: lib/seo/anh-chia-se.ts.
      ANH_CHIA_SE_MAC_DINH,
    ],
    locale: "vi_VN",
    type: "website",
  }),
  alternates: { canonical: BASE_URL },
};

export const revalidate = 60;

const orgJsonLd = organizationJsonLd();
const siteJsonLd = websiteJsonLd();

export default async function Page() {
  // PS-v3 (ADR-PS-03): đúng MỘT lời gọi, đọc LÚC CHẠY; trang giữ ISR 60 giây nên đổi cờ có hiệu lực sau ≤ 60 giây + 1 lượt yêu cầu.
  // Thân V3 tự nạp dữ liệu qua binding `trang-chu` (DungTrang) ⇒ không đọc dữ liệu của thân V2 khi V3 bật.
  const v3 = daChuyenV3("trang-chu", danhSachRouteV3());
  // Giá khoá + phản hồi phụ huynh độc lập nhau ⇒ lấy song song. Lỗi DB không làm sập trang:
  // giá thiếu thì thẻ bỏ dòng giá, phản hồi rỗng thì ẩn cả khối [05].
  const v2 = v3 ? null : await Promise.all([layGiaTrangChu(), getTestimonials("home")]).then(([gia, phanHoi]) => ({ gia, phanHoi }));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(orgJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(siteJsonLd) }} />
      {v3 ? <DungTrang trang={trangTrangChu} nap={NAP_TRANG_CHU} /> : <Hero soCoSo={operationalLocations().length} />}
      <LoiVaoQuaTrangTinh />
      {/* Trang ISR: bật / tắt cờ V2 thì đoạn này đổi theo ở lần dựng lại kế tiếp (≤ 60 giây). Cờ đọc đúng MỘT lần ([GGD-KC-05]). */}
      {isGocGiaDinhV2Enabled() ? <KhoiGocGiaDinhTrangChu disc={isDiscEnabled()} co={{ tuSach: isTuSachEnabled(), sucKhoe: isSucKhoeEnabled() }} /> : null}
      {/* Tám mục thân V2: phần tử con CẤP MỘT (test [GGD2-LV-01] canh cây trang); cờ V3 BẬT ⇒ không dựng. */}
      {v2 ? <KhoaHocSection gia={chuoiGiaThe(v2.gia)} /> : null}
      {v2 ? <RobotTuLap /> : null}
      {v2 ? <BuoiHocSection /> : null}
      {v2 ? <CamKetSection /> : null}
      {v2 ? <DauTruongSection /> : null}
      {v2 ? <PhanHoiSection danhSach={v2.phanHoi} /> : null}
      {v2 ? <FaqSection cauHoi={dungCauHoi(v2.gia)} /> : null}
      {v2 ? <LienHeForm variant="home" /> : null}
    </>
  );
}
