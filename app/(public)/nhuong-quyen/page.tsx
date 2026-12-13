import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NhuongQuyenV3 } from "@/components/public/v3/trang/nhuong-quyen-v3";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";

// Trang CHƯA công khai (Owner 01/12/2026): chỉ tồn tại khi cờ route V3 (`danhSachRouteV3`) có khoá `nhuong-quyen` (TEST); cờ tắt ⇒ 404. Luôn noindex.
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Nhượng quyền — Sata Robo",
  robots: { index: false, follow: false, nocache: true },
};

export default function NhuongQuyenPage() {
  if (!daChuyenV3("nhuong-quyen", danhSachRouteV3())) notFound();
  return <NhuongQuyenV3 />;
}
