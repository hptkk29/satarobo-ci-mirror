-- PS-v3 NW-1 — News CMS lõi: quy trình duyệt + phiên bản + khối nội dung (OD-03/07/09/10).
-- Chỉ THÊM (expand): không đổi/bỏ cột nào của "News" đang có dữ liệu PROD (DB-02).
-- Tay viết, chạy bằng `prisma migrate deploy` (CẤM migrate dev). Chạy lại được ([MIG-01]).

-- CreateEnum
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'NewsStatus') THEN
        CREATE TYPE "NewsStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED');
    END IF;
END
$$;

-- AlterTable
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "status" "NewsStatus" NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "blocks" JSONB;
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "contentSchemaVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "currentVersion" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "approvedVersion" INTEGER;
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "approvedById" TEXT;
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMPTZ(6);
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "publishedById" TEXT;
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "createdById" TEXT;
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "updatedById" TEXT;
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMPTZ(6);

-- Backfill: bài đang đăng → PUBLISHED, coi phiên bản 1 là bản đã duyệt (để gỡ rồi đăng lại không đòi duyệt lại
-- nội dung cũ). `approvedById` để NULL: không biết ai duyệt. Chỉ chạm hàng chưa backfill (chạy lại không đổi gì).
UPDATE "News"
   SET "status" = 'PUBLISHED',
       "approvedVersion" = 1,
       "approvedAt" = COALESCE("publishedAt", "updatedAt")
 WHERE "isPublished" = true
   AND "status" = 'DRAFT'
   AND "approvedVersion" IS NULL;

-- Bất biến ở tầng DB: `isPublished` là bản phản chiếu của status. Một lệnh ghi `isPublished = true`
-- mà không đi qua máy trạng thái (lib/news/service.ts) bị từ chối ở đây — lớp chặn thứ hai, KHÔNG thay
-- cho việc mọi đường ghi phải đi qua service.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'News_isPublished_khop_status_check') THEN
        ALTER TABLE "News" ADD CONSTRAINT "News_isPublished_khop_status_check"
            CHECK (("status" = 'PUBLISHED') = "isPublished");
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'News_published_co_ngay_dang_check') THEN
        ALTER TABLE "News" ADD CONSTRAINT "News_published_co_ngay_dang_check"
            CHECK ("status" <> 'PUBLISHED' OR "publishedAt" IS NOT NULL);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'News_published_phai_duoc_duyet_check') THEN
        ALTER TABLE "News" ADD CONSTRAINT "News_published_phai_duoc_duyet_check"
            CHECK ("status" <> 'PUBLISHED' OR "approvedVersion" IS NOT NULL);
    END IF;
END
$$;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "News_status_updatedAt_idx" ON "News"("status", "updatedAt");

-- CreateTable
CREATE TABLE IF NOT EXISTS "NewsVersion" (
    "id" TEXT NOT NULL,
    "newsId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "excerpt" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "blocks" JSONB,
    "contentSchemaVersion" INTEGER NOT NULL DEFAULT 0,
    "coverImage" TEXT,
    "category" TEXT,
    "tags" TEXT[],
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "changeNote" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NewsVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "NewsReviewNote" (
    "id" TEXT NOT NULL,
    "newsId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "authorId" TEXT,
    "authorName" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NewsReviewNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "NewsVersion_newsId_version_key" ON "NewsVersion"("newsId", "version");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "NewsVersion_newsId_idx" ON "NewsVersion"("newsId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "NewsReviewNote_newsId_createdAt_idx" ON "NewsReviewNote"("newsId", "createdAt");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'NewsVersion_newsId_fkey') THEN
        ALTER TABLE "NewsVersion" ADD CONSTRAINT "NewsVersion_newsId_fkey"
            FOREIGN KEY ("newsId") REFERENCES "News"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'NewsReviewNote_newsId_fkey') THEN
        ALTER TABLE "NewsReviewNote" ADD CONSTRAINT "NewsReviewNote_newsId_fkey"
            FOREIGN KEY ("newsId") REFERENCES "News"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END
$$;

-- Backfill phiên bản 1 cho mọi bài chưa có phiên bản nào (trạng thái lúc migrate). Chạy lại không nhân đôi.
INSERT INTO "NewsVersion" ("id", "newsId", "version", "slug", "title", "excerpt", "content", "contentSchemaVersion",
                           "coverImage", "category", "tags", "seoTitle", "seoDescription", "changeNote")
SELECT 'nv_' || replace(gen_random_uuid()::text, '-', ''), n."id", 1, n."slug", n."title", n."excerpt", n."content", 0,
       n."coverImage", n."category", n."tags", n."seoTitle", n."seoDescription", 'Bản gốc trước khi có phiên bản'
  FROM "News" n
 WHERE NOT EXISTS (SELECT 1 FROM "NewsVersion" v WHERE v."newsId" = n."id");

-- Bảng mới: bật RLS (ENABLE, không FORCE, không policy) — DB-01.
ALTER TABLE "NewsVersion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "NewsReviewNote" ENABLE ROW LEVEL SECURITY;
