/**
 * Thân văn bản pháp lý (Markdown đã lọc). Cùng bộ plugin với bản V2 (`gfm` + `raw` + `sanitize`) — văn bản không đổi một chữ.
 * Phần tử đầu ra mang lớp `pub-pl-*` của V3 (không dùng `.prose`/`.pol-*` của giao diện V2). `h1` bị bỏ vì tiêu đề trang đã ở đầu trang.
 */
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

const thanhPhan: Components = {
  h1: () => null,
  h2: ({ children }) => <h3 className="pub-pl-h3 pub-t-title">{children}</h3>,
  h3: ({ children }) => <h3 className="pub-pl-h3 pub-t-title">{children}</h3>,
  h4: ({ children }) => <h4 className="pub-pl-h4 pub-t-body-sb">{children}</h4>,
  p: ({ children }) => <p className="pub-pl-doan pub-t-body-l">{children}</p>,
  ul: ({ children }) => <ul className="pub-pl-ds pub-t-body-l">{children}</ul>,
  ol: ({ children }) => <ol className="pub-pl-ds pub-pl-ds--so pub-t-body-l">{children}</ol>,
  li: ({ children }) => <li>{children}</li>,
  a: ({ href, children }) => (
    <a className="pub-pl-lk" href={href} target={href?.startsWith("http") ? "_blank" : undefined} rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}>
      {children}
    </a>
  ),
  // Bảng có ô dài đẩy tràn ngang ở 390px ⇒ bọc vùng cuộn ngang.
  table: ({ children }) => (
    <div className="pub-pl-bang">
      <table>{children}</table>
    </div>
  ),
  // Trích dẫn trong văn bản pháp lý = ghi chú nổi bật, không phải khối trích dẫn dạng báo.
  blockquote: ({ children }) => <div className="pub-pl-ghi-chu">{children}</div>,
  hr: () => <hr className="pub-pl-ke" />,
  // Văn bản pháp lý không có ảnh: bỏ `img` (không nạp ảnh ngoài kho).
  img: () => null,
};

export function VanBanMarkdown({ noiDung }: { noiDung: string }) {
  if (!noiDung.trim()) return null;
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize]} components={thanhPhan}>
      {noiDung}
    </ReactMarkdown>
  );
}
