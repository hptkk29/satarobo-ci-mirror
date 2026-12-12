// lib/news/markdown-to-blocks.ts — bộ chuyển Markdown CŨ → khối (OD-10: bài cũ không đổi cách hiển thị).
//
// NGUYÊN TẮC: KHÔNG MẤT DỮ LIỆU. Chỉ chuyển những cấu trúc hiểu chắc chắn; mọi đoạn còn lại
// (bảng, code, HTML, danh sách lồng, link tham chiếu, URL trần tự thành link…) giữ NGUYÊN VĂN trong
// một khối `legacy_markdown` — renderer public vẫn dựng nó bằng `MarkdownRenderer` (sanitize) như trước.
// Chạy khi NGƯỜI SỬA mở bài cũ trong editor; đường đọc public KHÔNG tự chuyển (bài `blocks=null` vẫn dùng Markdown).
import {
  NEWS_CONTENT_SCHEMA_VERSION,
  laLinkHopLe,
  laNguonAnhHopLe,
  type NewsBlock,
  type NewsContent,
  type NewsInline,
} from "./content-schema";

type Mark = "bold" | "italic" | "code";

const INLINE_RE =
  /\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|(?<![A-Za-z0-9_])_([^_\n]+)_(?![A-Za-z0-9_])|`([^`\n]+)`|\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/** Còn ký hiệu Markdown/HTML/URL trần ⇒ không chắc chuyển đúng ⇒ để khối legacy. */
const CON_KY_HIEU = /[*_`[\]<>\\~|]|&(?:#|\w+;)|https?:\/\/|www\./i;

function plain(s: string): NewsInline[] | null {
  return CON_KY_HIEU.test(s) ? null : s.length ? [{ type: "text", text: s }] : [];
}

/** Phân tích inline; `null` nếu có bất kỳ phần nào không chắc chắn. */
export function parseInline(src: string): NewsInline[] | null {
  const out: NewsInline[] = [];
  let last = 0;
  INLINE_RE.lastIndex = 0;
  const push = (text: string, marks?: Mark[]) => {
    if (!text) return;
    const prev = out[out.length - 1];
    const same = (a?: Mark[], b?: Mark[]) => (a ?? []).join() === (b ?? []).join();
    if (prev && prev.type === "text" && same(prev.marks, marks)) prev.text += text;
    else out.push(marks?.length ? { type: "text", text, marks } : { type: "text", text });
  };
  for (let m = INLINE_RE.exec(src); m; m = INLINE_RE.exec(src)) {
    const before = plain(src.slice(last, m.index));
    if (before === null) return null;
    for (const b of before) if (b.type === "text") push(b.text);

    if (m[1] !== undefined || m[2] !== undefined) {
      const inner = m[1] ?? m[2]!;
      if (plain(inner) === null) return null;
      push(inner, ["bold"]);
    } else if (m[3] !== undefined || m[4] !== undefined) {
      const inner = m[3] ?? m[4]!;
      if (plain(inner) === null) return null;
      push(inner, ["italic"]);
    } else if (m[5] !== undefined) {
      if (/[<>&\\]/.test(m[5])) return null;
      push(m[5], ["code"]);
    } else {
      if (src[m.index - 1] === "!") return null; // ảnh inline `![..](..)` — không phải link
      const label = m[6]!;
      const href = m[7]!;
      if (plain(label) === null || !laLinkHopLe(href)) return null;
      out.push({ type: "link", href, text: label });
    }
    last = m.index + m[0].length;
  }
  const tail = plain(src.slice(last));
  if (tail === null) return null;
  for (const t of tail) if (t.type === "text") push(t.text);
  return out;
}

const RE_FENCE = /^\s{0,3}(```|~~~)/;
const RE_HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const RE_QUOTE = /^\s{0,3}>\s?(.*)$/;
const RE_LIST = /^(\s{0,3})([-*+]|\d{1,9}[.)])\s+(.*)$/;
const RE_IMAGE = /^!\[([^\]\n]*)\]\(([^)\s]+)\)$/;
const RE_TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

type Chunk = { kind: "block"; block: NewsBlock } | { kind: "legacy"; markdown: string };

function nhomBlock(lines: string[]): Chunk {
  const raw = lines.join("\n");
  const first = lines[0] ?? "";

  // Tiêu đề (một dòng).
  if (lines.length === 1) {
    const h = RE_HEADING.exec(first);
    if (h) {
      const level = h[1]!.length;
      const t = h[2]!.trim();
      if (level >= 2 && level <= 4 && plain(t)?.length) {
        return { kind: "block", block: { type: "heading", level: level as 2 | 3 | 4, text: t } };
      }
      return { kind: "legacy", markdown: raw };
    }
    const img = RE_IMAGE.exec(first.trim());
    if (img && img[1]!.trim() && laNguonAnhHopLe(img[2]!)) {
      return { kind: "block", block: { type: "image", src: img[2]!, alt: img[1]!.trim() } };
    }
  }

  // Trích dẫn: mọi dòng bắt đầu bằng `>`.
  if (lines.every((l) => RE_QUOTE.test(l))) {
    const inner = lines.map((l) => RE_QUOTE.exec(l)![1]!.trim());
    if (inner.some((l) => l === "" || /^(#|>|[-*+]\s|\d+[.)]\s|```)/.test(l))) return { kind: "legacy", markdown: raw };
    const children = parseInline(inner.join(" "));
    return children ? { kind: "block", block: { type: "quote", children } } : { kind: "legacy", markdown: raw };
  }

  // Danh sách phẳng cùng loại.
  if (lines.every((l) => RE_LIST.test(l))) {
    const m0 = RE_LIST.exec(first)!;
    const ordered = /\d/.test(m0[2]!);
    const items: NewsInline[][] = [];
    for (const l of lines) {
      const m = RE_LIST.exec(l)!;
      if (/\d/.test(m[2]!) !== ordered || m[1] !== "" || /^\[[ xX]\]/.test(m[3]!)) return { kind: "legacy", markdown: raw };
      // Số thứ tự không bắt đầu từ 1 có nghĩa với renderer cũ (`start`) ⇒ giữ nguyên.
      if (ordered && items.length === 0 && !/^1[.)]$/.test(m[2]!)) return { kind: "legacy", markdown: raw };
      const children = parseInline(m[3]!.trim());
      if (!children || children.length === 0) return { kind: "legacy", markdown: raw };
      items.push(children);
    }
    if (items.length > 50) return { kind: "legacy", markdown: raw };
    return { kind: "block", block: { type: "list", ordered, items } };
  }

  // Bảng, HTML, hr, code thụt đầu dòng, xuống dòng cứng, danh sách lồng… ⇒ giữ nguyên văn.
  if (
    lines.some((l) => /^\s*</.test(l) || /^\s{4,}\S/.test(l) || /( {2}|\\)$/.test(l) || RE_TABLE_SEP.test(l)) ||
    /^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(first) ||
    lines.some((l) => RE_LIST.test(l) || RE_HEADING.test(l) || RE_QUOTE.test(l))
  ) {
    return { kind: "legacy", markdown: raw };
  }

  // Đoạn văn: các dòng nối bằng khoảng trắng (đúng cách Markdown dựng xuống dòng mềm).
  const children = parseInline(lines.map((l) => l.trim()).join(" "));
  if (!children || children.length === 0) return { kind: "legacy", markdown: raw };
  return { kind: "block", block: { type: "paragraph", children } };
}

