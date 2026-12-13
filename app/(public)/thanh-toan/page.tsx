import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { trangThanhToan } from "@/components/public/v3/trang/thuong-mai";
import { danhSachRouteV3, routeV3DuocGoiTen } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import "@/app/(public)/pub-design/pub3-token.css";

// Thanh toán (Figma SRD·07). Chạm đường tiền ⇒ chỉ mở khi cờ route có ĐÚNG khoá `thanh-toan` (`*` KHÔNG bật); mặc định 404.
// Thanh toán trực tuyến CHƯA mở: trang THẬT chỉ hiện «Thanh toán trực tuyến chưa mở» + «Nhờ tư vấn đặt khoá» → /lien-he. Không ô nhập, không QR, không số tiền.
// Các màn QR / kết quả / form chỉ ở /test-ui/pub3/thanh-toan (production ⇒ 404), dữ liệu giả.
export const revalidate = 300;

export const metadata: Metadata = { title: "Thanh toán | Sata Robo", robots: { index: false, follow: false } };

export default async function Page() {
  if (!daChuyenV3("thanh-toan", danhSachRouteV3()) || !routeV3DuocGoiTen("thanh-toan")) notFound();
  return <DungTrang trang={trangThanhToan(routeV3DuocGoiTen("gio-hang"))} nap={{}} />;
}
