// lib/news/input-schema.ts — hình dạng ĐẦU VÀO tạo/sửa bài, dùng chung Admin action và Agent API (C2).
// THUẦN. `z.strictObject`: khoá lạ — kể cả `status`, `isPublished`, `publishedAt`, `approvedVersion` — bị TỪ CHỐI,
// không bị lờ đi (OD-03: agent KHÔNG nhận `status` từ payload).
import { z } from "zod";
import { newsContentAdminSchema, newsContentAgentSchema, laNguonAnhHopLe } from "./content-schema";
import { NEWS_SLUG_MAX, NEWS_SLUG_RE } from "./slug";

const optStr = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

const tags = z
  .array(z.string().trim().min(1).max(40))
  .max(10)
  .transform((a) => [...new Set(a)])
  .optional();

const metaShape = {
  title: z.string().trim().min(1, "Tiêu đề không được để trống").max(200),
  slug: z.string().trim().max(NEWS_SLUG_MAX).regex(NEWS_SLUG_RE, "Slug chỉ gồm chữ thường, số và dấu gạch ngang").optional(),
  excerpt: z.string().trim().min(1, "Tóm tắt không được để trống").max(600),
  category: optStr(60),
  tags,
  seoTitle: optStr(120),
  seoDescription: optStr(320),
  changeNote: z.string().trim().max(300).optional(),
};

/** Ảnh bìa của ADMIN: https / đường nội bộ / khoá kho ảnh. (Host cho phép chặt hơn chỉ áp cho agent.) */
const coverAdmin = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || v.startsWith("/") || v.startsWith("https://") || v.startsWith("media:"), "Ảnh bìa không hợp lệ")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

const coverAgent = z.string().max(2000).refine(laNguonAnhHopLe, "Ảnh bìa không hợp lệ (media:<khoá> hoặc https host cho phép)").nullable().optional();

export const newsInputAdminSchema = z.strictObject({
  ...metaShape,
  content: newsContentAdminSchema,
  coverImage: coverAdmin,
  isFeatured: z.boolean().optional(),
  displayOrder: z.number().int().min(-1000).max(100000).optional(),
});

/** Agent: không `isFeatured`/`displayOrder`, không `legacy_markdown`, ảnh chỉ từ host cho phép. */
export const newsInputAgentSchema = z.strictObject({
  ...metaShape,
  content: newsContentAgentSchema,
  coverImage: coverAgent,
});

export type NewsInputAdmin = z.infer<typeof newsInputAdminSchema>;
export type NewsInputAgent = z.infer<typeof newsInputAgentSchema>;