/** Markdown cũ → tài liệu khối v1. Luôn trả tài liệu hợp lệ (ít nhất một khối) khi `markdown` không rỗng. */
export function markdownToBlocks(markdown: string): NewsContent {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const chunks: Chunk[] = [];
  let buf: string[] = [];
  const flush = () => {
    if (buf.length) chunks.push(nhomBlock(buf));
    buf = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const fence = RE_FENCE.exec(line);
    if (fence) {
      flush();
      const code = [line];
      for (i++; i < lines.length; i++) {
        code.push(lines[i]!);
        if (lines[i]!.trim().startsWith(fence[1]!)) break;
      }
      chunks.push({ kind: "legacy", markdown: code.join("\n") });
      continue;
    }
    if (line.trim() === "") {
      flush();
      continue;
    }
    // Tiêu đề / ảnh một dòng tự thành khối riêng dù không cách dòng trống.
    if (RE_HEADING.test(line) || (RE_IMAGE.test(line.trim()) && buf.length === 0)) {
      flush();
      buf = [line];
      flush();
      continue;
    }
    // Bảng: gom đến dòng trống.
    buf.push(line);
  }
  flush();

  const blocks: NewsBlock[] = [];
  let legacy: string[] = [];
  const dongLegacy = () => {
    if (legacy.length) blocks.push({ type: "legacy_markdown", markdown: legacy.join("\n\n") });
    legacy = [];
  };
  for (const c of chunks) {
    if (c.kind === "legacy") legacy.push(c.markdown);
    else {
      dongLegacy();
      blocks.push(c.block);
    }
  }
  dongLegacy();

  return { version: NEWS_CONTENT_SCHEMA_VERSION, blocks };
}
