import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDiscEnabled, isDiscMoiEnabled } from "@/lib/flags";
import { HoSoTuLienKet } from "./ho-so-tu-lien-ket";
import "@/app/(public)/pub-design/disc-v2.css";
import "@/app/(public)/pub-design/disc.css";

// TRANG VỎ của liên kết hồ sơ trong EMAIL: `/disc/xem#<token>`. Token nằm ở FRAGMENT ⇒ KHÔNG BAO GIỜ tới máy chủ qua URL: không vào access log của proxy (Caddy ghi cả đường dẫn),
// không vào Sentry URL phía máy chủ, Referer, GA4/Meta. Trang này không biết token và KHÔNG chứa dữ liệu của trẻ: nó chỉ là vỏ; thành phần client đọc `location.hash`,
// gửi token ở THÂN `POST /api/disc/xem`, nhận dữ liệu hồ sơ, rồi xoá fragment khỏi thanh địa chỉ.
// Cờ đọc từ env lúc CHẠY ⇒ động. Không lập chỉ mục, không bản chụp, KHÔNG gửi Referer; tiêu đề trung tính (không tên, không điểm).
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Hồ sơ Robot tính cách | Sata Robo",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    noarchive: true,
    nosnippet: true,
  },
  referrer: "no-referrer",
};

export default function HoSoPage() {
  // Trang vỏ của liên kết thư E01 (DISC MỚI): cờ DISC tắt HOẶC cờ DISC MỚI tắt ⇒ 404 (W15: không theo cờ V2).
  if (!isDiscEnabled() || !isDiscMoiEnabled()) notFound();
  return <HoSoTuLienKet />;
}
