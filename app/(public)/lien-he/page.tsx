import { ANH_CHIA_SE_MAC_DINH, voiAnhChiaSe } from "@/lib/seo/anh-chia-se";
import type { Metadata } from "next";
import { SATA_ROBO_CONTACT, SATA_ROBO_PHONE } from "@/lib/locations";
import { JsonLdLienHe } from "@/components/public/json-ld-lien-he";
import { LienHeV3 } from "@/components/public/v3/trang/lien-he-v3";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { LienHeNoiDung } from "./noi-dung";

const BASE_URL = "https://satarobo.vn";

export const revalidate = 60;

export const metadata: Metadata = {
  title: { absolute: "Liên hệ — Sata Robo Đà Nẵng" },
  description: `Liên hệ Sata Robo — Hotline ${SATA_ROBO_PHONE.hien}, email ${SATA_ROBO_CONTACT.emails.general}. 2 cơ sở tại Đà Nẵng.`,
  alternates: { canonical: `${BASE_URL}/lien-he` },
  openGraph: voiAnhChiaSe({
    title: "Liên hệ — Sata Robo",
    description: `Hotline ${SATA_ROBO_PHONE.hien} — phản hồi 30 phút giờ hành chính.`,
    url: `${BASE_URL}/lien-he`,
    siteName: "Sata Robo",
    images: [ANH_CHIA_SE_MAC_DINH], // trước: ảnh stock Unsplash (không phải Sata Robo) — Owner 04/12
  }),
};

// Giao diện chép từ Contact.dc.html (artifact "Sata Robo — Website mới"): xem ./noi-dung.tsx. Hiệu ứng nào
// artifact có thì giữ (fx.js lo); số liệu/giờ/địa chỉ đọc từ lib/locations.
export default function ContactPage() {
  if (daChuyenV3("lien-he", danhSachRouteV3())) return <LienHeV3 />;
  return (
    <>
      <JsonLdLienHe />
      <LienHeNoiDung />
    </>
  );
}
