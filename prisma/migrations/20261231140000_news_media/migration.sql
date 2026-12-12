-- PS-v3 NW-3 — Ảnh tin tức lưu trên VPS (OD-04): metadata tệp + liên kết ảnh ↔ bài. Chỉ THÊM. Chạy lại được ([MIG-01]).

-- AlterTable
ALTER TABLE "NewsAgent" ADD COLUMN IF NOT EXISTS "dailyMediaQuota" INTEGER NOT NULL DEFAULT 30;

-- CreateTable
CREATE TABLE IF NOT EXISTS "NewsMedia" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "ext" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "bytes" INTEGER NOT NULL,
    "uploadedBy" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NewsMedia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "NewsMediaUse" (
    "newsId" TEXT NOT NULL,
    "key" TEXT NOT NULL,

    CONSTRAINT "NewsMediaUse_pkey" PRIMARY KEY ("newsId","key")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "NewsMedia_key_key" ON "NewsMedia"("key");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "NewsMedia_sha256_key" ON "NewsMedia"("sha256");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "NewsMedia_createdAt_idx" ON "NewsMedia"("createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "NewsMediaUse_key_idx" ON "NewsMediaUse"("key");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'NewsMediaUse_newsId_fkey') THEN
        ALTER TABLE "NewsMediaUse" ADD CONSTRAINT "NewsMediaUse_newsId_fkey"
            FOREIGN KEY ("newsId") REFERENCES "News"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'NewsMediaUse_key_fkey') THEN
        ALTER TABLE "NewsMediaUse" ADD CONSTRAINT "NewsMediaUse_key_fkey"
            FOREIGN KEY ("key") REFERENCES "NewsMedia"("key") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END
$$;

-- Bảng mới: bật RLS (ENABLE, không FORCE, không policy) — DB-01.
ALTER TABLE "NewsMedia" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "NewsMediaUse" ENABLE ROW LEVEL SECURITY;
