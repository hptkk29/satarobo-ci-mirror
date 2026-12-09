import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { napKhoaOnlineChiTiet, trangKhoaOnlineChiTiet } from "@/components/public/v3/trang/catalogue";
import { danhSachRouteV3, routeV3DuocGoiTen } from "@/lib/flags";
import { docChiTietKhoaOnline } from "@/lib/public-site/bindings/khoa-online";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { breadcrumbJsonLd, jsonLdScript } from "@/lib/seo/jsonld";
import "@/app/(public)/pub-design/pub3-token.css";

// Chi tiết khoá Online. Route MỚI ⇒ cờ route `khoa-online` TẮT ⇒ 404 (cả trang lẫn metadata: cờ TẮT thì KHÔNG đọc DB, KHÔNG lộ tên khoá).
// Khoá không công khai (nháp / tạm ngừng / hết hạn bán / không tồn tại) ⇒ nguồn trả null ⇒ 404.
// Nút «Thêm vào giỏ» chỉ có khi cờ route `gio-hang` được GỌI ĐÚNG TÊN (`*` không bật — giỏ chạm đường tiền); khối chỉ nhận boolean, không đọc cờ.
export const revalidate = 300;

const BASE_URL = "https://satarobo.vn";
const bat = () => daChuyenV3("khoa-online", danhSachRouteV3());

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  if (!bat()) return { title: "Không tìm thấy trang | Sata Robo", robots: { index: false, follow: false } };
  const { slug } = await params;
  const kq = await docChiTietKhoaOnline(slug.toLowerCase());
  if (kq.trangThai !== "ok") return { title: "Khoá online | Sata Robo" };
  const k = kq.du;
  return {
    title: k.seoTitle ?? `${k.ten} | Khoá online Sata Robo`,
    description: k.seoDescription ?? (k.moTa || undefined),
    alternates: { canonical: `${BASE_URL}/khoa-online/${k.slug}` },
    robots: { index: true, follow: true },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  if (!bat()) notFound();
  const slug = (await params).slug.toLowerCase();
  const kq = await docChiTietKhoaOnline(slug);
  if (kq.trangThai === "khong-co") notFound();
  if (kq.trangThai === "loi") throw new Error("Không đọc được nguồn catalogue công khai"); // KHÔNG cache trang rỗng: ISR giữ bản cũ, người xem thấy trang lỗi
  const ten = kq.trangThai === "ok" ? kq.du.ten : "Khoá online";
  const vun = breadcrumbJsonLd([{ name: "Trang chủ", url: "/" }, { name: "Khoá online", url: "/khoa-online" }, { name: ten, url: `/khoa-online/${slug}` }]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(vun) }} />
      <DungTrang trang={trangKhoaOnlineChiTiet(slug, ten, routeV3DuocGoiTen("gio-hang"))} nap={napKhoaOnlineChiTiet(slug)} />
    </>
  );
}
