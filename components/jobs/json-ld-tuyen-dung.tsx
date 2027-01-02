import { breadcrumbJsonLd, jsonLdScript } from "@/lib/seo/jsonld";

/** JSON-LD BreadcrumbList của khu Tuyển dụng — ĐÚNG như bản V2 phát ở `app/(public)/tuyen-dung/**`. Dùng cho nhánh V3 để JSON-LD không đổi khi bật cờ (CORE-06: dangerouslySetInnerHTML chỉ cho JSON-LD). */
export function JsonLdTuyenDung({ viTri }: { viTri?: { tieuDe: string; slug: string } }) {
  const muc = [
    { name: "Trang chủ", url: "/" },
    { name: "Tuyển dụng", url: "/tuyen-dung" },
    ...(viTri ? [{ name: viTri.tieuDe, url: `/tuyen-dung/${viTri.slug}` }] : []),
  ];
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd(muc)) }} />;
}
