// lib/news/blocks-to-text.ts — chiếu khối → Markdown/văn bản thuần (MỘT CHIỀU, từ khối ra).
//
// Dùng để điền cột `News.content` cho bài viết dạng khối: tìm kiếm admin, số phút đọc, bài liên quan,
// OG, mục lục… vẫn đọc được `content` như trước. Khối là SỰ THẬT; `content` chỉ là bản chiếu.
import { inlineToText, type NewsBlock, type NewsContent, type NewsInline } from "./content-schema";

export function inlineMd(children: readonly NewsInline[]): string {
  return children
    .map((c) => {
      let t = c.text;
      const marks = c.marks ?? [];
      if (marks.includes("code")) t = `\`${t}\``;
      if (marks.includes("bold")) t = `**${t}**`;
      if (marks.includes("italic")) t = `*${t}*`;
      return c.type === "link" ? `[${t}](${c.href})` : t;
    })
    .join("");
}

function blockMd(b: NewsBlock): string {
  switch (b.type) {
    case "paragraph":
      return inlineMd(b.children);
    case "heading":
      return `${"#".repeat(b.level)} ${b.text}`;
    case "image":
      return `![${b.alt.replace(/[\][]/g, "")}](${b.src})`;
    case "quote":
      return `> ${inlineMd(b.children)}`;
    case "list":
      return b.items.map((it, i) => `${b.ordered ? `${i + 1}.` : "-"} ${inlineMd(it)}`).join("\n");
    case "embed":
      return `[Video: ${b.title}](https://www.youtube.com/watch?v=${b.videoId})`;
    case "legacy_markdown":
      return b.markdown;
  }
}

/** Chiếu thành Markdown (đủ cho `News.content`). */
export function blocksToMarkdown(content: NewsContent): string {
  return content.blocks.map(blockMd).join("\n\n");
}

/** Văn bản thuần (đếm chữ/số phút đọc/trích đoạn). */
export function blocksToPlainText(content: NewsContent): string {
  return content.blocks
    .map((b) => {
      switch (b.type) {
        case "paragraph":
        case "quote":
          return inlineToText(b.children);
        case "heading":
          return b.text;
        case "image":
          return b.alt;
        case "list":
          return b.items.map(inlineToText).join("\n");
        case "embed":
          return b.title;
        case "legacy_markdown":
          return b.markdown;
      }
    })
    .join("\n");
}
