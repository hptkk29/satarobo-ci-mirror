/**
 * [NEWS-ANH-BIA] Metadata/JSON-LD/ảnh bìa của trang chi tiết tin tức KHÔNG đẩy nguyên `media:<khoá>` — dùng bộ giải URL chung như renderer khối
 * (kiểm toán L5 #1356 mục 6). Cờ kho BẬT ⇒ URL tuyệt đối của route kho; TẮT ⇒ bỏ ảnh bìa, chỉ còn ảnh chia sẻ mặc định của site (không lộ đường nội bộ).
 */
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.fn();
const findMany = vi.fn();
vi.mock("@/lib/db", () => ({ db: { news: { findUnique: (...a: unknown[]) => findUnique(...a), findMany: (...a: unknown[]) => findMany(...a) } } }));

import { sangTinTucItem } from "@/components/blog/tin-tuc-du-lieu";
import { generateMetadata } from "./[slug]/page";

const bai = (coverImage: string | null) => ({
  slug: "bai-x", title: "T", excerpt: "E", content: "x", blocks: null, coverImage, category: null, tags: [], isPublished: true, status: "PUBLISHED",
  publishedAt: new Date(), updatedAt: new Date(), seoTitle: null, seoDescription: null, isFeatured: false,
});
const params = { params: Promise.resolve({ slug: "bai-x" }) };
let cu: Record<string, string | undefined>;

beforeEach(() => {
  vi.clearAllMocks();
  cu = { NEWS_MEDIA_LOCAL: process.env.NEWS_MEDIA_LOCAL, NEWS_MEDIA_DIR: process.env.NEWS_MEDIA_DIR, MEDIA_PUBLIC_URL: process.env.MEDIA_PUBLIC_URL };
  delete process.env.MEDIA_PUBLIC_URL;
  process.env.NEWS_MEDIA_LOCAL = "true";
  process.env.NEWS_MEDIA_DIR = "/tmp/khong-dung";
});
afterEach(() => {
  for (const [k, v] of Object.entries(cu)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe("[NEWS-ANH-BIA] ảnh bìa dùng bộ giải URL chung", () => {
  it("cờ BẬT: OG/Twitter dùng URL TUYỆT ĐỐI của route kho, không có `media:`", async () => {
    findUnique.mockResolvedValue(bai("media:news/ab/abc.webp"));
    const m = await generateMetadata(params);
    const og = (m.openGraph as { images: { url: string }[] }).images[0]!.url;
    expect(og).toBe("https://satarobo.vn/api/news-media/news/ab/abc.webp");
    expect((m.twitter as { images: string[] }).images[0]).toBe(og);
    expect(JSON.stringify(m)).not.toContain("media:");
  });
  it("[CẤY-ĐỎ media: thô] cờ TẮT: ảnh bìa bị bỏ ⇒ chỉ còn ảnh chia sẻ MẶC ĐỊNH của site (voiAnhChiaSe, từ test) — không đẩy `media:` ra <head>", async () => {
    process.env.NEWS_MEDIA_LOCAL = "false";
    findUnique.mockResolvedValue(bai("media:news/ab/abc.webp"));
    const m = await generateMetadata(params);
    expect((m.openGraph as { images?: unknown }).images).toEqual(voiAnhChiaSe({}).images);
    expect((m.twitter as { images?: unknown }).images).toBeUndefined();
    expect(JSON.stringify(m)).not.toContain("media:");
  });
  it("ảnh bìa https cũ giữ nguyên", async () => {
    findUnique.mockResolvedValue(bai("https://cdn.satarobo.vn/uploads/a.png"));
    const m = await generateMetadata(params);
    expect((m.openGraph as { images: { url: string }[] }).images[0]!.url).toBe("https://cdn.satarobo.vn/uploads/a.png");
  });
  it("thẻ danh sách (sangTinTucItem): `media:` ⇒ đường route kho hoặc null — không đưa `media:` vào <Image src>", () => {
    const hang = (c: string | null) => sangTinTucItem(bai(c) as never);
    expect(hang("media:news/ab/abc.webp").coverImage).toBe("/api/news-media/news/ab/abc.webp");
    expect(hang("https://cdn.satarobo.vn/a.png").coverImage).toBe("https://cdn.satarobo.vn/a.png");
    process.env.NEWS_MEDIA_LOCAL = "false";
    expect(hang("media:news/ab/abc.webp").coverImage).toBeNull();
    expect(hang(null).coverImage).toBeNull();
  });
});
