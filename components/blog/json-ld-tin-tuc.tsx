import { blogPostingJsonLd, breadcrumbJsonLd, jsonLdScript } from "@/lib/seo/jsonld";

/** JSON-LD của khu Tin tức — ĐÚNG như bản V2 phát ở `app/(public)/tin-tuc/**`; nhánh V3 dùng lại để JSON-LD không đổi khi bật cờ (CORE-06: dangerouslySetInnerHTML chỉ cho JSON-LD). */
export function JsonLdTinTucDanhSach() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: jsonLdScript(
          breadcrumbJsonLd([
            { name: "Trang chủ", url: "/" },
            { name: "Tin tức", url: "/tin-tuc" },
          ]),
        ),
      }}
    />
  );
}

export function JsonLdTinTucBai({
  post,
}: {
  post: { title: string; slug: string; excerpt: string; coverImage: string | null; publishedAt: Date | null; updatedAt: Date; category: string | null };
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            breadcrumbJsonLd([
              { name: "Trang chủ", url: "/" },
              { name: "Tin tức", url: "/tin-tuc" },
              { name: post.title, url: `/tin-tuc/${post.slug}` },
            ]),
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            blogPostingJsonLd({
              title: post.title,
              slug: post.slug,
              excerpt: post.excerpt,
              coverImage: post.coverImage,
              publishedAt: post.publishedAt,
              updatedAt: post.updatedAt,
              author: { name: null },
              category: post.category,
            }),
          ),
        }}
      />
    </>
  );
}
