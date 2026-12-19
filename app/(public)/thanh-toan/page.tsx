import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { napGioHang, trangThanhToan } from "@/components/public/v3/trang/thuong-mai";
import { danhSachRouteV3, routeV3DuocGoiTen } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import "@/app/(public)/pub-design/pub3-token.css";

// Thanh toán (Figma SRD·07). Chạm đường tiền ⇒ chỉ mở khi cờ route có ĐÚNG khoá `thanh-toan` (`*` KHÔNG bật); mặc định 404.
// 13/12/2026 (Owner mở mua khoá online): bước «Thông tin» THẬT — form phụ huynh + học viên, đơn tạo qua Server Action `lib/ban-khoa-online/actions.ts`
// (action kiểm lại ĐÚNG cờ này). Giá hiển thị đọc từ bảng giá công khai (ISR); máy chủ tính lại giá khi tạo đơn. QR ở /thanh-toan/don/<mã>.
export const revalidate = 300;

export const metadata: Metadata = { title: "Thanh toán | Sata Robo", robots: { index: false, follow: false } };

export default async function Page() {
  if (!daChuyenV3("thanh-toan", danhSachRouteV3()) || !routeV3DuocGoiTen("thanh-toan")) notFound();
  return <DungTrang trang={trangThanhToan(routeV3DuocGoiTen("gio-hang"))} nap={napGioHang} />;
}
