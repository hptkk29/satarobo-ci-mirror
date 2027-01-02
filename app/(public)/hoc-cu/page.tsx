import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { napHocCuDanhSach, trangHocCuDanhSach } from "@/components/public/v3/trang/catalogue";
import { danhSachRouteV3, routeV3DuocGoiTen } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import "@/app/(public)/pub-design/pub3-token.css";

// Học cụ ZMROBO — ĐANG ẨN (hồ sơ Bộ Công Thương mục 4: chưa đặt hàng được ⇒ tạm ẩn). Mặc định 404.
// Chỉ hiện khi danh sách route V3 có ĐÚNG khoá `hoc-cu` (dấu `*` KHÔNG bật) — dùng cho TEST. Khi hiện: `noindex`, giá «Liên hệ tư vấn», không giỏ.
// Bật cho PROD = quyết định của Owner (xem lịch sử `app/(public)/hoc-cu/layout.tsx`, đã xoá trong PR này, để biết các chỗ phải mở lại: header, menu mobile, footer, sitemap).
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Học cụ Robotics ZMROBO | Sata Robo",
  description: "Các bộ học cụ Robotics ZMROBO dùng trong lớp tại Sata Robo.",
  robots: { index: false, follow: false },
};

export default async function Page() {
  if (!daChuyenV3("hoc-cu", danhSachRouteV3()) || !routeV3DuocGoiTen("hoc-cu")) notFound();
  return <DungTrang trang={trangHocCuDanhSach} nap={napHocCuDanhSach} />;
}
