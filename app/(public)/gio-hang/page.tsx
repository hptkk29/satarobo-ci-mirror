import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { napGioHang, trangGioHang } from "@/components/public/v3/trang/thuong-mai";
import { danhSachRouteV3, routeV3DuocGoiTen } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import "@/app/(public)/pub-design/pub3-token.css";

// Giỏ hàng (Figma SRD·07). ROUTE MỚI, chạm đường tiền ⇒ chỉ mở khi cờ route có ĐÚNG khoá `gio-hang` (`*` KHÔNG bật); mặc định 404.
// Giỏ nằm ở TRÌNH DUYỆT ({loai,id,soLuong}); server chỉ đưa BẢNG GIÁ đọc từ danh sách khoá online công khai (ISR). Không phiên, không searchParams, không ghi gì.
export const revalidate = 60;

export const metadata: Metadata = { title: "Giỏ hàng | Sata Robo", robots: { index: false, follow: false } };

export default async function Page() {
  if (!daChuyenV3("gio-hang", danhSachRouteV3()) || !routeV3DuocGoiTen("gio-hang")) notFound();
  return <DungTrang trang={trangGioHang(routeV3DuocGoiTen("thanh-toan"))} nap={napGioHang} />;
}
