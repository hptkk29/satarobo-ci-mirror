/**
 * Thân bài viết (Markdown đã lọc). Cùng bộ plugin với bản V2 (`gfm` + `raw` + `sanitize` + gắn `id` cho h2 để mục lục bấm tới được) — nội dung không đổi một chữ.
 * Phần tử đầu ra mang lớp `pub-tt-*` của V3 (không dùng `.prose`/`.pub-md` của giao diện V2). `h1` bị bỏ vì tiêu đề bài đã ở đầu trang.
 * ĐÂY LÀ CHỖ NỐI cho blocks renderer của lane C: khi bài có nội dung dạng khối (`noiDung.loai === "khoi"`), `ThanBai` ở `bai/index.tsx` chọn bộ vẽ khác; markdown giữ cho bài cũ.
 */
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { rehypeIdMuc } from "@/components/blog/rehype-id-muc";
import { laAnhKhoCucBo } from "@/lib/media/url-anh";

const thanhPhan: Components = {
  h1: () => null,
  h2: ({ id, children }) => (
    <h2 id={id} className="pub-tt-h2 pub-t-h3">
      {children}
    </h2>
  ),
  h3: ({ children }) => <h3 className="pub-tt-h3 pub-t-title">{children}</h3>,
  h4: ({ children }) => <h4 className="pub-tt-h4 pub-t-title">{children}</h4>,
  p: ({ children }) => <p className="pub-tt-doan pub-t-body-l">{children}</p>,
  ul: ({ children }) => <ul className="pub-tt-ds pub-t-body-l">{children}</ul>,
  ol: ({ children }) => <ol className="pub-tt-ds pub-tt-ds--so pub-t-body-l">{children}</ol>,
  li: ({ children }) => <li>{children}</li>,
  a: ({ href, children }) => (
    <a className="pub-tt-lk" href={href} target={href?.startsWith("http") ? "_blank" : undefined} rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}>
      {children}
    </a>
  ),
  img: ({ src, alt }) => {
    if (!src || typeof src !== "string") return null;
    return (
      <span className="pub-tt-hinh">
        <Image src={src} alt={alt ?? ""} width={800} height={450} sizes="(max-width: 1023px) 100vw, 640px" className="pub-tt-hinh-anh" unoptimized={laAnhKhoCucBo(src)} />
      </span>
    );
  },
  blockquote: ({ children }) => <blockquote className="pub-tt-trich pub-t-h3">{children}</blockquote>,
  // Bảng có ô dài đẩy tràn ngang ở 390px ⇒ bọc vùng cuộn ngang.
  table: ({ children }) => (
    <div className="pub-tt-bang">
      <table>{children}</table>
    </div>
  ),
  hr: () => <hr className="pub-tt-ke" />,
  pre: ({ children }) => <pre className="pub-tt-ma">{children}</pre>,
};

export function BaiMarkdown({ noiDung }: { noiDung: string }) {
  if (!noiDung.trim()) return null;
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize, rehypeIdMuc]} components={thanhPhan}>
      {noiDung}
    </ReactMarkdown>
  );
}
