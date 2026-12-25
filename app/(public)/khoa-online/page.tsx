import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { napKhoaOnlineDanhSach, trangKhoaOnlineDanhSach } from "@/components/public/v3/trang/catalogue";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import "@/app/(public)/pub-design/pub3-token.css";

// Khoá online (Figma SRD·03). ROUTE MỚI: chưa có bản V2 ⇒ cờ route `khoa-online` TẮT ⇒ 404 (PROD không lộ trang cho tới khi Owner bật).
// ISR (ADR-PS-03): không `searchParams` / cookies — bộ lọc, sắp xếp chạy ở trình duyệt. Chỉ ĐỌC catalogue công khai; không giỏ, không đơn, không thanh toán.
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Khoá online | Sata Robo",
  description: "Khoá học Robotics và lập trình học online ở nhà trên máy tính hoặc máy tính bảng, có bài học thử.",
  alternates: { canonical: "https://satarobo.vn/khoa-online" },
  robots: { index: true, follow: true },
};

export default async function Page() {
  if (!daChuyenV3("khoa-online", danhSachRouteV3())) notFound();
  return <DungTrang trang={trangKhoaOnlineDanhSach} nap={napKhoaOnlineDanhSach} />;
}
