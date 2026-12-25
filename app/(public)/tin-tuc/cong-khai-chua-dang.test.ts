/**
 * [NEWS-CONGKHAI] Bài CHƯA PUBLISHED (nháp, chờ duyệt, đã duyệt, đã gỡ, lưu trữ, xoá mềm) KHÔNG được lộ ra ngoài qua:
 * generateMetadata, trang chi tiết (JSON-LD nằm trong trang), ảnh OG, sitemap, và mọi truy vấn danh sách công khai.
 * Lỗi cũ: generateMetadata trả tiêu đề/mô tả bài nháp; ảnh OG vẽ tiêu đề của bất kỳ slug nào.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.fn();
const findMany = vi.fn();
vi.mock("@/lib/db", () => ({
  db: {
    news: { findUnique: (...a: unknown[]) => findUnique(...a), findMany: (...a: unknown[]) => findMany(...a) },
    jobPosting: { findMany: vi.fn(async () => []) },
  },
}));
vi.mock("@/lib/flags", () => ({
  isDiscEnabled: () => false,
  isGocGiaDinhV2Enabled: () => false,
  isSucKhoeEnabled: () => false,
  isTuSachEnabled: () => false,
  routeV3DuocGoiTen: () => false, // sitemap đổi RoboSim online ⇄ /khoa-online theo cờ `khoa-online` (22/12)
}));

import { GET as ogGet } from "../../tin-tuc/[slug]/og/route";
import sitemap from "../../sitemap";
import NewsDetailPage, { generateMetadata } from "./[slug]/page";

const CHUA_DANG = ["DRAFT", "IN_REVIEW", "APPROVED", "UNPUBLISHED", "ARCHIVED"] as const;
const bai = (status: string, isPublished = false) => ({
  slug: "bai-x", title: "TIÊU ĐỀ BÍ MẬT", excerpt: "TÓM TẮT BÍ MẬT", content: "x", blocks: null, coverImage: null, category: null,
  tags: [], isPublished, status, publishedAt: isPublished ? new Date() : null, updatedAt: new Date(), seoTitle: null, seoDescription: null,
  isFeatured: false,
});
const params = { params: Promise.resolve({ slug: "bai-x" }) };
const laNotFound = (e: unknown) => String((e as { digest?: string }).digest ?? e).includes("404") || String(e).includes("NOT_FOUND");

beforeEach(() => {
  vi.clearAllMocks();
  findMany.mockResolvedValue([]);
});

describe("[NEWS-CONGKHAI] bài chưa PUBLISHED ⇒ notFound / 404", () => {
  for (const st of CHUA_DANG) {
    it(`${st}: generateMetadata → notFound (không trả tiêu đề/mô tả)`, async () => {
      findUnique.mockResolvedValue(bai(st));
      await expect(generateMetadata(params)).rejects.toSatisfy(laNotFound);
    });
    it(`${st}: trang chi tiết (chứa JSON-LD) → notFound`, async () => {
      findUnique.mockResolvedValue(bai(st));
      await expect(NewsDetailPage(params)).rejects.toSatisfy(laNotFound);
    });
    it(`${st}: ảnh OG → 404, không vẽ tiêu đề`, async () => {
      findUnique.mockResolvedValue(bai(st));
      const r = await ogGet(new Request("http://x/tin-tuc/bai-x/og"), params);
      expect(r.status).toBe(404);
    });
  }
  it("hàng lệch (isPublished=true nhưng status ≠ PUBLISHED — CHECK DB chặn, nhưng mã vẫn phải an toàn) ⇒ vẫn ẩn", async () => {
    findUnique.mockResolvedValue(bai("DRAFT", true));
    await expect(generateMetadata(params)).rejects.toSatisfy(laNotFound);
    const r = await ogGet(new Request("http://x"), params);
    expect(r.status).toBe(404);
  });
  it("slug không tồn tại ⇒ 404 như bài nháp (không lộ sự tồn tại)", async () => {
    findUnique.mockResolvedValue(null);
    expect((await ogGet(new Request("http://x"), params)).status).toBe(404);
    await expect(generateMetadata(params)).rejects.toSatisfy(laNotFound);
  });
  it("bài PUBLISHED: metadata có tiêu đề; OG trả ảnh 200", async () => {
    findUnique.mockResolvedValue(bai("PUBLISHED", true));
    const m = await generateMetadata(params);
    expect(m.title).toBe("TIÊU ĐỀ BÍ MẬT");
    expect((await ogGet(new Request("http://x"), params)).status).toBe(200);
  });
});

describe("[NEWS-CONGKHAI] sitemap và danh sách chỉ hỏi bài PUBLISHED", () => {
  it("sitemap lọc status=PUBLISHED + isPublished=true", async () => {
    await sitemap();
    const where = findMany.mock.calls[0]![0].where;
    expect(where).toMatchObject({ status: "PUBLISHED", isPublished: true });
  });
  it("lưới tĩnh: mọi truy vấn db.news công khai dùng DIEU_KIEN_CONG_KHAI / laBaiCongKhai", () => {
    const goc = resolve(process.cwd());
    for (const rel of [
      "app/(public)/tin-tuc/page.tsx",
      "app/(public)/tin-tuc/[slug]/page.tsx",
      "app/(public)/tin-tuc/category/[slug]/page.tsx",
      "app/(public)/tin-tuc/tag/[slug]/page.tsx",
      "app/sitemap.ts",
      "app/tin-tuc/[slug]/og/route.tsx",
    ]) {
      const ma = readFileSync(resolve(goc, rel), "utf8");
      expect(/DIEU_KIEN_CONG_KHAI|laBaiCongKhai/.test(ma), rel).toBe(true);
      expect(/where:\s*\{\s*isPublished:\s*true/.test(ma) || /const where = \{\s*isPublished:\s*true/.test(ma), `${rel} còn lọc trần isPublished`).toBe(false);
    }
  });
});
