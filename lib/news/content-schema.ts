// lib/news/content-schema.ts — Content Schema CÓ VERSION cho bài tin tức (OD-10).
//
// MỘT nguồn sự thật dùng chung cho: editor admin · Agent API (C2) · renderer public.
// THUẦN (không DB, không next) để cả ba nơi import được.
//
// Luật:
//  - KHÔNG HTML thô: mọi chữ là chuỗi thuần; định dạng đi qua `marks`/khối có kiểu.
//  - Agent chỉ được dùng `newsContentAgentSchema` (không có `legacy_markdown`).
//  - Tài liệu lưu kèm `version`; đổi hình dạng ⇒ thêm `v2` + hàm chuyển, KHÔNG sửa v1 tại chỗ.
//  - Ảnh: `alt` BẮT BUỘC; `src` chỉ là khoá kho ảnh nội bộ (`media:<key>`) hoặc https của host cho phép.
import { z } from "zod";

export const NEWS_CONTENT_SCHEMA_VERSION = 1 as const;

/** Host ảnh ngoài được phép (khớp `images.remotePatterns` hiện có + host kho ảnh riêng sắp có). */
export const NEWS_IMAGE_HOSTS_ALLOWED: readonly string[] = [
  "cdn.satarobo.vn",
  "media.satarobo.vn",
  "images.unsplash.com",
];

export const NEWS_LIMITS = {
  maxBlocks: 300,
  maxTextPerBlock: 5000,
  maxListItems: 50,
  maxInlinePerBlock: 200,
  maxAlt: 300,
  maxCaption: 300,
  maxLegacyMarkdown: 100_000,
} as const;

const MEDIA_KEY_RE = /^[a-z0-9][a-z0-9/_.-]{0,200}$/;

/** Khoá kho ảnh: chữ thường/số/`/_.-`, không `..`, không `//`, không bắt đầu `/`. */
export function laKhoaMediaHopLe(key: string): boolean {
  return MEDIA_KEY_RE.test(key) && !key.includes("..") && !key.includes("//");
}

function laHttpsHostChoPhep(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:") return false;
  if (u.username || u.password || u.port) return false;
  return NEWS_IMAGE_HOSTS_ALLOWED.includes(u.hostname);
}

/** `media:<khoá>` hoặc https của host cho phép. Không `data:`, không `javascript:`, không `//host`. */
export function laNguonAnhHopLe(src: string): boolean {
  if (src.startsWith("media:")) return laKhoaMediaHopLe(src.slice("media:".length));
  return laHttpsHostChoPhep(src);
}

/** Link trong bài: https/http, mailto, tel, hoặc đường nội bộ `/...` (không `//`). Không `javascript:`. */
export function laLinkHopLe(href: string): boolean {
  if (href.startsWith("/")) return !href.startsWith("//") && !href.includes("\\");
  if (href.startsWith("mailto:") || href.startsWith("tel:")) return href.length <= 300 && !/\s/.test(href);
  try {
    const u = new URL(href);
    return (u.protocol === "https:" || u.protocol === "http:") && !u.username && !u.password;
  } catch {
    return false;
  }
}

const text = (max: number = NEWS_LIMITS.maxTextPerBlock) => z.string().max(max);

export const inlineMarkSchema = z.enum(["bold", "italic", "code"]);

const inlineTextSchema = z.strictObject({
  type: z.literal("text"),
  text: text(),
  marks: z.array(inlineMarkSchema).max(3).optional(),
});

const inlineLinkSchema = z.strictObject({
  type: z.literal("link"),
  href: z.string().max(2000).refine(laLinkHopLe, "Liên kết không hợp lệ"),
  text: text(500).min(1),
  marks: z.array(inlineMarkSchema).max(3).optional(),
});

export const inlineSchema = z.discriminatedUnion("type", [inlineTextSchema, inlineLinkSchema]);
const inlineList = z.array(inlineSchema).max(NEWS_LIMITS.maxInlinePerBlock);

const paragraphBlock = z.strictObject({ type: z.literal("paragraph"), children: inlineList });

const headingBlock = z.strictObject({
  type: z.literal("heading"),
  // H1 dành cho tiêu đề bài (trang public ẩn H1 trong thân) ⇒ chỉ cho H2–H4.
  level: z.union([z.literal(2), z.literal(3), z.literal(4)]),
  text: text(300).min(1),
});

