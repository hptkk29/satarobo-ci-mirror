import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TrangDauTu } from "@/components/public/dau-tu/trang-dau-tu";
import { TINH_THANH } from "@/lib/dau-tu/tinh";
import { isDauTuEnabled, routeV3DuocGoiTen } from "@/lib/flags";

// Đọc cờ lúc chạy ⇒ ISR. Cờ `DAU_TU_ENABLED` tắt ⇒ 404.
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Kết nối đầu tư vào hệ sinh thái Sata — Sata Robo",
  description: "Cơ hội kết nối đầu tư vào hệ sinh thái giáo dục công nghệ Sata. Để lại thông tin để gặp trực tiếp Tổng Giám đốc.",
  alternates: { canonical: "https://satarobo.vn/dau-tu" },
};

export default function DauTuPage() {
  if (!isDauTuEnabled()) notFound();
  return <TrangDauTu tinhThanh={TINH_THANH} coNhuongQuyen={routeV3DuocGoiTen("nhuong-quyen")} />;
}
