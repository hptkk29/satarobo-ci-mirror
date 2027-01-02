// components/blog/news-blocks-renderer.tsx — RENDERER THUẦN cho bài tin tức dạng khối (OD-10).
//
// Nhận tài liệu ĐÃ parse (`NewsContent`), không đọc DB, không `dangerouslySetInnerHTML`: mọi chữ do React escape.
// Dùng ở phía SERVER (trang public) và ở xem trước của editor admin. Giao diện V3 do lane khác đổi lớp CSS:
// ở đây chỉ phát thẻ ngữ nghĩa trong `article.prose.pub-md` — cùng khung với `MarkdownRenderer variant="pub"`.
import Image from "next/image";
import type { ReactNode } from "react";
import { MarkdownRenderer } from "@/components/blog/markdown-renderer";
import { boCapIdMuc } from "@/components/blog/tin-tuc-thuan";
import { laAnhKhoCucBo, urlAnhCongKhai } from "@/lib/media/url-anh";
import type { NewsBlock, NewsContent, NewsInline } from "@/lib/news/content-schema";

function Inline({ nodes }: { nodes: readonly NewsInline[] }): ReactNode {
  return nodes.map((n, i) => {
    let el: ReactNode = n.text;
    const marks = n.marks ?? [];
    if (marks.includes("code")) el = <code>{el}</code>;
    if (marks.includes("bold")) el = <strong>{el}</strong>;
    if (marks.includes("italic")) el = <em>{el}</em>;
    if (n.type === "link") {
      const ngoai = /^https?:\/\//.test(n.href);
      el = (
        <a href={n.href} {...(ngoai ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {el}
        </a>
      );
    }
    return <span key={i}>{el}</span>;
  });
}

function Block({ block, capId, media, xemTruoc }: { block: NewsBlock; capId: (t: string) => string; media?: string; xemTruoc?: boolean }): ReactNode {
  switch (block.type) {
    case "paragraph":
      return (
        <p>
          <Inline nodes={block.children} />
        </p>
      );
    case "heading": {
      if (block.level === 2) return <h2 id={capId(block.text)}>{block.text}</h2>;
      return block.level === 3 ? <h3>{block.text}</h3> : <h4>{block.text}</h4>;
    }
    case "image": {
      const src = urlAnhCongKhai(block.src, media);
      if (!src) return null;
      // Ảnh từ kho cục bộ (đường dẫn bắt đầu bằng "/"): dùng `next/image` NHƯNG `unoptimized` — phát thẳng từ kho (đã là WebP ≤ 1600 px) để gỡ bài/tắt cờ có
      // hiệu lực trong ≤ 60 giây (bộ tối ưu giữ biến thể ≥ 4 giờ; xem lib/media/url-anh.ts). Xem trước admin cũng không qua bộ tối ưu (route admin cần phiên).
      // Ảnh host ngoài (CDN cũ) giữ thẻ <img>.
      const cucBo = src.startsWith("/");
      return (
        <figure className="my-6">
          {cucBo ? (
            <Image
              src={src}
              alt={block.alt}
              width={block.width ?? 1200}
              height={block.height ?? 675}
              sizes="(max-width: 768px) 100vw, 768px"
              unoptimized={xemTruoc || laAnhKhoCucBo(src)}
              className="h-auto w-full rounded-2xl"
            />
          ) : (
            <img
              src={src}
              alt={block.alt}
              loading="lazy"
              decoding="async"
              {...(block.width && block.height ? { width: block.width, height: block.height } : {})}
              className="h-auto w-full rounded-2xl"
            />
          )}
          {block.caption ? <figcaption>{block.caption}</figcaption> : null}
        </figure>
      );
    }
    case "quote":
      return (
        <blockquote>
          <Inline nodes={block.children} />
          {block.cite ? <footer>{block.cite}</footer> : null}
        </blockquote>
      );
    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag>
          {block.items.map((it, i) => (
            <li key={i}>
              <Inline nodes={it} />
            </li>
          ))}
        </Tag>
      );
    }
    case "embed":
      return (
        <div className="my-6 aspect-video w-full overflow-hidden rounded-2xl">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${block.videoId}`}
            title={block.title}
            loading="lazy"
            allow="encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="h-full w-full border-0"
          />
        </div>
      );
    case "legacy_markdown":
      // Phần Markdown cũ chưa ánh xạ được: vẫn qua `rehype-sanitize` như trước.
      return <MarkdownRenderer content={block.markdown} variant="pub" />;
  }
}

export function NewsBlocksRenderer({ content, mediaBaseUrl, xemTruoc }: { content: NewsContent; mediaBaseUrl?: string; xemTruoc?: boolean }) {
  const capId = boCapIdMuc();
  return (
    <article className="prose max-w-none pub-md">
      {content.blocks.map((b, i) => (
        <Block key={i} block={b} capId={capId} media={mediaBaseUrl} xemTruoc={xemTruoc} />
      ))}
    </article>
  );
}
