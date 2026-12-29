import { breadcrumbJsonLd, jsonLdScript } from "@/lib/seo/jsonld";
import { LEGAL_INDEX_SLUG } from "@/lib/legal-pages";

/**
 * JSON-LD BreadcrumbList của khu «Chính sách» — ĐÚNG như `KhungChinhSach` (V2) đang phát. Dùng cho nhánh V3 để JSON-LD không đổi khi bật cờ.
 * (`dangerouslySetInnerHTML` chỉ cho script JSON-LD — CORE-06; khối V3 trong `components/public/v3/**` không được dùng.)
 */
export function JsonLdPhapLy({ slug, tenTrang }: { slug: string; tenTrang: string }) {
  const laMucLuc = slug === LEGAL_INDEX_SLUG;
  const breadcrumb = breadcrumbJsonLd([
    { name: "Trang chủ", url: "/" },
    ...(laMucLuc ? [] : [{ name: "Chính sách", url: `/${LEGAL_INDEX_SLUG}` }]),
    { name: tenTrang, url: `/${slug}` },
  ]);
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumb) }} />;
}
