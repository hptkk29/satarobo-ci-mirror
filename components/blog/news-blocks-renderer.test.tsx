import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { NewsContent } from "@/lib/news/content-schema";
import { NewsBlocksRenderer } from "./news-blocks-renderer";

const render = (blocks: NewsContent["blocks"], mediaBaseUrl?: string) =>
  renderToStaticMarkup(<NewsBlocksRenderer content={{ version: 1, blocks }} mediaBaseUrl={mediaBaseUrl} />);

describe("NewsBlocksRenderer (thuần)", () => {
  it("chữ luôn bị escape — không HTML thô lọt ra", () => {
    const h = render([{ type: "paragraph", children: [{ type: "text", text: '<script>alert(1)</script><img src=x onerror=1>' }] }]);
    expect(h).not.toContain("<script>");
    expect(h).toContain("&lt;script&gt;");
    expect(h).not.toContain("<img");
  });
  it("tiêu đề H2 có id (mục lục), đậm/nghiêng/mã, link ngoài có rel an toàn", () => {
    const h = render([
      { type: "heading", level: 2, text: "Mục một" },
      {
        type: "paragraph",
        children: [
          { type: "text", text: "đậm", marks: ["bold"] },
          { type: "link", href: "https://satarobo.vn/x", text: "link" },
          { type: "link", href: "/tin-tuc/a", text: "nội bộ" },
        ],
      },
    ]);
    expect(h).toMatch(/<h2 id="[^"]+">Mục một<\/h2>/);
    expect(h).toContain("<strong>đậm</strong>");
    expect(h).toContain('target="_blank" rel="noopener noreferrer"');
    expect(h).toMatch(/<a href="\/tin-tuc\/a">/);
  });
  it("ảnh: có alt; khoá media: chỉ hiện khi có gốc URL cấu hình, và dựng đúng URL", () => {
    const b: NewsContent["blocks"] = [{ type: "image", src: "media:news/ab/abc/800w.webp", alt: "Robot", caption: "Chú thích" }];
    expect(render(b)).toBe(render(b, undefined)); // không cấu hình ⇒ cùng kết quả
    expect(renderToStaticMarkup(<NewsBlocksRenderer content={{ version: 1, blocks: b }} mediaBaseUrl="" />)).not.toContain("<img");
    const h = render(b, "https://media.satarobo.vn/");
    expect(h).toContain('src="https://media.satarobo.vn/news/ab/abc/800w.webp"');
    expect(h).toContain('alt="Robot"');
    expect(h).toContain("<figcaption>Chú thích</figcaption>");
  });
  it("ảnh kho cục bộ phát THẲNG (không qua /_next/image — gỡ bài có hiệu lực ≤ 60 giây); xem trước admin cũng vậy", () => {
    const b: NewsContent["blocks"] = [{ type: "image", src: "media:news/ab/abc.webp", alt: "Robot", width: 800, height: 450 }];
    const h = render(b, "/api/news-media");
    expect(h).toContain('src="/api/news-media/news/ab/abc.webp"');
    expect(h).not.toContain("/_next/image");
    expect(h).toContain('alt="Robot"');
    expect(h.toLowerCase()).not.toContain("srcset"); // unoptimized ⇒ Next bỏ srcSet/sizes (get-img-props: `sizes: undefined`) — một URL duy nhất, không biến thể cache
    const xt = renderToStaticMarkup(<NewsBlocksRenderer content={{ version: 1, blocks: b }} mediaBaseUrl="/api/admin/news/media" xemTruoc />);
    expect(xt).toContain('src="/api/admin/news/media/news/ab/abc.webp"');
    expect(xt).not.toContain("/_next/image");
  });
  it("embed chỉ là iframe youtube-nocookie dựng từ videoId", () => {
    const h = render([{ type: "embed", provider: "youtube", videoId: "dQw4w9WgXcQ", title: "V" }]);
    expect(h).toContain('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"');
  });
  it("khối markdown cũ vẫn dựng qua renderer có sanitize (script bị lọc)", () => {
    const h = render([{ type: "legacy_markdown", markdown: "| a | b |\n|---|---|\n| 1 | 2 |\n\n<script>alert(1)</script>" }]);
    expect(h).toContain("<table");
    expect(h).not.toContain("<script");
  });
  it("danh sách và trích dẫn", () => {
    const h = render([
      { type: "list", ordered: true, items: [[{ type: "text", text: "a" }], [{ type: "text", text: "b" }]] },
      { type: "quote", children: [{ type: "text", text: "hay" }], cite: "X" },
    ]);
    expect(h).toContain("<ol><li>");
    expect(h).toContain("<blockquote>");
    expect(h).toContain("<footer>X</footer>");
  });
});