const imageBlock = z.strictObject({
  type: z.literal("image"),
  src: z.string().max(2000).refine(laNguonAnhHopLe, "Nguồn ảnh không hợp lệ (media:<khoá> hoặc https host cho phép)"),
  alt: z.string().trim().min(1, "Ảnh bắt buộc có mô tả (alt)").max(NEWS_LIMITS.maxAlt),
  caption: text(NEWS_LIMITS.maxCaption).optional(),
  width: z.number().int().min(1).max(10000).optional(),
  height: z.number().int().min(1).max(10000).optional(),
});

const quoteBlock = z.strictObject({
  type: z.literal("quote"),
  children: inlineList,
  cite: text(200).optional(),
});

const listBlock = z.strictObject({
  type: z.literal("list"),
  ordered: z.boolean(),
  items: z.array(inlineList).min(1).max(NEWS_LIMITS.maxListItems),
});

/** Nhúng AN TOÀN: chỉ YouTube theo ID 11 ký tự; renderer tự dựng URL `youtube-nocookie`. Không nhận URL/HTML. */
const embedBlock = z.strictObject({
  type: z.literal("embed"),
  provider: z.literal("youtube"),
  videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/, "videoId YouTube gồm 11 ký tự"),
  title: z.string().trim().min(1).max(200),
});

/** CHỈ admin/bộ chuyển Markdown cũ: phần Markdown cũ không ánh xạ được sang khối. Renderer public lọc bằng `rehype-sanitize`. */
const legacyMarkdownBlock = z.strictObject({
  type: z.literal("legacy_markdown"),
  markdown: z.string().min(1).max(NEWS_LIMITS.maxLegacyMarkdown),
});

const AGENT_BLOCKS = [paragraphBlock, headingBlock, imageBlock, quoteBlock, listBlock, embedBlock] as const;

export const newsBlockAgentSchema = z.discriminatedUnion("type", [...AGENT_BLOCKS]);
export const newsBlockAdminSchema = z.discriminatedUnion("type", [...AGENT_BLOCKS, legacyMarkdownBlock]);

export type NewsInline = z.infer<typeof inlineSchema>;
export type NewsBlock = z.infer<typeof newsBlockAdminSchema>;
export type NewsBlockAgent = z.infer<typeof newsBlockAgentSchema>;

export const newsContentAgentSchema = z.strictObject({
  version: z.literal(NEWS_CONTENT_SCHEMA_VERSION),
  blocks: z.array(newsBlockAgentSchema).min(1, "Bài cần ít nhất một khối").max(NEWS_LIMITS.maxBlocks),
});

export const newsContentAdminSchema = z.strictObject({
  version: z.literal(NEWS_CONTENT_SCHEMA_VERSION),
  blocks: z.array(newsBlockAdminSchema).min(1, "Bài cần ít nhất một khối").max(NEWS_LIMITS.maxBlocks),
});

export type NewsContent = z.infer<typeof newsContentAdminSchema>;
export type NewsContentAgent = z.infer<typeof newsContentAgentSchema>;

export type NguoiViet = "admin" | "agent";

export type KetQuaParse =
  | { ok: true; content: NewsContent }
  | { ok: false; error: string };

/**
 * Đọc nội dung lưu trong DB / nhận từ ngoài. Chọn schema theo `version` (hiện chỉ v1) và theo người viết:
 * `agent` KHÔNG được có `legacy_markdown`. Không bao giờ ném — trả `{ok:false}`.
 */
export function parseNewsContent(raw: unknown, nguoi: NguoiViet): KetQuaParse {
  const version = (raw as { version?: unknown } | null)?.version;
  if (version !== NEWS_CONTENT_SCHEMA_VERSION) {
    return { ok: false, error: `Phiên bản schema nội dung không hỗ trợ: ${String(version)}` };
  }
  const schema = nguoi === "agent" ? newsContentAgentSchema : newsContentAdminSchema;
  const r = schema.safeParse(raw);
  if (!r.success) {
    const i = r.error.issues[0];
    const where = i?.path.length ? ` (${i.path.join(".")})` : "";
    return { ok: false, error: `${i?.message ?? "Nội dung không hợp lệ"}${where}` };
  }
  return { ok: true, content: r.data as NewsContent };
}

export const inlineToText = (children: readonly NewsInline[]): string =>
  children.map((c) => c.text).join("");
