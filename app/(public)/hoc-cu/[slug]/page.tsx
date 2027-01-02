import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { napHocCuChiTiet, trangHocCuChiTiet } from "@/components/public/v3/trang/catalogue";
import { danhSachRouteV3, routeV3DuocGoiTen } from "@/lib/flags";
import { docChiTietHocCu } from "@/lib/public-site/bindings/hoc-cu";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import "@/app/(public)/pub-design/pub3-token.css";

// Chi tiết học cụ — cùng cổng với /hoc-cu (chỉ khi cờ gọi ĐÚNG tên `hoc-cu`), luôn `noindex`. Không giỏ, không số lượng: hành động duy nhất là tư vấn → /lien-he.
export const revalidate = 300;

export const metadata: Metadata = { title: "Học cụ ZMROBO | Sata Robo", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  if (!daChuyenV3("hoc-cu", danhSachRouteV3()) || !routeV3DuocGoiTen("hoc-cu")) notFound();
  const slug = (await params).slug.toLowerCase();
  const kq = await docChiTietHocCu(slug);
  if (kq.trangThai === "khong-co") notFound();
  if (kq.trangThai === "loi") throw new Error("Không đọc được nguồn catalogue công khai"); // KHÔNG cache trang rỗng: ISR giữ bản cũ, người xem thấy trang lỗi
  return <DungTrang trang={trangHocCuChiTiet(kq.trangThai === "ok" ? kq.du.ten : "Học cụ")} nap={napHocCuChiTiet(slug)} />;
}
